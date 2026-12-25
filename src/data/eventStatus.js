import { parseLooseDate } from "../scripts/cleanDate.js";

// The live sheet and the offline YAML can contain the same outdated labels.
// Only retire explicit statuses after a dated event's last day.
export function eventStatus(entry, now = new Date()) {
  const hasTag = /^upcoming$/i.test(entry.tag);
  const suffix = /\s*\(upcoming\)\s*$/i;
  if (!hasTag && !suffix.test(entry.title)) return entry;

  if (!/\b\d{4}\b/.test(entry.date)) return entry;

  // ISO dates parse as UTC, unlike the calendar dates in the Events sheet.
  const date = String(entry.date ?? "").replace(/^(\d{4}-\d{2}-\d{2})$/, "$1T00:00:00");
  const end = parseLooseDate(date, { preferEndOfPeriod: true });
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (Number.isNaN(end.valueOf()) || end >= today) return entry;

  const result = { ...entry };
  if (hasTag) delete result.tag;
  if (result.title) result.title = result.title.replace(suffix, "");
  return result;
}

// Replace only the original announcement. The program is public, attendance is unconfirmed.
export function homepageEventStatus(entry) {
  if (entry.title !== "In Motion" || !entry.body) return entry;
  const announcement = "I'm preparing to participate in [Solidarity AI](https://platform.coop/events/solidarity-ai/) at Chulalongkorn University in Bangkok, a conference focused on cooperative and community-governed AI.";
  const program = "The [Solidarity AI](https://platform.coop/events/solidarity-ai/) program in Bangkok (November 12–15, 2026) focused on cooperative and community-governed AI.";
  return { ...entry, body: entry.body.replace(announcement, program) };
}
