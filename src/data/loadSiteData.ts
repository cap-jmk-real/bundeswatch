import type { LeistungDetail, LeistungPoll, VoteTimelineEntry } from '../types';

let timelineCache: Record<string, Record<string, VoteTimelineEntry[]>> = {};

export async function loadTimelines(
  periodId: number,
): Promise<Record<string, VoteTimelineEntry[]>> {
  if (timelineCache[periodId]) return timelineCache[periodId];
  const res = await fetch(`/data/period-${periodId}/timelines.json`, {
    cache: 'no-cache',
  });
  if (!res.ok) return {};
  const data = (await res.json()) as Record<string, VoteTimelineEntry[]>;
  timelineCache[periodId] = data;
  return data;
}

const detailCache: Record<number, Record<string, LeistungDetail>> = {};
let pollsCache: LeistungPoll[] | null = null;

export async function loadLeistungDetail(
  periodId: number,
): Promise<Record<string, LeistungDetail>> {
  if (detailCache[periodId]) return detailCache[periodId];
  const res = await fetch(`/data/period-${periodId}/leistung-detail.json`, {
    cache: 'no-cache',
  });
  if (!res.ok) return {};
  const data = (await res.json()) as Record<string, LeistungDetail>;
  detailCache[periodId] = data;
  return data;
}

export async function loadLeistungPolls(): Promise<LeistungPoll[]> {
  if (pollsCache) return pollsCache;
  const res = await fetch('/data/leistung-polls.json', { cache: 'no-cache' });
  if (!res.ok) return [];
  pollsCache = (await res.json()) as LeistungPoll[];
  return pollsCache;
}
