import { isTauri } from '../lib/api';
import s from './Titlebar.module.css';

async function getWin() {
  if (!isTauri) return null;
  const { getCurrentWindow } = await import('@tauri-apps/api/window');
  return getCurrentWindow();
}

export function WindowControls({ labels = ['Minimize', 'Maximize', 'Close'] }: { labels?: [string, string, string] }) {
  const minimize = async () => { (await getWin())?.minimize(); };
  const toggleMax = async () => { (await getWin())?.toggleMaximize(); };
  const close = async () => { (await getWin())?.close(); };

  return (
    <div className={s.controls}>
      <button className={s.winBtn} onClick={minimize} aria-label={labels[0]}>
        <svg width="10" height="10" viewBox="0 0 10 10"><rect y="5" width="10" height="1" fill="currentColor"/></svg>
      </button>
      <button className={s.winBtn} onClick={toggleMax} aria-label={labels[1]}>
        <svg width="10" height="10" viewBox="0 0 10 10"><rect x="0.5" y="0.5" width="9" height="9" stroke="currentColor" fill="none"/></svg>
      </button>
      <button className={`${s.winBtn} ${s.winBtnClose}`} onClick={close} aria-label={labels[2]}>
        <svg width="10" height="10" viewBox="0 0 10 10"><path d="M0.5 0.5L9.5 9.5M9.5 0.5L0.5 9.5" stroke="currentColor"/></svg>
      </button>
    </div>
  );
}
