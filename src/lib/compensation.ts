export type CompensationConfig = {
  abgeordnetenentschaedigungMonthlyEur: number;
  pension: {
    ratePerYear: number;
    maxRate: number;
  };
};

/** Present if vote is yes, no, or abstain (not no_show). */
export function isPresentVote(vote: string): boolean {
  return vote === 'yes' || vote === 'no' || vote === 'abstain';
}

export function attendanceRate(present: number, total: number): number {
  if (total <= 0) return 1;
  return present / total;
}

export function hypotheticalMonthlyPay(
  fullMonthlyPay: number,
  rate: number,
): number {
  return fullMonthlyPay * rate;
}

export function monthlyPaySavings(fullMonthlyPay: number, rate: number): number {
  return fullMonthlyPay * (1 - rate);
}

/** Pension share per § 20 AbgG: min(years × ratePerYear, maxRate) × monthly compensation. */
export function pensionMonthlyAmount(
  membershipYears: number,
  monthlyCompensation: number,
  config: CompensationConfig,
): number {
  const { ratePerYear, maxRate } = config.pension;
  const share = Math.min(membershipYears * ratePerYear, maxRate);
  return monthlyCompensation * share;
}

/** Weight only the viewed period's membership years by the attendance proxy. */
export function effectiveMembershipYears(
  totalMembershipYears: number,
  yearsInViewedPeriod: number,
  attendanceRateValue: number,
): number {
  if (yearsInViewedPeriod <= 0) return totalMembershipYears;
  return (
    totalMembershipYears -
    yearsInViewedPeriod +
    yearsInViewedPeriod * attendanceRateValue
  );
}

export function yearsBetween(startIso: string | null, endIso: string | null): number {
  const start = startIso ? new Date(startIso) : null;
  const end = endIso ? new Date(endIso) : new Date();
  if (!start || Number.isNaN(start.getTime())) return 0;
  const ms = end.getTime() - start.getTime();
  if (ms <= 0) return 0;
  return ms / (365.25 * 24 * 60 * 60 * 1000);
}

export function slugify(name: string, id: number): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base}-${id}`;
}