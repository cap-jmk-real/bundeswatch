import type { VoteTimelineEntry } from '../types';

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