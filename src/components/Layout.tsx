import { NavLink, Outlet } from 'react-router-dom';

export function Layout() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <div>
          <h1 className="site-title">Bundeswatch</h1>
          <p className="site-tagline">
            Hypothetischer Blick auf Anwesenheit bei namentlichen Abstimmungen
            im Bundestag. Ein Satire-Projekt von Julian M. Kleber.
          </p>
        </div>
        <nav className="nav" aria-label="Hauptnavigation">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/leistungsgehalt">Leistungsgehalt (Satire)</NavLink>
          <NavLink to="/impressum">Impressum</NavLink>
        </nav>
      </header>
      <Outlet />
      <footer className="site-footer">
        <p>
          Keine Behörde. Keine amtlichen Daten.{' '}
          <a href="https://bundeswatch.d3bu7.com">bundeswatch.d3bu7.com</a>
        </p>
      </footer>
    </div>
  );
}