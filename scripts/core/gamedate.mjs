/** The game date from Simple Calendar or the core calendar, for orbital positions. */
export function gameDate() {
  const sc = globalThis.SimpleCalendar?.api;
  try {
    if (sc?.timestamp && sc?.timestampToDate) {
      const d = sc.timestampToDate(sc.timestamp());
      if (d && Number.isFinite(d.year)) return { year: d.year, month: d.month + 1, day: d.day + 1, hour: d.hour ?? 12 };
    }
  } catch { /* fall through to the core calendar */ }
  const cal = game.time.calendar;
  const c = cal?.timeToComponents?.(game.time.worldTime);
  const zero = Number.isFinite(cal?.years?.yearZero) ? cal.years.yearZero : 0;
  if (c) return { year: c.year + zero, month: (c.month ?? 0) + 1, day: (c.dayOfMonth ?? 0) + 1, hour: c.hour ?? 12 };
  return { year: 2526, month: 1, day: 1, hour: 12 };
}
