export function todayStr(date = new Date()) {
  const tz = process.env.SCHOOL_TZ || "Africa/Cairo";
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(date); // YYYY-MM-DD
}
