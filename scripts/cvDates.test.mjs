import test from "node:test";
import assert from "node:assert/strict";
import { cvDate, prepareCvEntries } from "../src/utils/cvDates.js";

test("CV dates use month and year without inventing missing months", () => {
  for (const [source, expected] of [
    ["November 12–15, 2026", "Nov 2026"],
    ["Nov 2, 2026", "Nov 2026"],
    ["November, 2026", "Nov 2026"],
    ["2026-11-01", "Nov 2026"],
    ["2021 Sep", "Sep 2021"],
    ["2024", "2024"],
    ["2021 - 2023", "2021 – 2023"],
    ["Aug 2023 - June 2024", "Aug 2023 – Jun 2024"],
    ["Aug 2025 - Present", "Aug 2025 – Present"],
    ["Ongoing", "Present"],
    ["Fall 2026", "Fall 2026"],
    [undefined, ""],
  ]) assert.equal(cvDate(source).label, expected);
});

test("current roles precede completed periods, sorted by end and then start", () => {
  const dates = ["Jun 2022", "Aug 2024 - June 2025", "Aug 2025 - Present", "Aug 2025 - Dec 2025", "May 2025 - June 2025"];
  const source = dates.map(date => ({ date }));
  const sorted = prepareCvEntries(source);
  assert.deepEqual(sorted.map(row => row.date), [dates[2], dates[3], dates[4], dates[1], dates[0]]);
  assert.deepEqual(source, dates.map(date => ({ date })));
});

test("verified CV months only replace the original year-only records", () => {
  const title = "Tricks as Gentle Pressures";
  const [entry] = prepareCvEntries([{ title, date: "2026" }]);
  assert.equal(entry.cvDate.label, "Apr 2026");
  const [revision] = prepareCvEntries([{ title, date: "May 2026" }]);
  assert.equal(revision.cvDate.label, "May 2026");
  const [award] = prepareCvEntries([{ title: "Image of the Studio: Data Designer & Visualizer", date: 2024 }]);
  assert.equal(award.cvDate.label, "Mar 2025");
  assert.match(award.place, /2024.*Longlist/);
});

test("a partial date limits only its own section to years, keeping chronological order", () => {
  const section = dates => prepareCvEntries(dates.map(date => ({date}))).map(row => row.cvDate.label);
  assert.deepEqual(section(["2020 - 2021", "Sep 2023", "Jun 2026", "Ongoing", "Jan 2024 - May 2024"]),
    ["Present", "2026", "2024", "2023", "2020 – 2021"]);
  assert.deepEqual(section(["Jul 2025", "Mar 2026", "Aug 2025 - Present"]),
    ["Aug 2025 – Present", "Mar 2026", "Jul 2025"]);
  assert.deepEqual(section(["2021 - Present", "May 2020"]), ["2021 – Present", "2020"]);
});
