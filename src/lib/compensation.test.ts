import { describe, expect, it } from 'vitest';
import {
  attendanceRate,
  effectiveMembershipYears,
  hypotheticalMonthlyPay,
  isPresentVote,
  monthlyPaySavings,
  pensionMonthlyAmount,
  yearsBetween,
} from './compensation';

const config = {
  abgeordnetenentschaedigungMonthlyEur: 11833.47,
  pension: { ratePerYear: 0.025, maxRate: 0.65 },
};

describe('isPresentVote', () => {
  it('treats yes/no/abstain as present', () => {
    expect(isPresentVote('yes')).toBe(true);
    expect(isPresentVote('no')).toBe(true);
    expect(isPresentVote('abstain')).toBe(true);
    expect(isPresentVote('no_show')).toBe(false);
  });
});

describe('attendanceRate', () => {
  it('computes ratio', () => {
    expect(attendanceRate(90, 100)).toBe(0.9);
  });
  it('returns 1 when no votes', () => {
    expect(attendanceRate(0, 0)).toBe(1);
  });
});

describe('pay calculations', () => {
  it('scales pay by attendance', () => {
    expect(hypotheticalMonthlyPay(11833.47, 0.8)).toBeCloseTo(9466.776, 2);
    expect(monthlyPaySavings(11833.47, 0.8)).toBeCloseTo(2366.694, 2);
  });
});

describe('pensionMonthlyAmount', () => {
  it('applies 2.5% per year cap 65%', () => {
    expect(pensionMonthlyAmount(10, 11833.47, config)).toBeCloseTo(
      11833.47 * 0.25,
      2,
    );
    expect(pensionMonthlyAmount(30, 11833.47, config)).toBeCloseTo(
      11833.47 * 0.65,
      2,
    );
  });
});

describe('effectiveMembershipYears', () => {
  it('weights only the given period slice by attendance', () => {
    expect(effectiveMembershipYears(10, 2, 0.5)).toBe(9);
  });
});

describe('yearsBetween', () => {
  it('measures fractional years', () => {
    const y = yearsBetween('2020-01-01', '2022-01-01');
    expect(y).toBeCloseTo(2, 1);
  });
});