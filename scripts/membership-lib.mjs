export function yearsBetween(start, end) {
  if (!start) return 0;
  const s = new Date(start);
  const e = end ? new Date(end) : new Date();
  if (Number.isNaN(s.getTime())) return 0;
  const ms = e.getTime() - s.getTime();
  if (ms <= 0) return 0;
  return ms / (365.25 * 24 * 60 * 60 * 1000);
}

export function mandateDurationYears(mandate, legislatureMeta, referenceDate = new Date()) {
  const pid = mandate.parliament_period?.id;
  if (!pid) return 0;
  const meta = legislatureMeta.get(pid);
  const start = mandate.start_date ?? meta?.start ?? null;
  let end = mandate.end_date;
  if (!end && meta?.end) {
    const periodEnd = new Date(meta.end);
    if (periodEnd < referenceDate) end = meta.end;
  }
  return yearsBetween(start, end);
}

export function totalMembershipYears(mandates, legislatureMeta, referenceDate) {
  return mandates.reduce(
    (sum, m) => sum + mandateDurationYears(m, legislatureMeta, referenceDate),
    0,
  );
}

export function membershipYearsInPeriod(
  mandates,
  viewedPeriodId,
  legislatureMeta,
  referenceDate,
) {
  return mandates
    .filter((m) => m.parliament_period?.id === viewedPeriodId)
    .reduce(
      (sum, m) =>
        sum + mandateDurationYears(m, legislatureMeta, referenceDate),
      0,
    );
}

export function pensionEffectiveYears(totalYears, yearsInViewed, rate) {
  if (yearsInViewed <= 0) return totalYears;
  return totalYears - yearsInViewed + yearsInViewed * rate;
}