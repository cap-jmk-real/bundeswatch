import { yearsBetween, effectiveMembershipYears } from './compensation';

export type MandateRecord = {
  parliament_period?: { id: number };
  start_date: string | null;
  end_date: string | null;
};

export type LegislatureMeta = {
  id: number;
  start: string | null;
  end: string | null;
};

function periodMeta(
  legislatureMeta: Map<number, LegislatureMeta>,
  periodId: number,
): LegislatureMeta | undefined {
  return legislatureMeta.get(periodId);
}

/**
 * Duration of one Bundestag mandate from actual dates, with legislature
 * period boundaries only when mandate start/end is missing.
 */
export function mandateDurationYears(
  mandate: MandateRecord,
  legislatureMeta: Map<number, LegislatureMeta>,
  referenceDate: Date = new Date(),
): number {
  const pid = mandate.parliament_period?.id;
  if (!pid) return 0;
  const meta = periodMeta(legislatureMeta, pid);
  const start = mandate.start_date ?? meta?.start ?? null;
  let end = mandate.end_date;
  if (!end && meta?.end) {
    const periodEnd = new Date(meta.end);
    if (periodEnd < referenceDate) end = meta.end;
  }
  return yearsBetween(start, end);
}

/** Sum of mandate durations for all Bundestag mandates of one person. */
export function totalMembershipYears(
  mandates: MandateRecord[],
  legislatureMeta: Map<number, LegislatureMeta>,
  referenceDate?: Date,
): number {
  let total = 0;
  for (const m of mandates) {
    total += mandateDurationYears(m, legislatureMeta, referenceDate);
  }
  return total;
}

export function membershipYearsInPeriod(
  mandates: MandateRecord[],
  viewedPeriodId: number,
  legislatureMeta: Map<number, LegislatureMeta>,
  referenceDate?: Date,
): number {
  return mandates
    .filter((m) => m.parliament_period?.id === viewedPeriodId)
    .reduce(
      (sum, m) =>
        sum + mandateDurationYears(m, legislatureMeta, referenceDate),
      0,
    );
}

/** Weight only the viewed period's membership years by attendance (proxy). */
export function pensionEffectiveYears(
  totalYears: number,
  yearsInViewedPeriod: number,
  attendanceRateValue: number,
): number {
  return effectiveMembershipYears(
    totalYears,
    yearsInViewedPeriod,
    attendanceRateValue,
  );
}