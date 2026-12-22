import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
function data(name) {
  const js = readFileSync(
    new URL("../data/" + name + ".js", import.meta.url),
    "utf8",
  );
  return JSON.parse(
    js
      .slice(js.indexOf("=") + 1)
      .trim()
      .replace(/;$/, ""),
  );
}
const hospitals = data("hospitals"),
  notices = data("notices"),
  jobs = data("jobs"),
  sources = data("sources"),
  districts = data("map");
assert.equal(Object.keys(districts).length, 16);
const daily = data("daily");
assert(
  Number.isFinite(Date.parse(daily.time)) && daily.time.endsWith("+08:00"),
);
assert(Object.keys(daily.sources).length > 0);
for (const [url, result] of Object.entries(daily.sources)) {
  validUrl(url);
  assert.equal(typeof result.ok, "boolean");
  assert(Number.isInteger(result.added) && result.added >= 0);
  if (result.ok) assert.equal(result.lastOK, daily.time);
}
for (const r of [...daily.jobs, ...daily.notices]) {
  validDate(r.discoveredOn);
  assert.equal(new URL(r.url).origin, new URL(r.source).origin);
  assert.equal(new URL(r.url).protocol, "https:");
  assert(/^auto[a-f0-9]{16}$/.test(r.id));
}
for (const info of Object.values(daily.states)) {
  if (info.checked) validDate(info.checked);
  if (info.missingSince) validDate(info.missingSince);
  assert(info.open == null || typeof info.open === "boolean");
}
jobs.push(...daily.jobs);
notices.push(...daily.notices);
const ids = new Set();
function validUrl(u) {
  const url = new URL(u);
  assert(
    ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password,
    u,
  );
}
function validDate(d) {
  assert.equal(new Date(d).toISOString().slice(0, 10), d);
}
for (const obj of [...hospitals, ...notices, ...jobs]) {
  assert(obj.id && !ids.has(obj.id), "Duplicate ID " + obj.id);
  ids.add(obj.id);
  validUrl(obj.url);
  for (const u of [obj.website, obj.portal, obj.url2].filter(Boolean))
    validUrl(u);
  assert(
    !JSON.stringify(obj).match(/None|undefined|<script|[0-9]{17}[0-9Xx]/),
    obj.id,
  );
}
for (const h of hospitals) {
  assert(h.n && districts[h.d], h.n);
  for (const d of h.also || []) assert(districts[d], d);
}
for (const r of notices) {
  assert(!r.hospital || hospitals.some((x) => x.id === r.hospital), r.id);
  assert(districts[r.area] || r.area === "全市");
}
for (const r of [...notices, ...jobs]) {
  validDate(r.date);
  if (r.start) validDate(r.start);
  if (r.end) validDate(r.end);
  if (r.end && r.start) assert(r.start <= r.end, r.id);
}
assert.equal(new Set(sources.map((s) => s[1])).size, sources.length);
for (const [name, url] of sources) {
  assert(name);
  validUrl(url);
}
console.log({
  institutions: hospitals.length,
  linked: new Set(notices.map((r) => r.hospital).filter(Boolean)).size,
  announcements: new Set(notices.map((r) => r.url)).size,
  records: notices.length,
  jobs: jobs.length,
  sources: sources.length,
});
