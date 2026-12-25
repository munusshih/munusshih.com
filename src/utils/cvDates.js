import { parseLooseDate } from "../scripts/cleanDate.js";

const monthYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

// Only supplement the original year-only records. Later edits in Sheets win.
const dateDetails = new Map([
  // Munus Shih CV, May 2025, Education.
  ["M.F.A. Design and Technology", { source: "2021 - 2023", date: "Aug 2021 – Jun 2023" }],
  ["B.S. Engineering and System Science", { source: "2016 - 2021", date: "Aug 2016 – Jun 2021" }],
  // https://cultbytes.com/tricks-as-gentle-pressures/ (datePublished)
  ["Tricks as Gentle Pressures", { source: "2026", date: "Apr 2026" }],
  // The award year and the announcement year are different.
  // https://datavisualizationsociety.org/iib-awards-faqs/
  ["Image of the Studio: Data Designer & Visualizer", {
    source: "2024",
    date: "Mar 2025",
    place: "2024 Information is Beautiful Awards, Longlist",
  }],
]);

function period(input) {
  if (/^(present|ongoing|now)$/i.test(input)) {
    return { label: "Present", year: "Present", time: Infinity };
  }
  // Treat ISO dates as calendar dates, even west of UTC.
  const date = parseLooseDate(input.replace(/^(\d{4}-\d{2}-\d{2})$/, "$1T00:00:00"));
  if (!Number.isFinite(date.getTime())) {
    return { label: input, year: input.match(/\b\d{4}\b/)?.[0] ?? input, time: -Infinity, yearOnly: !!input };
  }

  // A year or semester in the source doesn't imply a specific month.
  const yearOnly = /^(?:(?:spring|summer|fall|winter) )?\d{4}$/i.test(input);
  return {
    label: yearOnly ? input : monthYear.format(date),
    year: String(date.getFullYear()),
    time: date.getTime(),
    yearOnly,
  };
}

function range(start, end) {
  return start === end ? start : `${start} – ${end}`;
}

export function cvDate(value) {
  const raw = String(value ?? "").trim();
  // Split only after a year, so "November 12–15, 2026" stays a single month.
  const [from, to] = raw.split(/(?<=\d{4})\s*[–—-]\s*(?=[A-Za-z]|\d{4})/);
  const start = period(from);
  const end = to ? period(to) : start;
  return {
    label: range(start.label, end.label),
    years: range(start.year, end.year),
    yearOnly: start.yearOnly || end.yearOnly,
    start: start.time,
    end: end.time,
  };
}

// Called once per section. Keep full dates for sorting even if one entry
// limits the whole section to year precision.
export function prepareCvEntries(entries) {
  const rows = entries.map((entry) => {
    const detail = dateDetails.get(entry.title);
    const extra = detail && String(entry.date).trim() === detail.source ? detail : null;
    return {
      ...entry,
      place: extra?.place ?? entry.place,
      cvDate: cvDate(extra?.date ?? entry.date),
    };
  });
  if (rows.some(row => row.cvDate.yearOnly)) {
    for (const { cvDate } of rows) cvDate.label = cvDate.years;
  }
  return rows.sort((a, b) => b.cvDate.end - a.cvDate.end || b.cvDate.start - a.cvDate.start);
}
