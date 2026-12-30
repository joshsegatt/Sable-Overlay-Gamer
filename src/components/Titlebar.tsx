import { useAppStore } from '../stores/appStore';
import { WindowControls } from './WindowControls';
import s from './Titlebar.module.css';

export function Titlebar() {
  const serviceOnline = useAppStore(st => st.serviceOnline);

  return (
    <div className={s.bar} data-tauri-drag-region>
      <div className={s.left} data-tauri-drag-region>
        <span className={s.mark} aria-hidden />
        <span className={s.logoText}>FRAMELODE</span>
      </div>

      <div className={s.center} data-tauri-drag-region>
        <div className={`${s.indicator} ${serviceOnline ? s.online : ''}`}>
          <span className={s.dot} />
          <span className={s.statusText}>
            {serviceOnline ? 'Service running' : 'Service offline'}
          </span>
        </div>
      </div>

      <div className={s.right}>
        <WindowControls />
      </div>
    </div>
  );
}
