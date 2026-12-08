import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Member } from '../types';
import { formatEur, formatPercent } from '../lib/format';

type SortKey =
  | 'name'
  | 'faction'
  | 'state'
  | 'attendanceRate'
  | 'hypotheticalMonthlyPay'
  | 'monthlySavings';

type Props = {
  members: Member[];
  factions: string[];
  states: string[];
  wahlperiodeLabel: string;
};

export function MemberTable({
  members,
  factions,
  states,
  wahlperiodeLabel,
}: Props) {
  const [search, setSearch] = useState('');
  const [faction, setFaction] = useState('');
  const [state, setState] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('attendanceRate');
  const [sortAsc, setSortAsc] = useState(true);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = members.filter((m) => {
      if (faction && m.faction !== faction) return false;
      if (state && m.state !== state) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.party.toLowerCase().includes(q) ||
        m.faction.toLowerCase().includes(q)
      );
    });
    rows = [...rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv), 'de')
        : String(bv).localeCompare(String(av), 'de');
    });
    return rows;
  }, [members, search, faction, state, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  }

  function th(key: SortKey, label: string) {
    const arrow = sortKey === key ? (sortAsc ? ' ↑' : ' ↓') : '';
    return (
      <th onClick={() => toggleSort(key)} scope="col">
        {label}
        {arrow}
      </th>
    );
  }

  return (
    <section className="panel">
      <h2>Alle Abgeordneten ({wahlperiodeLabel}, Proxy-Daten)</h2>
      <div className="filters">
        <label>
          Suche
          <input
            type="search"
            placeholder="Name, Partei…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Fraktion
          <select
            value={faction}
            onChange={(e) => setFaction(e.target.value)}
          >
            <option value="">Alle</option>
            {factions.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label>
          Bundesland
          <select value={state} onChange={(e) => setState(e.target.value)}>
            <option value="">Alle</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
        {filtered.length} von {members.length} Einträgen
      </p>
      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              {th('name', 'Name')}
              {th('faction', 'Fraktion')}
              {th('state', 'Land')}
              {th('attendanceRate', 'Teilnahme')}
              <th scope="col">Ist-Entschädigung</th>
              {th('hypotheticalMonthlyPay', 'Hypothetisch')}
              {th('monthlySavings', '„Ersparnis“')}
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr key={m.mandateId}>
                <td>
                  <Link to={`/mdb/${m.slug}`}>{m.name}</Link>
                </td>
                <td>{m.faction}</td>
                <td>{m.state}</td>
                <td className="num">
                  {formatPercent(m.attendanceRate)}
                  <br />
                  <span style={{ color: 'var(--ink-muted)', fontSize: '0.75rem' }}>
                    {m.votesPresent}/{m.votesTotal}
                  </span>
                </td>
                <td className="num">{formatEur(m.actualMonthlyPay)}</td>
                <td className="num">{formatEur(m.hypotheticalMonthlyPay)}</td>
                <td className="num">{formatEur(m.monthlySavings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}