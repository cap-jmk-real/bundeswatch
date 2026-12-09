import { usePeriod } from '../data/PeriodContext';

export function PeriodSwitcher() {
  const { catalog, periodId, setPeriodId } = usePeriod();
  if (!catalog) return null;

  return (
    <div className="period-switch">
      <label htmlFor="wahlperiode-select">Wahlperiode</label>
      <select
        id="wahlperiode-select"
        value={periodId}
        onChange={(e) => setPeriodId(Number(e.target.value))}
      >
        {catalog.periods.map((p) => (
          <option key={p.id} value={p.id}>
            {p.label}
          </option>
        ))}
      </select>
    </div>
  );
}
