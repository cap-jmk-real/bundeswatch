export type VoteTimelineEntry = {
  pollId: number;
  date: string;
  label: string;
  vote: string;
  present: boolean;
};

export type Member = {
  id: number;
  mandateId: number;
  slug: string;
  name: string;
  party: string;
  faction: string;
  state: string;
  attendanceRate: number;
  votesPresent: number;
  votesTotal: number;
  membershipYears: number;
  membershipYearsInViewedPeriod: number;
  effectiveMembershipYears: number;
  actualMonthlyPay: number;
  hypotheticalMonthlyPay: number;
  monthlySavings: number;
  actualPensionMonthly: number;
  hypotheticalPensionMonthly: number;
  profileUrl?: string;
};

export type PeriodInfo = {
  id: number;
  wahlperiode: number;
  label: string;
  shortLabel: string;
};

export type SiteData = {
  meta: {
    fetchDate: string;
    generatedAt: string;
    parliamentPeriodId: number;
    wahlperiode: number;
    wahlperiodeLabel: string;
    pollCount: number;
    memberCount: number;
    voteCount: number;
    dataSources: { name: string; url: string; licence?: string }[];
  };
  compensation: {
    validFrom: string;
    abgeordnetenentschaedigungMonthlyEur: number;
    kostenpauschaleMonthlyEur: number;
    kostenpauschaleNote: string;
    pension: {
      ratePerYear: number;
      maxRate: number;
      legalReference: string;
      pensionPayNote?: string;
    };
    sources: { title: string; url: string; note?: string }[];
  };
  overview: {
    avgAttendance: number;
    totalHypotheticalMonthlySavings: number;
    totalPolls: number;
  };
  partyStats: { faction: string; avgAttendance: number; count: number }[];
  members: Member[];
};

export type DataCatalog = {
  defaultPeriodId: number;
  fetchDate: string;
  periods: PeriodInfo[];
  coverage: {
    periodId: number;
    wahlperiode: number;
    polls: number;
    members: number;
    votes: number;
    avgAttendance: number;
  }[];
};