import type { Streak } from './types';

/** ESPN's record carries the streak as two flat fields. count 0 = no games yet. */
export function parseStreak(record: { streakType?: string; streakLength?: number }): Streak {
  return { type: record.streakType === 'WIN' ? 'W' : 'L', count: record.streakLength || 0 };
}
