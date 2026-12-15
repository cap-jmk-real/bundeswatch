import { formatEur } from '../lib/format';
import type { Leistung, LeistungMeta } from '../types';
import { explainCountryCurrent } from '../lib/realWageRule';

const STATUS_SHORT: Record<string, string> = {
  rise: 'Reallöhne gestiegen',
  'no-rise': 'keine Reallohnsteigerung',
  'gap-data': 'Datenlücke',
  'gap-official': 'Entschädigung fehlt',
  'gap-office': 'nicht im Amt',
};

/**
 * Lesbare Formel des Leistungsgehalts mit Erklärung jeder Variablen (Deutsch, du).
 * Ohne member nur die allgemeine Formel (Methodik), mit member zusätzlich die eingesetzten Werte.
 */
export function FormulaBlock({ meta, member, name }: { meta: LeistungMeta; member?: Leistung | null; name?: string }) {
  const d = meta.longTerm.deferredShare;
  const keep = 1 - d;
  const l = member ?? null;
  const rows = l
    ? ([
        ['DE', 'Deutschland', l.baseMonthly, l.wealthBonus, l.deferredMatured, l.totalMonthly, l.realWageRule?.status],
        ['USA', 'USA', l.comparison.USA?.baseMonthly, l.comparison.USA?.wealthBonus, l.comparison.USA?.deferredMatured, l.comparison.USA?.totalMonthly, l.comparison.USA?.realWageRule?.status],
        ['CN', 'China', l.comparison.CN?.baseMonthly, l.comparison.CN?.wealthBonus, l.comparison.CN?.deferredMatured, l.comparison.CN?.totalMonthly, l.comparison.CN?.realWageRule?.status],
      ] as const)
    : [];
  return (
    <div className="formula-block" data-testid="formula-block">
      <div className="formula" role="math" aria-label="Formel des Leistungsgehalts">
        <div>Basis(Land, Jahr) = E(Jahr), wenn R(Land, Jahr) &gt; 0</div>
        <div>Basis(Land, Jahr) = B, sonst</div>
        <div>
          Leistungsgehalt(Land) = Basis(Land, Jahr) + {keep.toLocaleString('de-DE')} × (L + T + C) + W(Land) + D(Land)
        </div>
        <div>L = B × {meta.weights.outcomeLaws.toLocaleString('de-DE')} × Gesetzesfaktor</div>
        <div>T = B × {meta.weights.outcomeTaxes.toLocaleString('de-DE')} × Steuerbilanz</div>
        <div>C = B × {meta.weights.contribution.toLocaleString('de-DE')} × Beitragsanteil</div>
        <div>W(Land) = B × {meta.wealthParticipation.toLocaleString('de-DE')} × (gefühlter Reallohn im letzten Datenjahr ÷ gefühlter Reallohn im Eintrittsjahr − 1)</div>
      </div>
      <dl className="formula-legend">
        <dt>B</dt>
        <dd>Mindestlohn als Vollzeit-Monatsbetrag, {formatEur(meta.minimumWage.monthlyEur)}. Die Boni sind Anteile von B.</dd>
        <dt>E(Jahr)</dt>
        <dd>echte Abgeordnetenentschädigung des Jahres im Jahresdurchschnitt.</dd>
        <dt>R(Land, Jahr)</dt>
        <dd>
          reale Lohnveränderung der Bürger des Landes gegenüber dem Vorjahr. Deutschland: Destatis-Reallohnindex, 2026
          vorläufig (Q1 bis Q3 2026, Destatis). USA: realer Stundenverdienst des BLS. China: reale Lohnentwicklung der
          städtischen nicht privaten Einheiten (NBS). Gibt es für ein Jahr keinen Wert, zählt es als Datenlücke und dann bekommst du
          als Basis den Mindestlohn B.
        </dd>
        <dt>Basis(Land, Jahr)</dt>
        <dd>volle Entschädigung, wenn die Reallöhne im Land in diesem Jahr gestiegen sind, sonst der Mindestlohn B.</dd>
        <dt>L, T, C</dt>
        <dd>Boni für beschlossene Gesetze und die Steuerbilanz in deinem Amtszeitraum und für deinen eigenen Beitrag.</dd>
        <dt>{keep.toLocaleString('de-DE')} × (L + T + C)</dt>
        <dd>der sofort angerechnete Teil dieser drei Boni. Die andere Hälfte wird zur Langzeitprämie.</dd>
        <dt>D(Land)</dt>
        <dd>gereifte Langzeitprämie, fortgeschrieben mit dem gefühlten Reallohn des Landes.</dd>
        <dt>W(Land)</dt>
        <dd>Anteil am gefühlten Reallohn der Bürger des Landes seit deinem ersten Einzug in den Bundestag.</dd>
        <dt>Land</dt>
        <dd>Deutschland für die Hauptzahl, dazu USA und China für den Vergleich. Jedes Land nutzt seine eigene Reallohn-Regel.</dd>
      </dl>
      {l && (
        <div className="table-wrap">
          <table className="data-table compact" data-testid="formula-values">
            <thead>
              <tr>
                <th scope="col">Land</th>
                <th scope="col">Reallohn-Regel {l.realWageRule?.year ?? ''}</th>
                <th scope="col" className="num">Basis</th>
                <th scope="col" className="num">{keep.toLocaleString('de-DE')} × (L + T + C)</th>
                <th scope="col" className="num">W</th>
                <th scope="col" className="num">D</th>
                <th scope="col" className="num">Leistungsgehalt</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, label, base, wbonus, dfr, total, status]) => {
                if (base == null || total == null) return null;
                const bonus = keep * (l.bonusLaws + l.bonusTaxes + l.bonusContribution);
                return (
                  <tr key={k}>
                    <td>{label}</td>
                    <td>{status ? STATUS_SHORT[status] ?? status : ''}</td>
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
          {name && (
            <p className="muted">
              {[explainCountryCurrent(l, 'USA'), explainCountryCurrent(l, 'CN')].filter(Boolean).map((t) => `${name}, ${t}`).join(' ')}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
