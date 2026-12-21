import { http, request } from './client';
import * as db from './mock-data';
import type { RewardsSummary } from './types';

export const rewardsApi = {
  /** GET /rewards/me */
  summary: () =>
    request(
      'rewards',
      () => http.get<RewardsSummary>('/rewards/me'),
      () => {
        const points = db.me.points;
        const badges = db.badges.map((b) => ({ ...b, achieved: points >= b.pointsRequired }));
        const next = badges.find((b) => !b.achieved) ?? null;
        const current = [...badges].reverse().find((b) => b.achieved);
        return {
          points,
          rank: current?.rank ?? 'Casual',
          nextRank: next?.rank ?? null,
          nextRankPoints: next?.pointsRequired ?? null,
          badges,
        };
      }
    ),
};
