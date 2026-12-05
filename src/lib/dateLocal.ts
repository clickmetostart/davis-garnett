const TAMPA_TIMEZONE = 'America/New_York';

/**
 * Returns YYYY-MM-DD in Tampa Bay local time (America/New_York)
 * so evening hours after 7 PM EST never roll "Today" to tomorrow.
 */
export function getLocalIsoDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TAMPA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Formats YYYY-MM-DD into a friendly human label (e.g. "Sat, Dec 5").
 */
export function formatFriendlyDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const match = String(isoDate).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const parsed = match
    ? new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00`)
    : new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return String(isoDate);
  return parsed.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

