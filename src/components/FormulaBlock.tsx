import { formatEur } from '../lib/format';
import type { Leistung, LeistungMeta } from '../types';

const STATUS_SHORT: Record<string, string> = {
  rise: 'Score über 0',
  'no-rise': 'Score 0 oder darunter',
  'gap-data': 'Datenlücke',
  'gap-official': 'Entschädigung fehlt',
  'gap-office': 'nicht im Amt',
};

/**
 * Formel des Leistungsgehalts mit eingesetzten Werten (Methodik und Mitgliedsseite).
 */
export function FormulaBlock({ meta, member, name }: { meta: LeistungMeta; member?: Leistung | null; name?: string }) {
  const d = meta.longTerm.deferredShare;
  const keep = 1 - d;
  const l = member ?? null;
  const year = l?.realWageRule?.year ?? '';
  const rows = l
    ? ([
        ['DE', 'Deutschland', l.realWageRule, l.baseMonthly, l.wealthBonus, l.deferredMatured, l.totalMonthly],
        ['USA', 'USA', l.comparison.USA?.realWageRule, l.comparison.USA?.baseMonthly, l.comparison.USA?.wealthBonus, l.comparison.USA?.deferredMatured, l.comparison.USA?.totalMonthly],
        ['CN', 'China', l.comparison.CN?.realWageRule, l.comparison.CN?.baseMonthly, l.comparison.CN?.wealthBonus, l.comparison.CN?.deferredMatured, l.comparison.CN?.totalMonthly],
      ] as const)
    : [];
  const basisLines =
    l &&
    rows
      .map(([_key, label, rule]) => {
        if (!rule?.scoreYearGap || !rule.basisScoreYear) return null;
        return `${label}: Basis Stichtag ${year} nach Jahresscore ${rule.basisScoreYear}`;
      })
      .filter(Boolean);

  return (
    <div className="formula-block" data-testid="formula-block">
      <div className="formula" role="math" aria-label="Formel des Leistungsgehalts">
        <div>z_i = g_i ÷ s_i, S(Jahr) = Summe z_i ÷ 6 (fehlende Indikatoren anteilig)</div>
        <div>Basis(Land, Jahr) = E(Jahr), wenn S(Jahr) &gt; 0, sonst B</div>
        <div>I(Jahr) = I(Jahr−1) × (1 + S(Jahr) ÷ 100), Start I = 100 in {meta.leistungsindex?.baseYear ?? 2013}</div>
        <div>
          Leistungsgehalt(Land) = Basis + {keep.toLocaleString('de-DE')} × (L + T + C) + W(Land) + Langzeitprämie D(Land)
        </div>
        <div>L = B × {meta.weights.outcomeLaws.toLocaleString('de-DE')} × Gesetzesfaktor</div>
        <div>T = B × {meta.weights.outcomeTaxes.toLocaleString('de-DE')} × Steuerbilanz</div>
        <div>C = B × {meta.weights.contribution.toLocaleString('de-DE')} × Beitragsanteil</div>
        <div>W(Land) = B × {meta.wealthParticipation.toLocaleString('de-DE')} × (I(letztes Jahr) ÷ I(Eintrittsjahr) − 1)</div>
        <div>
          Langzeitprämie D(Land) = Σ je Ereignis: {d.toLocaleString('de-DE')} × Anteil an L, T oder C × Reife × I(letztes Jahr) ÷ I(Ereignisjahr)
        </div>
        <div>Leistungsrente: je Mandatsjahr 2,5 % vom Kern des Jahres, fortgeschrieben mit I(letztes Jahr) ÷ I(Erwerbsjahr), höchstens 65 %</div>
      </div>
      {name && l?.realWageRule && (
        <p className="muted">
          {basisLines && basisLines.length > 0
            ? basisLines.join('. ') + (basisLines.length ? '.' : '')
            : typeof l.realWageRule.score === 'number'
              ? `Jahresscore Deutschland ${year}: ${l.realWageRule.score.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })}`
              : null}
        </p>
      )}
      {l && (
        <table className="data-table compact formula-values-table" data-testid="formula-values">
          <thead>
            <tr>
              <th scope="col">Land</th>
              <th scope="col">Score für die Basis</th>
              <th scope="col" className="num">Basis</th>
              <th scope="col" className="num">{keep.toLocaleString('de-DE')} × (L + T + C)</th>
              <th scope="col" className="num">W</th>
              <th scope="col" className="num">Langzeitprämie D</th>
              <th scope="col" className="num">Leistungsgehalt</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([k, label, rule, base, wbonus, dfr, total]) => {
              if (base == null || total == null) return null;
              const bonus = keep * (l.bonusLaws + l.bonusTaxes + l.bonusContribution);
              const score = rule?.score;
              const status = rule?.status;
              return (
                <tr key={k}>
                  <td data-label="Land">{label}</td>
                  <td data-label="Score für die Basis">
                    {status ? STATUS_SHORT[status] ?? status : ''}
                    {typeof score === 'number' ? ` (${score.toLocaleString('de-DE', { minimumFractionDigits: 2, signDisplay: 'exceptZero' })})` : ''}
                  </td>
                  <td className="num" data-label="Basis">
                    {formatEur(base)}
                  </td>
                  <td className="num" data-label={`${keep.toLocaleString('de-DE')} × (L + T + C)`}>
                    {formatEur(bonus)}
                  </td>
                  <td className="num" data-label="W">
                    {wbonus == null ? '' : formatEur(wbonus)}
                  </td>
                  <td className="num" data-label="Langzeitprämie D">
                    {dfr == null ? '' : formatEur(dfr)}
                  </td>
                  <td className="num" data-label="Leistungsgehalt">
                    <strong>{formatEur(total)}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}