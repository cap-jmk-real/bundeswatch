import { describe, expect, it } from 'vitest';
import {
  mandateDurationYears,
  membershipYearsInPeriod,
  pensionEffectiveYears,
  totalMembershipYears,
} from './membership';

const meta = new Map([
  [132, { id: 132, start: '2021-10-26', end: '2025-03-24' }],
  [161, { id: 161, start: '2025-03-25', end: '2029-02-22' }],
]);

describe('mandateDurationYears', () => {
  it('uses mandate dates when present', () => {
    const y = mandateDurationYears(
      {
        parliament_period: { id: 132 },
        start_date: '2022-01-01',
        end_date: '2024-01-01',
      },
      meta,
      new Date('2026-01-01'),
    );
    expect(y).toBeCloseTo(2, 1);
  });

  it('falls back to legislature period end when mandate open but period ended', () => {
    const y = mandateDurationYears(
      {
        parliament_period: { id: 132 },
        start_date: null,
        end_date: null,
      },
      meta,
      new Date('2026-01-01'),
    );
    expect(y).toBeGreaterThan(3);
  });
});

describe('totalMembershipYears', () => {
  it('sums multiple mandates', () => {
    const mandates = [
      {
        parliament_period: { id: 132 },
        start_date: '2021-10-26',
        end_date: '2025-03-24',
      },
      {
        parliament_period: { id: 161 },
        start_date: '2025-03-25',
        end_date: null,
      },
    ];
    const ref = new Date('2026-06-01');
    const t = totalMembershipYears(mandates, meta, ref);
    expect(t).toBeGreaterThan(4);
  });
});

describe('pensionEffectiveYears', () => {
  it('weights only viewed period years', () => {
    expect(pensionEffectiveYears(10, 2, 0.5)).toBe(9);
    expect(pensionEffectiveYears(5, 0, 0)).toBe(5);
  });
});

describe('membershipYearsInPeriod', () => {
  it('counts only selected period', () => {
    const mandates = [
      {
        parliament_period: { id: 132 },
        start_date: '2021-10-26',
        end_date: null,
      },
      {
        parliament_period: { id: 161 },
        start_date: '2025-03-25',
        end_date: null,
      },
    ];
    const in20 = membershipYearsInPeriod(mandates, 132, meta, new Date('2026-01-01'));
    expect(in20).toBeGreaterThan(3);
    const in21 = membershipYearsInPeriod(mandates, 161, meta, new Date('2026-01-01'));
    expect(in21).toBeGreaterThan(0);
    expect(in21).toBeLessThan(in20);
  });
});