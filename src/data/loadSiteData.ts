import type { SiteData, VoteTimelineEntry } from '../types';

const EMPTY: SiteData = {
  meta: {
    fetchDate: '1970-01-01',
    generatedAt: '',
    parliamentPeriodId: 161,
    pollCount: 0,
    memberCount: 0,
    voteCount: 0,
    dataSources: [],
  },
  compensation: {
    validFrom: '2025-07-01',
    abgeordnetenentschaedigungMonthlyEur: 11833.47,
    kostenpauschaleMonthlyEur: 5467.27,
    kostenpauschaleNote: '',
    pension: {
      ratePerYear: 0.025,
      maxRate: 0.65,
      legalReference: '§ 20 AbgG',
    },
    sources: [],
  },
  overview: {
    avgAttendance: 0,
    totalHypotheticalMonthlySavings: 0,
    totalPolls: 0,
  },
  partyStats: [],
  members: [],
};

let cache: SiteData | null = null;

export async function loadSiteData(): Promise<SiteData> {
  if (cache) return cache;
  try {
    const res = await fetch('/data/site-data.json', { cache: 'no-cache' });
    if (res.ok) {
      cache = (await res.json()) as SiteData;
      return cache;
    }
  } catch {
    /* static hosting preview */
  }
  cache = EMPTY;
  return cache;
}

let timelineCache: Record<string, VoteTimelineEntry[]> | null = null;

export async function loadTimelines(): Promise<
  Record<string, VoteTimelineEntry[]>
> {
  if (timelineCache) return timelineCache;
  const res = await fetch('/data/timelines.json', { cache: 'no-cache' });
  if (!res.ok) return {};
  timelineCache = (await res.json()) as Record<string, VoteTimelineEntry[]>;
  return timelineCache;
}