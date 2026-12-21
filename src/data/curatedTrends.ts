export type CuratedTrend = {
  id: string;
  title: string;
  hook: string;
  summary: string;
  format: string;
  reason: string;
  source: string;
  sourceUrl: string;
  checkedAt: string;
  viralVerified: boolean;
  evidenceUrl?: string;
};

/**
 * Editorial source of truth for the three TikTok trend slots per category.
 *
 * Add an item only after a human curator checks the linked TikTok Creative
 * Center page. Set viralVerified=true only when evidenceUrl points to the
 * exact current evidence supporting that label. Never infer virality from
 * an idea's popularity or from this file's presence.
 */
export const curatedTrends: Record<string, CuratedTrend[]> = {
  edukasi: [],
  teknologi: [],
  sains: [],
  sejarah: [],
  alam: [],
  hewan: [],
  kesehatan: [],
  finansial: [],
  gaming: [],
  olahraga: [],
  budaya: [],
  kuliner: [],
  travel: [],
  misteri: [],
};
