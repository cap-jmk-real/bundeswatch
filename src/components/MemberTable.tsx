import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Member } from '../types';
import { formatEur, formatPercent } from '../lib/format';

type SortKey = 'name' | 'attendanceRate' | 'hypotheticalMonthlyPay' | 'monthlySavings';

const SORT_LABELS: Record<SortKey, string> = {
  name: 'Name',
  attendanceRate: 'Teilnahme',
  hypotheticalMonthlyPay: 'Hypothetisch',
  monthlySavings: '„Ersparnis“',
};

const PAGE = 25;

type Props = {
  members: Member[];
  factions: string[];
  states: string[];
  wahlperiodeLabel: string;
};

export function MemberTable({ members, factions, states, wahlperiodeLabel }: Props) {
  const [search, setSearch] = useState('');
  const [faction, setFaction] = useState('');
  const [state, setState] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('attendanceRate');
  const [sortAsc, setSortAsc] = useState(true);
  const [limit, setLimit] = useState(PAGE);

  useEffect(() => {
    setLimit(PAGE);
  }, [search, faction, state, sortKey, sortAsc, members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = members.filter((m) => {
      if (faction && m.faction !== faction) return false;
      if (state && m.state !== state) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.party.toLowerCase().includes(q) ||
        m.faction.toLowerCase().includes(q)
      );
    });
    return [...rows].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv), 'de')
        : String(bv).localeCompare(String(av), 'de');
    });
  }, [members, search, faction, state, sortKey, sortAsc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'name');
    }
  }

  function th(key: SortKey, className?: string) {
    const active = sortKey === key;
    return (
      <th
        scope="col"
        className={className}
        aria-sort={active ? (sortAsc ? 'ascending' : 'descending') : 'none'}
      >
        <button type="button" onClick={() => toggleSort(key)}>
          {SORT_LABELS[key]}
          <span aria-hidden="true">{active ? (sortAsc ? '↑' : '↓') : ''}</span>
        </button>
      </th>
    );
  }

  const shown = filtered.slice(0, limit);

  return (
    <section className="section" aria-labelledby="members-title">
      <div className="section-head">
        <h2 id="members-title">Abgeordnete</h2>
        <p>{wahlperiodeLabel}. Beträge pro Monat, hypothetisch.</p>
      </div>
      <div className="filters">
        <label className="grow">
          Suche
          <input
            type="search"
            placeholder="Name oder Partei"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          Fraktion
          <select value={faction} onChange={(e) => setFaction(e.target.value)}>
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
        <label className="sort-mobile">
          Sortieren nach
          <select
            value={`${sortKey}:${sortAsc ? 'asc' : 'desc'}`}
            onChange={(e) => {
              const [k, d] = e.target.value.split(':');
              setSortKey(k as SortKey);
              setSortAsc(d === 'asc');
            }}
          >
            {(Object.keys(SORT_LABELS) as SortKey[]).flatMap((k) => [
              <option key={`${k}-asc`} value={`${k}:asc`}>
                {SORT_LABELS[k]} aufsteigend
              </option>,
              <option key={`${k}-desc`} value={`${k}:desc`}>
                {SORT_LABELS[k]} absteigend
              </option>,
            ])}
          </select>
        </label>
      </div>
      <p className="result-count" aria-live="polite">
        {shown.length} von {filtered.length} Einträgen
      </p>
      <div className="table-wrap">
        <table className="data-table stack">
          <thead>
            <tr>
              {th('name')}
              {th('attendanceRate')}
              {th('hypotheticalMonthlyPay', 'num')}
              {th('monthlySavings', 'num')}
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.mandateId}>
                <td className="cell-name">
                  <Link className="row-name" to={`/mdb/${m.slug}`}>
                    {m.name}
                  </Link>
                  <span className="sub">
                    {m.faction} · {m.state}
                  </span>
                </td>
                <td data-label="Teilnahme">
                  <span className="key">{formatPercent(m.attendanceRate)}</span>
                  <span className="sub">
                    {m.votesPresent} von {m.votesTotal}
                  </span>
                  <span className="bar" aria-hidden="true">
                    <span style={{ width: `${Math.round(m.attendanceRate * 100)}%` }} />
                  </span>
                </td>
                <td className="num key" data-label="Hypothetisch">
                  {formatEur(m.hypotheticalMonthlyPay)}
                </td>
                <td className="num" data-label="„Ersparnis“">
                  {formatEur(m.monthlySavings)}
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr>
                <td colSpan={4}>Keine Treffer. Suche oder Filter anpassen.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > shown.length && (
        <div className="load-more">
          <button type="button" className="btn" onClick={() => setLimit(limit + PAGE)}>
            {Math.min(PAGE, filtered.length - shown.length)} weitere anzeigen
          </button>
        </div>
      )}
    </section>
  );
}
