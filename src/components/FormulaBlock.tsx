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
        ['DE', 'Deutschland', l.baseMonthly, l.wealthBonus, l.deferredMatured, l.totalMonthly, l.realWageRule?.status, l.realWageRule?.score],
        ['USA', 'USA', l.comparison.USA?.baseMonthly, l.comparison.USA?.wealthBonus, l.comparison.USA?.deferredMatured, l.comparison.USA?.totalMonthly, l.comparison.USA?.realWageRule?.status, l.comparison.USA?.realWageRule?.score],
        ['CN', 'China', l.comparison.CN?.baseMonthly, l.comparison.CN?.wealthBonus, l.comparison.CN?.deferredMatured, l.comparison.CN?.totalMonthly, l.comparison.CN?.realWageRule?.status, l.comparison.CN?.realWageRule?.score],
      ] as const)
    : [];
  return (
    <div className="formula-block" data-testid="formula-block">
      <div className="formula" role="math" aria-label="Formel des Leistungsgehalts">
        <div>z_i = g_i ÷ s_i, S(Jahr) = Summe z_i ÷ 6 (fehlende Indikatoren anteilig)</div>
        <div>Basis(Land, Jahr) = E(Jahr), wenn S(Jahr) &gt; 0, sonst B</div>
        <div>I(Jahr) = I(Jahr−1) × (1 + S(Jahr) ÷ 100), Start I = 100 in {meta.leistungsindex?.baseYear ?? 2013}</div>
        <div>
          Leistungsgehalt(Land) = Basis + {keep.toLocaleString('de-DE')} × (L + T + C) + W(Land) + D(Land)
        </div>
        <div>L = B × {meta.weights.outcomeLaws.toLocaleString('de-DE')} × Gesetzesfaktor</div>
        <div>T = B × {meta.weights.outcomeTaxes.toLocaleString('de-DE')} × Steuerbilanz</div>
        <div>C = B × {meta.weights.contribution.toLocaleString('de-DE')} × Beitragsanteil</div>
        <div>W(Land) = B × {meta.wealthParticipation.toLocaleString('de-DE')} × (I(letztes Jahr) ÷ I(Eintrittsjahr) − 1)</div>
        <div>
          D(Land) = Σ je Ereignis: {d.toLocaleString('de-DE')} × Anteil an L, T oder C × Reife × I(letztes Jahr) ÷ I(Ereignisjahr)
        </div>
        <div>Leistungsrente: je Mandatsjahr 2,5 % vom Kern des Jahres, fortgeschrieben mit I(letztes Jahr) ÷ I(Erwerbsjahr), höchstens 65 %</div>
      </div>
      {name && l?.realWageRule && (
        <p className="muted">
          {l.realWageRule.scoreYearGap && l.realWageRule.basisScoreYear
            ? `Basis Stichtag ${year} nach Jahresscore ${l.realWageRule.basisScoreYear}`
            : typeof l.realWageRule.score === 'number'
              ? `Jahresscore Deutschland ${year}: ${l.realWageRule.score.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: 'exceptZero' })}`
              : null}
        </p>
      )}
      {l && (
        <div className="table-wrap">
          <table className="data-table compact" data-testid="formula-values">
            <thead>
              <tr>
                <th scope="col">Land</th>
                <th scope="col">Score {year}</th>
                <th scope="col" className="num">Basis</th>
                <th scope="col" className="num">{keep.toLocaleString('de-DE')} × (L + T + C)</th>
                <th scope="col" className="num">W</th>
                <th scope="col" className="num">D</th>
                <th scope="col" className="num">Leistungsgehalt</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, label, base, wbonus, dfr, total, status, score]) => {
                if (base == null || total == null) return null;
                const bonus = keep * (l.bonusLaws + l.bonusTaxes + l.bonusContribution);
                return (
                  <tr key={k}>
                    <td>{label}</td>
                    <td>
                      {status ? STATUS_SHORT[status] ?? status : ''}
                      {typeof score === 'number' ? ` (${score.toLocaleString('de-DE', { minimumFractionDigits: 2, signDisplay: 'exceptZero' })})` : ''}
                    </td>
                    <td className="num">{formatEur(base)}</td>
                    <td className="num">{formatEur(bonus)}</td>
                    <td className="num">{wbonus == null ? '' : formatEur(wbonus)}</td>
                    <td className="num">{dfr == null ? '' : formatEur(dfr)}</td>
                    <td className="num"><strong>{formatEur(total)}</strong></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}