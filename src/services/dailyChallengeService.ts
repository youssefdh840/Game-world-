import { CountryData, Question } from '../types/game';
import { COUNTRIES } from './countryData';
import { QUESTIONS } from './questionData';
import { shuffleArraySeeded, shuffleQuestionOptions } from './questionService';
import { getTodayDateString } from './userService';

const DAILY_QUESTIONS_COUNT = 5;

/**
 * Countries that have at least 5 active questions in the local question bank.
 * Cached once so both HomeScreen and DailyChallengeModal agree on the exact same rotation.
 */
function getEligibleDailyCountries(): CountryData[] {
  const counts = new Map<string, number>();
  for (const q of QUESTIONS) {
    if (q.active === false) continue;
    const code = (q.countryCode || '').toUpperCase();
    if (!code) continue;
    counts.set(code, (counts.get(code) || 0) + 1);
  }
  const eligible = COUNTRIES.filter((c) => (counts.get(c.code.toUpperCase()) || 0) >= DAILY_QUESTIONS_COUNT);
  return eligible.length > 0 ? eligible : COUNTRIES;
}

const ELIGIBLE_DAILY_COUNTRIES: CountryData[] = getEligibleDailyCountries();

/**
 * Deterministically picks today's spotlight country based on the UTC date (YYYY-MM-DD).
 * Every explorer sees the exact same country on a given day, rotating smoothly each day.
 */
export function getDailySpotlightCountry(dateStr: string = getTodayDateString()): CountryData {
  const [y, m, d] = dateStr.split('-').map((n) => parseInt(n, 10));
  const dayNumber =
    Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)
      ? Math.floor(Date.UTC(y, m - 1, d) / 86_400_000)
      : Math.floor(Date.now() / 86_400_000);
  const pool = ELIGIBLE_DAILY_COUNTRIES;
  const idx = ((dayNumber % pool.length) + pool.length) % pool.length;
  return pool[idx];
}

/**
 * Selects 5 unique, active questions belonging strictly to the spotlight country
 * (shuffled deterministically by date so all players receive the same daily set).
 */
export function getDailyChallengeQuestions(
  country: CountryData = getDailySpotlightCountry(),
  dateStr: string = getTodayDateString(),
  count: number = DAILY_QUESTIONS_COUNT
): Question[] {
  const targetCode = country.code.toUpperCase();
  const seenIds = new Set<string>();
  const seenPrompts = new Set<string>();
  const countryQuestions: Question[] = [];

  for (const q of QUESTIONS) {
    if (q.active === false) continue;
    if ((q.countryCode || '').toUpperCase() !== targetCode) continue;
    const promptKey = (q.prompt || '').trim().toLowerCase();
    if (seenIds.has(q.id) || (promptKey && seenPrompts.has(promptKey))) continue;
    seenIds.add(q.id);
    if (promptKey) seenPrompts.add(promptKey);
    countryQuestions.push(q);
  }

  // Fallback only if a country somehow has fewer than `count` active questions
  let pool = countryQuestions;
  if (pool.length < count) {
    const extras = QUESTIONS.filter(
      (q) => q.active !== false && !seenIds.has(q.id) && q.category === 'country_quiz'
    );
    pool = [...countryQuestions, ...shuffleArraySeeded(extras, `daily_extra_${dateStr}_${targetCode}`)];
  }

  const picked = shuffleArraySeeded(pool, `daily_${dateStr}_${targetCode}`).slice(0, count);
  return picked.map((q, idx) =>
    shuffleQuestionOptions(q, `daily_opts_${dateStr}_${targetCode}_${q.id}_${idx}`)
  );
}

/**
 * Returns HH:MM:SS remaining until the next UTC midnight reset (matching getTodayDateString).
 */
export function getDailyResetCountdown(): string {
  const now = new Date();
  const nextMidnightUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  const diffSec = Math.max(0, Math.floor((nextMidnightUtc - now.getTime()) / 1000));
  const hours = Math.floor(diffSec / 3600);
  const minutes = Math.floor((diffSec % 3600) / 60);
  const seconds = diffSec % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}
