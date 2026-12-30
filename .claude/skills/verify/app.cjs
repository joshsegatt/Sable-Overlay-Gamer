// Roteiro no app real: abre app e serviço com dados próprios em .verify/ e confere cada promessa.
const fs = require('fs'), path = require('path');
const { spawn, execFileSync, execSync } = require('child_process');
const { chromium } = require(path.join(execSync('npm root -g').toString().trim(), '@playwright/cli/node_modules/playwright-core'));

const root = path.resolve(__dirname, '../../..'), out = path.join(root, '.verify'), data = path.join(out, 'appdata');
const GAME_MODE = '00000000-0000-0000-0000-000000000004';
const env = {
  ...process.env, APPDATA: data, WEBVIEW2_USER_DATA_FOLDER: path.join(out, 'webview'),
  WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9333',
};

const mine = [];
const run = name => {
  const child = spawn(path.join(root, 'target/debug', name + '.exe'), [], { env, stdio: 'ignore' });
  mine.push(child);
  return child;
};
const sleep = ms => new Promise(done => setTimeout(done, ms));
const janelas = (...args) => JSON.parse(execFileSync('python', [path.join(__dirname, 'janelas.py'), ...args.map(String)]).toString());
const hud = photo => janelas('hud', ...(photo ? [path.join(out, photo)] : []));
const running = () => /"framelode/i.test(execSync('tasklist /fo csv /nh').toString());
const settings = () => JSON.parse(fs.readFileSync(path.join(data, 'Framelode/config/settings.json'), 'utf8'));

let failed = 0;
async function check(label, condition, ms = 6000) {
  const start = Date.now();
  let ok = false;
  while (!(ok = await condition()) && Date.now() - start < ms) await sleep(60);
  if (!ok) failed++;
  console.log(ok ? 'ok    ' : 'FALHOU', label, ok ? `(${Date.now() - start} ms)` : '');
}

async function attach() {
  for (let i = 0; i < 60; i++) {
    try {
      const browser = await chromium.connectOverCDP('http://127.0.0.1:9333');
      const page = browser.contexts()[0]?.pages()[0];
      if (page?.url().includes('1420')) return page;
      await browser.close();
    } catch { /* ainda abrindo */ }
    await sleep(300);
  }
  throw Error('o app não respondeu; o servidor da porta 1420 está no ar?');
}

async function main() {
  if (running()) throw Error('feche o Framelode antes');
  fs.rmSync(out, { recursive: true, force: true });
  for (const dir of ['config', 'snapshots']) fs.mkdirSync(path.join(data, 'Sable', dir), { recursive: true });
  fs.writeFileSync(path.join(data, 'Sable/config/settings.json'), JSON.stringify({
    launch_on_startup: false, start_minimized: false, auto_apply_presets: true, telemetry_interval_ms: 1000, expert_mode: false, theme: 'dark',
    overlay: { enabled: true, position: 'TopLeft', scale: 1, opacity: 0.85, show_fps: true, show_frametime: true, show_gpu_usage: true,
      show_cpu_usage: true, show_gpu_temp: true, show_vram: true, show_ram: true, streamer_mode: false, bg_fill: true },
  }));
  fs.writeFileSync(path.join(data, `Sable/snapshots/${GAME_MODE}.json`),
    JSON.stringify({ id: GAME_MODE, preset_id: GAME_MODE, timestamp: '2026-09-17T10:00:00Z', state: {} }));

  let app = run('framelode'), page = await attach();
  const errors = new Set();
  page.on('console', m => m.type() === 'error' && !/local resource/.test(m.text()) && errors.add(m.text()));
  page.on('pageerror', e => errors.add(e.message));
  const text = () => page.locator('main').innerText();
  const go = async to => {
    await page.evaluate(to => { history.pushState({}, '', to); dispatchEvent(new PopStateEvent('popstate')); }, to);
    await sleep(900);
  };
  const shot = name => page.screenshot({ path: path.join(out, name + '.png') });
  const toggle = name => page.getByRole('switch', { name, exact: true });

  await page.waitForSelector('main');
  await check('dados da beta copiados, introdução pulada', () => settings().auto_apply_presets && page.getByText('Hardware Monitor').isVisible());
  await check('sem serviço: motivo na tela e nenhum zero falso', async () => /Serviço desligado/.test(await text()) && !/\b0\s*(%|°C|FPS)/.test(await text()));
  await shot('1-sem-servico');
  const second = run('framelode');
  await check('segunda abertura fecha sozinha', () => second.exitCode !== null);

  let service = run('framelode-service');
  await check('serviço ligado: a tela percebe', async () => !/SERVICE OFFLINE/.test(await text()), 15000);
  await check('HUD abre', () => !!hud());
  await check('temperatura real da placa', async () => /[1-9]\d°C/.test(await text()));
  await sleep(1500);
  await shot('2-com-servico');
  hud('hud-com-servico.png');

  await go('/overlay');
  let before = String(hud());
  await page.getByRole('radio', { name: 'Inferior direito', exact: true }).click();
  await check('canto novo: vai a disco e o HUD muda', () => settings().overlay.position === 'BottomRight' && String(hud()) !== before);
  before = String(hud());
  await toggle('RAM').click();
  await check('linha a menos: o HUD encolhe', () => !settings().overlay.show_ram && String(hud()) !== before);
  await shot('3-hud');

  await go('/settings');
  await page.locator('select').selectOption('500');
  await check('ajuste salvo sem botão', async () => settings().telemetry_interval_ms === 500 && !(await page.getByRole('button', { name: /save/i }).count()));
  await shot('4-ajustes');
  await go('/optimizer');
  await check('desfazer da beta reconhecido', async () => /Applied \(1\)/i.test(await text()));
  await go('/benchmarks');
  await page.getByRole('button', { name: /Record/ }).click();
  await sleep(1500);
  await page.getByRole('button', { name: /Stop/ }).click();
  await check('sessão gravada', async () => /1 session recorded/.test(await text()));
  for (const [route, name] of [['/games', '5-jogos'], ['/system', '6-sistema']]) { await go(route); await shot(name); }

  execSync('taskkill /f /im framelode-overlay.exe', { stdio: 'ignore' });
  await check('HUD derrubado volta', () => !!hud());
  await go('/overlay');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await check('X esconde, app e HUD seguem', () => !janelas('app', app.pid) && app.exitCode === null && !!hud());
  janelas('bandeja', app.pid, 1);
  await check('bandeja: abrir', () => janelas('app', app.pid));
  janelas('bandeja', app.pid, 2);
  await check('bandeja: esconder o HUD', async () => !settings().overlay.enabled && !hud() && !(await toggle('Mostrar o HUD').isChecked()));
  janelas('bandeja', app.pid, 2);
  await check('bandeja: mostrar o HUD', async () => !!hud() && await toggle('Mostrar o HUD').isChecked());

  await go('/');
  service.kill();
  await check('serviço caiu: valores viram "—"', async () => /Serviço desligado/.test(await text()));
  await sleep(700);
  hud('hud-sem-servico.png');
  service = run('framelode-service');
  await check('serviço voltou', async () => !/SERVICE OFFLINE/.test(await text()), 15000);
  await check('sem erro na tela', () => !errors.size, 0);
  if (errors.size) console.log([...errors]);

  app.kill();
  await check('app derrubado leva o HUD junto', () => !hud());
  fs.writeFileSync(path.join(data, 'Framelode/config/settings.json'), JSON.stringify({ ...settings(), start_minimized: true }));
  app = run('framelode');
  page = await attach();
  await check('começa minimizado, com HUD', () => !!hud() && !janelas('app', app.pid));
  janelas('bandeja', app.pid, 3);
  await check('bandeja: sair fecha tudo', () => app.exitCode !== null && !hud());
}

main()
  .catch(e => { failed++; console.error('FALHOU', e); })
  .finally(async () => {
    for (const child of mine) child.kill();
    await sleep(500);
    console.log(failed ? `${failed} falha(s)` : 'tudo certo', '| prints em', out);
    process.exit(failed ? 1 : 0);
  });
