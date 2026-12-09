import { Link, NavLink, Outlet } from 'react-router-dom';

export function Layout() {
  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="brand">
          <div className="brand-row">
            <h1 className="site-title">
              <Link to="/">Bundeswatch</Link>
            </h1>
            <span className="pill">Hypothetisch</span>
          </div>
          <p className="site-tagline">
            Hypothetische Bundestagsbezüge nach Teilnahme an namentlichen Abstimmungen
          </p>
        </div>
        <nav className="nav" aria-label="Hauptnavigation">
          <NavLink to="/" end>
            Übersicht
          </NavLink>
          <NavLink to="/leistungsgehalt">Leistungsgehalt</NavLink>
        </nav>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>Satire-Projekt von Julian M. Kleber. Keine Behörde, keine amtlichen Daten.</p>
        <nav aria-label="Weitere Seiten">
          <Link to="/leistungsgehalt/methodik">Methodik</Link>
          <Link to="/impressum">Impressum</Link>
        </nav>
      </footer>
    </div>
  );
}
