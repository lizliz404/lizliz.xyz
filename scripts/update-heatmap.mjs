import { writeFile } from 'node:fs/promises';

const USERNAME = process.argv[2] ?? 'lizliz404';
const res = await fetch(`https://github.com/users/${USERNAME}/contributions`, {
  headers: { 'User-Agent': 'lizliz-heatmap-updater/1.0' },
});
if (!res.ok) throw new Error(`GitHub contributions fetch failed: ${res.status}`);
const html = await res.text();

const dayMap = new Map();
for (const m of html.matchAll(/<td([^>]+)>/g)) {
  const attrs = m[1];
  const id = /id="(contribution-day-component-[^"]+)"/.exec(attrs)?.[1];
  const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(attrs)?.[1];
  const level = /data-level="(\d)"/.exec(attrs)?.[1];
  if (id && date && level !== undefined) {
    dayMap.set(id, { date, level: Number(level), count: 0 });
  }
}
for (const m of html.matchAll(/<tool-tip[^>]*for="(contribution-day-component-[^"]+)"[^>]*>([^<]+)<\/tool-tip>/g)) {
  const entry = dayMap.get(m[1]);
  if (!entry) continue;
  const cm = /([\d,]+)\s+contribution/.exec(m[2]);
  entry.count = cm ? Number(cm[1].replaceAll(',', '')) : 0;
}

const days = [...dayMap.values()].sort((a, b) => a.date.localeCompare(b.date));
const sumOfDays = days.reduce((acc, d) => acc + d.count, 0);
const headerMatch = /([\d,]+)\s+contributions?\s+in\s+the\s+last\s+year/.exec(html);
const total = headerMatch ? Number(headerMatch[1].replaceAll(',', '')) : sumOfDays;

const weeks = [];
let current = [];
for (const d of days) {
  const wd = new Date(`${d.date}T00:00:00Z`).getUTCDay();
  if (wd === 0 && current.length) {
    weeks.push({ contributionDays: current });
    current = [];
  }
  current.push({ ...d, weekday: wd });
}
if (current.length) weeks.push({ contributionDays: current });

const payload = JSON.stringify({ username: USERNAME, updatedAt: new Date().toISOString().slice(0, 10), total, sumOfDays, weeks });
await writeFile('public/github-heatmap.json', payload);
await writeFile('src/generated/github-heatmap.json', payload);
console.info(JSON.stringify({ event: 'heatmap-updated', username: USERNAME, days: days.length, weeks: weeks.length, total }));
