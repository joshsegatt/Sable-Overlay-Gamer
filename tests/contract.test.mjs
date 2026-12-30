import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const rust = readFileSync('src-tauri/src/lib.rs', 'utf8');
const screen = readFileSync('src/lib/api.ts', 'utf8');

const camel = name => name.replace(/_(\w)/g, (_, c) => c.toUpperCase());
const tsType = type => type === '()' ? 'void' : type === 'bool' ? 'boolean' : type.replace(/^Vec<(.+)>$/, '$1[]');

/** comando → "argumentos → retorno" */
const fromRust = Object.fromEntries(
  [...rust.matchAll(/#\[tauri::command\]\s*async fn (\w+)\(([^)]*)\) -> Result<(.+), String>/g)].map(([, name, args, type]) => {
    // `State` e `AppHandle` são do Tauri; a tela não os manda.
    const names = args.split(/,\s*(?=\w+:)/).filter(a => a && !/: (State|AppHandle)/.test(a)).map(a => camel(a.split(':')[0].trim()));
    return [name, `${names.sort()} → ${tsType(type)}`];
  }),
);
const fromScreen = Object.fromEntries(
  [...screen.matchAll(/call<([^>]+)>\('(\w+)'(?:, \{ ([^}]*) \})?\)/g)].map(([, type, name, args]) =>
    [name, `${(args ?? '').split(', ').filter(Boolean).sort()} → ${type}`]),
);

test('a tela chama os comandos com os nomes, argumentos e retornos do Rust', () => {
  assert.equal(Object.keys(fromRust).length, rust.match(/#\[tauri::command\]/g).length, 'comando fora do formato que este teste lê');
  assert.deepEqual(fromScreen, fromRust);
});

test('todo comando está registrado no Tauri', () => {
  const [, list] = rust.match(/generate_handler!\[([^\]]*)\]/);
  assert.deepEqual(list.match(/\w+/g).sort(), Object.keys(fromRust).sort());
});
