import { NavLink } from 'react-router-dom';
import { WindowControls } from './WindowControls';
import s from './AppBar.module.css';

const links = [
  { to: '/', label: 'Agora', end: true },
  { to: '/overlay', label: 'HUD' },
  { to: '/benchmarks', label: 'Sessões' },
  { to: '/settings', label: 'Ajustes' },
];

export function AppBar() {
  return (
    <header className={s.bar} data-tauri-drag-region>
      <span className={s.name} data-tauri-drag-region>Framelode</span>
      <nav className={s.nav} aria-label="Principal">
        {links.map(({ label, ...link }) => (
          <NavLink key={link.to} {...link} className={s.link}>{label}</NavLink>
        ))}
      </nav>
      <WindowControls labels={['Minimizar', 'Maximizar', 'Fechar']} />
    </header>
  );
}
