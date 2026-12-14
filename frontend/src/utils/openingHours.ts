/**
 * Opening-hours evaluation for OpenStreetMap `opening_hours` strings.
 *
 * Supports the subset that covers the vast majority of UK healthcare tags:
 *   - "24/7"
 *   - weekday selectors: "Mo", "Mo-Fr", "Sa-Mo" (wrapping), "Mo,We,Fr", "Mo-We,Fr"
 *   - one or more time spans: "09:00-12:30,13:30-17:30"
 *   - overnight spans: "22:00-02:00", end "24:00"
 *   - "off" / "closed"
 *   - rules separated by ";" or by "," before a new weekday selector
 *   - rules without a weekday selector (apply every day)
 *   - "PH ..." rules are ignored (we can't know bank holidays offline)
 *
 * Anything it doesn't understand (months, week numbers, sunrise, open-ended
 * "18:00+", "||" fallbacks, comments) yields `undefined` — "unknown" is
 * always safer than telling someone a pharmacy is open when it isn't.
 *
 * Evaluation uses UK local time (Europe/London), not the device timezone.
 */

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
export type DayIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Monday

const DAY_TOKEN = '(?:Mo|Tu|We|Th|Fr|Sa|Su)';
const DAY_SELECTOR_RE = new RegExp(
  `^(${DAY_TOKEN}(?:-${DAY_TOKEN})?(?:,${DAY_TOKEN}(?:-${DAY_TOKEN})?)*)(?:\\s+|$)(.*)$`
);
const TIME_SPAN_RE = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/;
const UNSUPPORTED_RE =
  /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|week|sunrise|sunset|dawn|dusk|SH|easter)\b|\|\||"|\+|\[/;

type Interval = [number, number]; // minutes from midnight; end may exceed 1440 (overnight)

interface Rule {
  days: Set<DayIndex>;
  intervals: Interval[]; // empty = closed
}

function dayIndex(token: string): DayIndex {
  return DAYS.indexOf(token as (typeof DAYS)[number]) as DayIndex;
}

function parseDaySelector(selector: string): Set<DayIndex> {
  const days = new Set<DayIndex>();
  for (const part of selector.split(',')) {
    const [from, to] = part.split('-');
    const start = dayIndex(from);
    if (!to) {
      days.add(start);
      continue;
    }
    const end = dayIndex(to);
    // Walk forward with wrap-around (e.g. Sa-Mo = Sa, Su, Mo)
    for (let d = start; ; d = ((d + 1) % 7) as DayIndex) {
      days.add(d);
      if (d === end) break;
    }
  }
  return days;
}

function parseTimes(text: string): Interval[] | null {
  const trimmed = text.trim();
  if (trimmed === '' || /^(off|closed)$/i.test(trimmed)) return [];
  const intervals: Interval[] = [];
  for (const span of trimmed.split(',')) {
    const m = span.trim().match(TIME_SPAN_RE);
    if (!m) return null;
    const start = Number(m[1]) * 60 + Number(m[2]);
    let end = Number(m[3]) * 60 + Number(m[4]);
    if (start > 24 * 60 || end > 24 * 60 || Number(m[2]) > 59 || Number(m[4]) > 59) return null;
    if (end <= start) end += 24 * 60; // overnight
    intervals.push([start, end]);
  }
  return intervals;
}

/** Parse into rules; returns null if the string uses unsupported syntax. */
export function parseOpeningHoursRules(openingHours: string): Rule[] | null {
  const text = openingHours.trim();
  if (!text || UNSUPPORTED_RE.test(text)) return null;
  if (text === '24/7') return [{ days: new Set(DAYS.map((_, i) => i as DayIndex)), intervals: [[0, 1440]] }];

  // Split on ";" and on "," that starts a new day selector ("Mo-Fr 9-5, Sa 10-2")
  // — but keep day lists like "Mo,We,Fr" together.
  const ruleSplit = new RegExp(`,\\s*(?=(?:${DAY_TOKEN}|PH)\\b)`);
  const rawRules = text
    .split(';')
    .flatMap((r) =>
      r.split(ruleSplit).reduce<string[]>((acc, piece) => {
        const last = acc[acc.length - 1];
        if (last !== undefined && !/\d|\b(off|closed)\b/i.test(last)) acc[acc.length - 1] = `${last},${piece}`;
        else acc.push(piece);
        return acc;
      }, [])
    )
    .map((r) => r.trim())
    .filter(Boolean);

  const rules: Rule[] = [];
  for (const raw of rawRules) {
    if (/^PH\b/.test(raw)) continue; // bank-holiday rules: can't evaluate, skip

    const match = raw.match(DAY_SELECTOR_RE);
    let days: Set<DayIndex>;
    let timePart: string;
    if (match) {
      days = parseDaySelector(match[1]);
      timePart = match[2];
    } else {
      days = new Set(DAYS.map((_, i) => i as DayIndex));
      timePart = raw;
    }
    // "Mo-Fr" on its own (no times) isn't meaningful enough to trust
    if (match && timePart.trim() === '') return null;

    const intervals = parseTimes(timePart);
    if (intervals === null) return null;
    rules.push({ days, intervals });
  }
  return rules.length ? rules : null;
}

/** Intervals for a weekday: later matching rules override earlier ones (OSM semantics). */
function intervalsForDay(rules: Rule[], day: DayIndex): Interval[] | undefined {
  let result: Interval[] | undefined;
  for (const rule of rules) {
    if (rule.days.has(day)) result = rule.intervals;
  }
  return result;
}

/** Current weekday (0 = Monday) and minutes since midnight in Europe/London. */
export function londonNow(date: Date = new Date()): { day: DayIndex; minutes: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const weekdayMap: Record<string, DayIndex> = { Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6 };
  return {
    day: weekdayMap[get('weekday')] ?? 0,
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

/**
 * Is the facility open at `date`?
 * Returns `undefined` when hours are missing, unparseable, or don't cover today.
 */
export function isOpenAt(openingHours: string | undefined, date: Date = new Date()): boolean | undefined {
  const { day, minutes } = londonNow(date);
  return isOpenOnDayAt(openingHours, day, minutes);
}

/**
 * Is the facility open on weekday `day` (0 = Monday) at `minutes` past midnight?
 * Returns `undefined` when hours are missing or unparseable.
 */
export function isOpenOnDayAt(
  openingHours: string | undefined,
  day: DayIndex,
  minutes: number
): boolean | undefined {
  if (!openingHours) return undefined;
  const rules = parseOpeningHoursRules(openingHours);
  if (!rules) return undefined;

  const yesterday = ((day + 6) % 7) as DayIndex;
  const today = intervalsForDay(rules, day);
  const prev = intervalsForDay(rules, yesterday);

  // Still inside yesterday's overnight span?
  if (prev?.some(([s, e]) => e > 1440 && minutes + 1440 >= s && minutes + 1440 < e)) return true;

  // Today isn't mentioned: OSM treats it as closed.
  if (today === undefined) return false;
  return today.some(([s, e]) => minutes >= s && minutes < e);
}

/** Does the facility open at all on weekday `day`? `undefined` when hours are unknown. */
export function opensOnDay(openingHours: string | undefined, day: DayIndex): boolean | undefined {
  if (!openingHours) return undefined;
  const rules = parseOpeningHoursRules(openingHours);
  if (!rules) return undefined;
  const intervals = intervalsForDay(rules, day);
  return !!intervals && intervals.length > 0;
}

/** Is the facility open around the clock today? `undefined` when hours are unknown. */
export function isOpen24HoursOn(openingHours: string | undefined, day: DayIndex): boolean | undefined {
  if (!openingHours) return undefined;
  const rules = parseOpeningHoursRules(openingHours);
  if (!rules) return undefined;
  const intervals = intervalsForDay(rules, day);
  return !!intervals && intervals.some(([s, e]) => s === 0 && e >= 1440);
}

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
const DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const hhmm = (minutes: number) => {
  const m = minutes % (24 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

export interface WeeklyDay {
  day: string;
  open_time?: string;
  close_time?: string;
  is_closed: boolean;
  is_24_hours: boolean;
  display: string;
}

/**
 * Turn an OSM opening_hours string into a Monday–Sunday table.
 * Returns null when the string is missing or uses syntax we can't read,
 * so callers show "hours not listed" instead of guessing.
 */
export function weeklyHours(
  openingHours: string | undefined
): Partial<Record<(typeof DAY_KEYS)[number], WeeklyDay>> | null {
  if (!openingHours) return null;
  const rules = parseOpeningHoursRules(openingHours);
  if (!rules) return null;
  const week: Partial<Record<(typeof DAY_KEYS)[number], WeeklyDay>> = {};
  DAY_KEYS.forEach((key, i) => {
    const intervals = intervalsForDay(rules, i as DayIndex);
    const base = { day: DAY_LABELS[i] };
    if (!intervals || intervals.length === 0) {
      week[key] = { ...base, is_closed: true, is_24_hours: false, display: 'Closed' };
    } else if (intervals.length === 1 && intervals[0][0] === 0 && intervals[0][1] >= 1440) {
      week[key] = { ...base, is_closed: false, is_24_hours: true, display: 'Open 24 hours' };
    } else {
      week[key] = {
        ...base,
        is_closed: false,
        is_24_hours: false,
        open_time: hhmm(intervals[0][0]),
        close_time: hhmm(intervals[intervals.length - 1][1]),
        display: intervals.map(([s, e]) => `${hhmm(s)}–${e === 1440 ? 'midnight' : hhmm(e)}`).join(', '),
      };
    }
  });
  return week;
}
