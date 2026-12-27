"use strict";
const $ = (id) => document.getElementById(id);
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const ic = (name, w = 18) =>
  `<svg class="icon" width="${w}" height="${w}" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[name]}</svg>`;
const button = (act, text, cls = "", id = "", title = "") =>
  `<button type="button" class="${cls}" data-do="${act}" data-id="${esc(id)}" ${title ? 'aria-label="' + esc(title) + '" title="' + esc(title) + '"' : ""}>${text}</button>`;
const tag = (s, c = "") => `<span class="tag ${c}">${esc(s)}</span>`;
const valid = (u) => {
  try {
    return ["https:", "http:"].includes(new URL(u).protocol);
  } catch {
    return false;
  }
};
const link = (url, t = "查看原文") =>
  valid(url)
    ? `<a class="link" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(t)}${ic("arrow-up-right", 15)}</a>`
    : "";
const empty = (t) => `<div class="empty">${t}</div>`;
const snapshot = "2026-12-22";
jobs.unshift(...daily.jobs);
notices.unshift(...daily.notices);
const displayTime = (s) => s.slice(0, 16).replace("T", " ");
const scanned = Object.values(daily.sources);
const scanStatus = () => {
  const late = Date.now() - Date.parse(daily.time) > 36 * 36e5;
  const passed = scanned.filter((s) => s.ok).length;
  const added = scanned.reduce((count, s) => count + s.added, 0);
  return `<div class="hint" id="scanStatus"><b>${late ? "更新超时 · " : ""}最近采集 ${esc(displayTime(daily.time))} · 成功 ${passed}/${scanned.length}</b>本次新收录 ${added} 条岗位或公告 · ${sources.length - scanned.length} 个来源需手动核对　${link("https://github.com/lazhucy/job_seek/actions/workflows/publish.yml", "运行记录")}</div>`;
};
const shanghaiClock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai",
});
const today = () => shanghaiClock.format(new Date());
const inWindow = (d) => {
  const cutoff = new Date(today());
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 3);
  return d >= cutoff.toISOString().slice(0, 10) && d <= today();
};
const pages = [
  ["map", "map", "招聘地图"],
  ["jobs", "briefcase-business", "企业招聘"],
  ["exams", "calendar-days", "招考与公示"],
  ["saved", "star", "我的关注"],
  ["sources", "rss", "信息源"],
];
const state = {
  page: "map",
  q: "",
  d: [],
  g: [],
  t: "",
  mode: "all",
  limit: 35,
  view: "",
  filter: "",
  match: "",
  tasks: [],
  saved: [],
  custom: [],
  muted: [],
};
const key = "huyi.local.v1";
const privateKeys = ["tasks", "saved", "custom", "muted"];
try {
  const old = JSON.parse(localStorage.getItem(key));
  for (const k of privateKeys) if (Array.isArray(old?.[k])) state[k] = old[k];
  // 周浦医院的历史名称已合并，迁移原有关注；待办及自定义来源保持原样。
  if (state.saved.includes("7e486bbb04")) {
    state.saved = [...new Set(state.saved.map((id) => id === "7e486bbb04" ? "41f68f0520" : id))];
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(privateKeys.map((k) => [k, state[k]]))));
  }
} catch {}
function save() {
  try {
    localStorage.setItem(
      key,
      JSON.stringify(Object.fromEntries(privateKeys.map((k) => [k, state[k]]))),
    );
  } catch {
    toast("浏览器无法保存，当前更改仅在本页有效");
  }
}
let timeout;
function toast(t) {
  const el = $("toast");
  ($("drawer").open ? $("drawer") : document.body).append(el);
  el.textContent = t;
  clearTimeout(timeout);
  timeout = setTimeout(() => (el.textContent = ""), 2300);
}
const allRegions = Object.keys(districts);
const regionsOf = (h) => [h.d, ...(h.also || [])];
const byId = (id) => hospitals.find((h) => h.id === id);
const saved = (id) => state.saved.includes(id);
const star = (id) =>
  button(
    "star",
    ic("star", 20),
    "star" + (saved(id) ? " marked" : ""),
    id,
    saved(id) ? "取消关注" : "加入关注",
  );
const sourceList = () => [
  ...state.custom,
  ...sources.map(([name, url, type, note]) => ({ name, url, type, note })),
];
const hiddenUrl = (url) =>
  state.muted.some(
    (u) =>
      sources.some((s) => s[1] === u) &&
      new URL(u).hostname === new URL(url).hostname,
  );
let cacheKey = "",
  activeRecords = [],
  historyIndex = new Map();
function records() {
  const version = today() + JSON.stringify(state.muted);
  if (version !== cacheKey) {
    activeRecords = notices
      .filter((r) => inWindow(r.date) && !hiddenUrl(r.url))
      .sort((a, b) => b.date.localeCompare(a.date));
    historyIndex = new Map();
    for (const r of activeRecords) {
      if (!historyIndex.has(r.hospital)) historyIndex.set(r.hospital, []);
      historyIndex.get(r.hospital).push(r);
    }
    cacheKey = version;
  }
  return activeRecords;
}
function historyFor(id) {
  records();
  return historyIndex.get(id) || [];
}
const isActive = (r) =>
  r.start && r.start <= today() && r.end >= today() && r.kind !== "公示";
const isLead = (r) =>
  (r.kind === "待核实" || (r.source && r.kind === "招考" && !r.end)) &&
  today() >= r.date &&
  (new Date(today()) - new Date(r.date)) / 864e5 <= (r.source ? 30 : 90);
const available = (j) =>
  daily.states[j.id]?.open !== false &&
  j.date <= today() &&
  (!j.end || j.end >= today()) &&
  !hiddenUrl(j.url);
const verified = (j) => {
  const info = daily.states[j.id];
  if (!info)
    return !j.source && new Date(today()) - new Date(snapshot) <= 864e5;
  return (
    info.open &&
    !info.missingSince &&
    new Date(today()) - new Date(info.checked) <= 864e5
  );
};
const recentJobs = () =>
  daily.jobs.filter(
    (j) =>
      available(j) &&
      verified(j) &&
      !j.discovered &&
      new Date(today()) - new Date(j.date) <= 3 * 864e5,
  );
const soon = () =>
  jobs
    .filter(
      (j) =>
        available(j) &&
        j.end &&
        new Date(j.end) - new Date(today()) <= 14 * 864e5,
    )
    .sort((a, b) => a.end.localeCompare(b.end));
const forecast = (rs) => {
  const dates = rs
    .filter((r) => r.kind === "招聘" && !isActive(r))
    .map((r) => r.start || r.date);
  if (!dates.length) return "";
  const m = [...new Set(dates.map((d) => Number(d.slice(5, 7))))].sort(
    (a, b) => a - b,
  );
  const month = m.find((n) => n >= Number(today().slice(5, 7))) || m[0];
  return (
    Number(today().slice(0, 4)) +
    (month < Number(today().slice(5, 7)) ? 1 : 0) +
    " 年 " +
    month +
    " 月"
  );
};
const titlePriority = [
  "复旦大学附属妇产科医院",
  "上海市第一妇婴保健院",
  "中国福利会国际和平妇幼保健院",
  "复旦大学附属中山医院青浦分院",
  "上海市儿童医院",
  "上海交通大学医学院附属瑞金医院",
  "上海市青浦区妇幼保健所",
  "上海交通大学医学院附属第九人民医院",
];
const order = (h) =>
  titlePriority.includes(h.n)
    ? titlePriority.indexOf(h.n)
    : 100 +
      ((["三甲", "三乙", "三级", "二甲", "二乙", "二级"].indexOf(h.g) + 7) % 7);
hospitals.sort((a, b) => order(a) - order(b));
function art(h) {
  const k =
    (titlePriority.indexOf(h.n) >= 0
      ? titlePriority.indexOf(h.n)
      : parseInt(h.id.slice(0, 3), 16)) % 5;
  const [p, c, b, d] = [
    ["#eaf3ff", "#3883ec", "#a5ceff", "#2864c7"],
    ["#e4f8f6", "#13ac9d", "#89ded1", "#108477"],
    ["#f2edff", "#8b6be6", "#cabbfc", "#624fc4"],
    ["#fff1e6", "#fc9156", "#ffcd99", "#db6733"],
    ["#e8f5ff", "#399bdd", "#97d5f9", "#237db7"],
  ][k];
  let windows = "";
  for (const x of [12, 18, 25, 31, 38, 44])
    for (const y of [30, 36, 42])
      if (y !== 42 || x < 23 || x > 33)
        windows += `<rect x="${x}" y="${y}" width="3" height="3.6" fill="${x === 25 || x === 31 ? b : "#fff"}" rx=".6"/>`;
  return `<svg class="art" viewBox="0 0 59 59" aria-hidden="true"><rect width="59" height="59" rx="14" fill="${p}"/><path fill="${b}" d="M9 49V${20 + k}H50V49Z"/><path d="M8 ${20 + k}h43v3H8z" fill="${c}"/><path fill="white" d="M21 49V12h17v37"/><path fill="${c}" d="M20 10h19v4H20zM25 39h9v10h-9z"/><path stroke="${d}" stroke-width="1.6" d="M7 49h45"/><path d="M29.5 17v10M24.5 22h10" stroke="${k === 0 ? "#f37275" : c}" stroke-width="3.4"/>${windows}<path d="M29.5 40v8" stroke="white"/><path d="M9 49v-6m41 6v-6" stroke="${d}" stroke-width="1.6"/><g fill="${c}"><ellipse cx="9" cy="41" rx="3.2" ry="5.4"/><ellipse cx="50" cy="42" rx="3.2" ry="4.5"/></g></svg>`;
}
function meta(h) {
  const selected = regionsOf(h).filter((d) => state.d.includes(d));
  return `<div class="tags">${tag(h.g || "等级待核", h.g.startsWith("三") ? "blue" : h.g.startsWith("二") ? "purple" : "")}${h.t === "社区" ? tag("社区", "green") : ""}${h.o ? tag(h.o, h.o === "民营" ? "orange" : "") : ""}${[...new Set(selected.length ? selected : [h.d])].map((d) => tag(d)).join("")}</div>`;
}
function status(rs) {
  const active = rs.find(isActive),
    pending = rs.find(isLead),
    next = forecast(rs);
  const [cls, icon, txt] = active
    ? ["hot", "calendar-days", "报名中 · " + active.end + " 截止"]
    : pending
      ? ["hot", "clock-3", "招聘公告 · 报名状态待核实"]
      : rs[0]?.kind === "公示"
        ? ["event", "file-text", rs[0].date + " · 最新公示"]
        : next
          ? ["event", "calendar-clock", "预计关注 " + next]
          : ["", "clock-3", "暂无已核实招聘信息"];
  return `<div class="status ${cls}">${ic(icon, 14)}${esc(txt)}</div>`;
}
// The local map is a district overview, not a geocoded hospital map.
function hospitalMapLink(h, label, campus) {
  const keyword = campus ? h.n + " " + campus.label + " " + campus.address : h.addressSource && h.a ? h.n + " " + h.a : h.n;
  const url = "https://uri.amap.com/search?keyword=" + encodeURIComponent(keyword) + "&city=" + encodeURIComponent("上海") + "&view=map&callnative=0";
  return `<a class="link hospital-location" href="${esc(url)}" target="_blank" rel="noopener noreferrer" title="${esc(campus?.address || h.a || h.d)}" aria-label="${esc(label + "：" + keyword + "（高德地图，新窗口）")}">${ic("map-pin", 15)}${esc(label)}${ic("arrow-up-right", 13)}</a>`;
}
function hospitalLocation(h, label = "查看位置", showSources = false) {
  if (!h.campuses?.length) return hospitalMapLink(h, label);
  const campuses = [...h.campuses].sort((a, b) => Number(state.d.includes(b.district)) - Number(state.d.includes(a.district)));
  const options = campuses.map(c => `<div style="margin-top:8px;line-height:1.6">${hospitalMapLink(h, c.label, c)}<div>${esc(c.address)}${c.note ? " · " + esc(c.note) : ""}</div>${showSources ? link(c.source, "地址来源") : ""}</div>`).join("");
  return `<details class="hospital-location-group"${showSources ? " open" : ""}><summary class="link" style="cursor:pointer">${ic("map-pin", 15)}${esc(label)}（${campuses.length}个院区）${ic("chevron-down", 14)}</summary>${h.campusNote ? "<div style=\"margin-top:6px\">" + esc(h.campusNote) + "</div>" : ""}${options}</details>`;
}
function hospitalCard(h) {
  return `<article tabindex="0" class="hosp" data-do="hospital" data-id="${h.id}">${art(h)}<div><h3>${esc(h.n)}</h3>${meta(h)}${status(historyFor(h.id))}<div class="status">${hospitalLocation(h)}</div></div>${star(h.id)}</article>`;
}
const search = (id, placeholder, v = "") =>
  `<label class="search">${ic("search", 20)}<input type="search" id="${id}" aria-label="${placeholder}" placeholder="${placeholder}" value="${esc(v)}"></label>`;
const select = (id, title, opts, val) =>
  `<label class="select"><select id="${id}" aria-label="${title}" class="${val ? "chosen" : ""}"><option value="">${title}</option>${opts.map((v) => `<option ${v === val ? "selected" : ""}>${esc(v)}</option>`).join("")}</select>${ic("chevron-down", 14)}</label>`;
const filterTitle = { d: "全部区域", g: "医院等级" };
const filterName = { d: "区域", g: "等级" };
const gradeOptions = [
  "三甲",
  "三乙",
  "三级",
  "二甲",
  "二乙",
  "二级",
  "一级",
  "其他等级",
  "等级待核",
];
const filterLabel = (id) =>
  state[id].length <= 1
    ? state[id][0] || filterTitle[id]
    : filterName[id] + " · " + state[id].length + "项";
const multiSelect = (id, opts) =>
  `<details class="select multi" id="${id}"><summary class="${state[id].length ? "chosen" : ""}" title="${esc(state[id].join("、") || filterTitle[id])}" aria-label="${filterName[id]}（可多选）：${esc(state[id].join("、") || "不限")}"><span>${esc(filterLabel(id))}</span>${ic("chevron-down", 14)}</summary><div class="multi-menu"><div class="multi-head"><b>${filterName[id]}（可多选）</b>${button("multiClear", "不限", "multi-clear", id)}</div><div class="multi-options">${opts.map((v) => `<label><input type="checkbox" data-multi="${id}" value="${esc(v)}" ${state[id].includes(v) ? "checked" : ""}><span>${esc(v)}</span></label>`).join("")}</div><div class="multi-footer">${button("multiDone", "完成", "multi-done", id)}</div></div></details>`;
function syncMulti(id) {
  const el = $(id);
  const summary = el.querySelector("summary");
  summary.querySelector("span").textContent = filterLabel(id);
  summary.title = state[id].join("、") || filterTitle[id];
  summary.setAttribute(
    "aria-label",
    filterName[id] + "（可多选）：" + (state[id].join("、") || "不限"),
  );
  summary.classList.toggle("chosen", state[id].length > 0);
  for (const input of el.querySelectorAll("input[data-multi]"))
    input.checked = state[id].includes(input.value);
}
function toggleMulti(id, value, checked = !state[id].includes(value)) {
  state[id] = checked
    ? [...new Set([...state[id], value])]
    : state[id].filter((x) => x !== value);
  syncMulti(id);
  renderList();
}
const gradeMatches = (grade, selected) =>
  selected === "等级待核"
    ? !grade
    : selected === "其他等级"
      ? !!grade && !["三甲", "三乙", "二甲", "二乙"].includes(grade)
      : selected.endsWith("级")
        ? grade.startsWith(selected[0])
        : grade === selected;
function filters() {
  $("filters").innerHTML =
    search("q", "搜索医院、岗位或地址", state.q) +
    `<div class="filters">${multiSelect("d", allRegions)}${multiSelect("g", gradeOptions)}${select("t", "机构类型", ["公立", "民营", "社区医院", "妇幼机构", "综合医院", "专科医院", "其他机构"], state.t)}</div>`;
  $("updated").innerHTML =
    ic("database", 14) +
    displayTime(daily.time) +
    " 采集 · 数据说明 " +
    ic("info", 14);
  $("zoom").innerHTML =
    button("in", ic("plus", 20), "", "", "放大") +
    button("out", ic("minus", 20), "", "", "缩小") +
    button("home", ic("locate-fixed", 19), "", "", "回到全市");
}
function match(h) {
  const type = {
    社区医院: "社区",
    妇幼机构: "妇幼",
    综合医院: "综合",
    专科医院: "专科",
    其他机构: "其他",
  }[state.t];
  if (state.t && (type ? h.t !== type : h.o !== state.t)) return false;
  if (state.g.length && !state.g.some((g) => gradeMatches(h.g, g)))
    return false;
  if (state.mode === "saved" && !saved(h.id)) return false;
  if (
    state.mode === "recent" &&
    !historyFor(h.id).some((r) => isActive(r) || isLead(r))
  )
    return false;
  if (state.mode === "has" && !historyFor(h.id).length) return false;
  const q = state.q.trim().toLowerCase();
  return (
    !q ||
    [h.n, h.alias, h.a, ...(h.campuses || []).flatMap(c => [c.label, c.address]), ...regionsOf(h)].join(" ").toLowerCase().includes(q) ||
    historyFor(h.id).some((r) => (r.title + r.desc).toLowerCase().includes(q))
  );
}
let visible = [];
function renderList() {
  const base = hospitals.filter(match);
  visible = base.filter(
    (h) => !state.d.length || regionsOf(h).some((d) => state.d.includes(d)),
  );
  state.limit = 35;
  $("mapbar").innerHTML =
    `<div class="seg">${[
      ["all", "全部医院"],
      ["recent", "近期招聘"],
      ["has", "有记录"],
      ["saved", "已关注"],
    ]
      .map(([m, label]) =>
        button("mode", label, m === state.mode ? "on" : "", m),
      )
      .join("")}</div>` +
    button(
      "soon",
      ic("bell", 17) +
        "近期提醒" +
        (soon().length ? "<b>" + soon().length + "</b>" : ""),
    );
  $("summary").innerHTML =
    `<strong>${state.d.length > 1 ? state.d.length + " 个区域" : state.d[0] || "医院列表"}</strong><b>${visible.length}</b>` +
    button("clear", ic("rotate-ccw", 14) + "重置筛选");
  $("list").innerHTML =
    visible.slice(0, state.limit).map(hospitalCard).join("") ||
    empty("没有符合条件的医院<br>" + button("clear", "清除筛选", "link"));
  $("list").scrollTop = 0;
  const counts = Object.fromEntries(
    allRegions.map((d) => [
      d,
      base.filter((h) => regionsOf(h).includes(d)).length,
    ]),
  );
  $("markers").innerHTML = allRegions
    .map((d) =>
      button(
        "district",
        `<b>${counts[d]}</b><span>${d}</span>`,
        "pin" + (state.d.includes(d) ? " on" : "") + (counts[d] ? "" : " dim"),
        d,
        `${d} · ${counts[d]} 条`,
      ),
    )
    .join("");
  for (const pin of $("markers").children)
    pin.setAttribute("aria-pressed", String(state.d.includes(pin.dataset.id)));
  document
    .querySelectorAll("#regions path")
    .forEach((p) => p.classList.toggle("on", state.d.includes(p.dataset.id)));
  $("mobileSwitch").innerHTML = $("mapPage").classList.contains("showMap")
    ? ic("list") + "查看列表 · " + visible.length
    : ic("map") + "查看地图";
  paint();
}
$("list").onscroll = () => {
  const el = $("list");
  if (
    state.limit < visible.length &&
    el.scrollTop + el.offsetHeight >= el.scrollHeight - 200
  ) {
    el.insertAdjacentHTML(
      "beforeend",
      visible
        .slice(state.limit, state.limit + 35)
        .map(hospitalCard)
        .join(""),
    );
    state.limit += 35;
  }
};
// Positions in the projected Shanghai map. Labels are displaced in dense central districts.
const offsets = {
  黄浦区: [1102, 755],
  徐汇区: [1014, 813],
  长宁区: [921, 755],
  静安区: [1020, 670],
  普陀区: [934, 656],
  虹口区: [1095, 648],
  杨浦区: [1178, 636],
  闵行区: [992, 916],
  宝山区: [981, 523],
  崇明区: [1160, 369],
  金山区: [880, 1115],
};
const landmarks = [
  ["长 江", 1370, 507, "water"],
  ["东 海", 1564, 886, "water"],
  ["杭州湾", 1074, 1214, "water"],
  ["太仓市", 701, 456],
  ["昆山市", 511, 616],
  ["苏州市", 250, 724],
  ["嘉善县", 538, 1094],
  ["平湖市", 691, 1223],
  ["启东市", 1398, 207],
  ["浏河镇", 853, 466],
  ["花桥镇", 719, 665],
  ["周庄镇", 528, 896],
  ["虹桥", 884, 810],
  ["川沙", 1280, 784],
  ["浦东国际机场", 1392, 858],
  ["临港新片区", 1390, 1067],
  ["朱家角", 633, 854],
  ["南翔镇", 897, 632],
  ["佘山", 788, 849],
  ["南桥镇", 1077, 1002],
  ["松江新城", 819, 896],
  ["长兴岛", 1270, 555],
  ["横沙岛", 1358, 579],
  ["金山卫", 882, 1176],
  ["崇明岛", 1045, 316],
  ["G40", 1292, 464, "route"],
  ["G15", 866, 732, "route"],
  ["G60", 746, 981, "route"],
  ["G1503", 1194, 1052, "route"],
  ["S32", 1106, 962, "route"],
  ["G50", 796, 804, "route"],
];
$("regions").innerHTML = allRegions
  .map(
    (d) => `<path data-do="district" data-id="${d}" d="${districts[d].path}"/>`,
  )
  .join("");
$("labels").innerHTML = landmarks
  .map(([t, x, y, c]) => `<span class="${c || ""}">${t}</span>`)
  .join("");
let scale = 1,
  px = 0,
  py = 0,
  min = 0.5,
  drag,
  blockClick = false;
const mobile = () => innerWidth <= 760;
function home() {
  const el = $("canvas"),
    w = el.clientWidth,
    h = el.clientHeight;
  if (!w) return;
  const left = mobile() ? 0 : $("panel").getBoundingClientRect().right;
  scale = Math.max(
    0.49,
    Math.min((w - left - 48) / 790, (h - 131) / 782, 1.55),
  );
  min = Math.max(w / 2400, h / 1800, scale * 0.74);
  scale = Math.max(min, scale);
  px = (w + left) / 2 - 1030 * scale;
  py = h / 2 + 22 - 740 * scale;
  paint();
}
function paint() {
  const w = $("canvas").clientWidth,
    h = $("canvas").clientHeight;
  if (!w) return;
  px = Math.min(0, Math.max(w - scale * 2400, px));
  py = Math.min(0, Math.max(h - scale * 1800, py));
  $("base").style.transform = `translate(${px}px,${py}px) scale(${scale})`;
  const at = (el, x, y) => {
    el.style.left = x + "px";
    el.style.top = y + "px";
  };
  const points = [];
  for (const el of $("markers").children) {
    const d = el.dataset.id,
      [x, y] = districts[d].pos,
      [xx, yy] = offsets[d] || [x, y],
      k = Math.max(0, Math.min(1, (1.9 - scale) / 0.95));
    points.push({
      el,
      x: px + (x + (xx - x) * k) * scale,
      y: py + (y + (yy - y) * k) * scale,
    });
  }
  const small = mobile() || innerWidth <= 930,
    rx = small ? 47 : 58,
    ry = small ? 59 : 72;
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < points.length; j++)
      for (const b of points.slice(j + 1)) {
        const a = points[j],
          dx = b.x - a.x,
          dy = b.y - a.y;
        if (Math.abs(dx) < rx && Math.abs(dy) < ry) {
          const axis = Math.abs(dx) / rx > Math.abs(dy) / ry ? "x" : "y",
            v = axis === "x" ? dx : dy;
          const shift =
            (((axis === "x" ? rx : ry) - Math.abs(v) + 1) * (v >= 0 ? 1 : -1)) /
            2;
          a[axis] -= shift;
          b[axis] += shift;
        }
      }
  for (const p of points) at(p.el, p.x, p.y);
  Array.from($("labels").children).forEach((el, i) => {
    const [, x, y, c] = landmarks[i],
      sx = px + x * scale,
      sy = py + y * scale;
    el.hidden =
      points.some((p) => Math.abs(p.x - sx) < 62 && Math.abs(p.y - sy) < 45) ||
      (!c && scale < 0.7);
    at(el, sx, sy);
  });
}
function zoom(k, x, y) {
  const r = $("canvas").getBoundingClientRect();
  x ??=
    (r.width + (mobile() ? 0 : $("panel").getBoundingClientRect().right)) / 2;
  y ??= r.height / 2;
  const next = Math.min(3.8, Math.max(min, scale * k));
  px = x - ((x - px) * next) / scale;
  py = y - ((y - py) * next) / scale;
  scale = next;
  paint();
}
$("canvas").onwheel = (e) => {
  e.preventDefault();
  zoom(
    e.deltaY > 0 ? 0.85 : 1.18,
    e.clientX,
    e.clientY - $("canvas").getBoundingClientRect().top,
  );
};
$("canvas").onpointerdown = (e) => {
  drag = { x: e.clientX, y: e.clientY, px, py };
  blockClick = false;
};
window.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 5 || blockClick) {
    blockClick = true;
    px = drag.px + dx;
    py = drag.py + dy;
    paint();
  }
});
for (const e of ["pointerup", "pointercancel"])
  window.addEventListener(e, () => {
    drag = null;
    setTimeout(() => (blockClick = false), 100);
  });
window.addEventListener("resize", home);
function modal(title, content, view) {
  state.view = view;
  const box = $("drawer");
  document.body.append($("toast"));
  box.innerHTML = `<div class="drawerHead row"><h2>${title}</h2>${button("close", ic("x", 20), "", "", "关闭")}</div><div class="body">${content}</div>`;
  if (!box.open) box.showModal();
  box.scrollTop = 0;
}
$("drawer").onclose = () => {
  state.view = "";
  document.body.append($("toast"));
};
$("drawer").onclick = (e) => {
  if (
    e.target === $("drawer") &&
    e.clientX < $("drawer").getBoundingClientRect().left
  )
    $("drawer").close();
};
const taskBtn = (id, label = "加待办") =>
  button("taskFor", ic("plus", 15) + label, "btn", id);
const recruitmentLink = (h, q) =>
  "https://www.bing.com/search?q=" + encodeURIComponent(h.n + " " + q);
function noticeSource(url) {
  let host;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return "查看公告来源";
  }
  const from = (domain) => host === domain || host.endsWith("." + domain);
  if (from("med66.com")) return "医学教育网转载";
  if (from("gaoxiaojob.com")) return "高校人才网转载";
  if (from("fenbi.com")) return "粉笔转载";
  if (from("bendibao.com")) return "本地宝转载";
  if (from("kq36.com") || from("kq36.cn")) return "康强医疗人才网转载";
  if (from("shqp.gov.cn") || from("ggzp.pudong.gov.cn"))
    return "查看政府公告";
  if (from("shpdh.org") || from("shchildren.com.cn"))
    return "查看医院公告";
  return "查看公告来源";
}
function noticeCard(r) {
  const dateLabel = r.start && r.start === r.date ? "报名起始" : "记录日期";
  return `<article class="card"><div class="row"><div class="tags">${tag(r.area)}${tag(r.kind === "公示" ? "公示" : isActive(r) ? "报名中" : isLead(r) ? "待核实" : "历史" + r.kind, r.kind === "公示" ? "purple" : isActive(r) ? "green" : "blue")}</div><small>${r.date} ${dateLabel}</small></div>
 <h3>${esc(r.title)}</h3>
 ${r.kind !== "公示" ? "<small>报名时间　" + (r.start || "起始待核") + " 至 " + (r.end || (r.kind === "待核实" && !r.source ? "额满即止" : r.desc.includes("至招满") ? "招满为止" : "截止待核")) + "</small>" : ""}
 ${r.desc ? "<p>" + esc(r.desc) + "</p>" : ""}
 <footer>${link(r.url, noticeSource(r.url))}${taskBtn(r.id, "跟进")}</footer></article>`;
}
function detail(id) {
  const h = byId(id),
    rs = historyFor(id),
    areas = regionsOf(h);
  const localResults = records()
    .filter((r) => !r.hospital && r.kind === "公示" && areas.includes(r.area))
    .slice(0, 3);
  const exams = records()
    .filter(
      (r) =>
        !r.hospital &&
        r.kind === "招考" &&
        (areas.includes(r.area) || r.area === "全市"),
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  const current = rs.filter((r) => isActive(r) || isLead(r)),
    past = rs.filter((r) => !current.includes(r));
  const next = forecast(rs);
  const sample = rs.filter((r) => r.kind === "招聘" && !isActive(r));
  const info = next
    ? "预计关注 " +
      next +
      "。参考 " +
      sample.length +
      " 条历史招聘的报名或发布月份，可能包含其他科室或院区。仅作提醒，未确认新批次。"
    : "历史样本不足，暂无法可靠预计。建议每周复查一次官网。";
  modal(
    "机构详情",
    `
 <div class="flex">${art(h)}<div style="flex:1"><h2>${esc(h.n)}</h2>${meta(h)}</div>${star(id)}</div>
 <div class="sub">${h.campuses?.length ? hospitalLocation(h, "查看各院区位置", true) : `${ic("map-pin", 15)} ${esc(h.a || h.d)} ${hospitalLocation(h, "高德地图")} ${h.also ? "<p>另有院区　" + h.also.join("、") + "</p>" : ""}`}</div>
 <div class="actions">${button("taskFor", ic("calendar-plus") + "添加待办", "primary", id)}${(h.website ? link(h.website, "医院官网") : "") + (h.portal ? link(h.portal, "官方招聘入口") : link(recruitmentLink(h, "招聘公告 官网"), "检索官网招聘"))}${link(recruitmentLink(h, "拟录用人员公示"), "检索录用公示")}</div>
 <h3>当前招聘</h3>
 ${current.length ? current.map(noticeCard).join("") : `<div class="hint"><b>暂未收录可确认的在招公告</b>${info}</div>`}
 <div class="row section"><h3>近三年招聘与录用</h3><small>${past.length} 条</small></div>
 ${past.map(noticeCard).join("") || "<p>暂未收录该机构的历史公告。</p>"}
 ${!past.some((r) => r.kind === "公示") ? "<small>尚未核实本机构录用结果。</small>" : ""}
 ${localResults.length ? '<h3 class="section">所在区公示</h3><small>以下为区级公示，尚未核对是否包含本机构。</small>' + localResults.map((r) => link(r.url, r.date + " · " + r.title)).join("") : ""}
 <h3 class="section">相关招考</h3><small>按所在区和全市公告关联，适用单位及岗位以各批次简章为准。</small>${exams.map(noticeCard).join("") || "<p>暂无相关记录。</p>"}
 <div class="section"><p>${h.check ? "存在旧名、等级或性质待核的情况。" : ""}等级和地址来自公开目录，请以医院及主管部门最新信息为准。</p>
 ${link(h.url, "机构来源")}　${h.url2 ? link(h.url2, "补充来源") : ""}${h.addressSource ? "　" + link(h.addressSource, "地址来源") : ""}</div>`,
    "h:" + id,
  );
}
function jobCard(j) {
  const active = available(j),
    urgent = soon().includes(j),
    info = daily.states[j.id],
    checked = info?.checked || (j.source ? j.discoveredOn : snapshot),
    status =
      j.end && j.end < today()
        ? "已过截止日"
        : !active
          ? "官网未列出"
          : !verified(j)
            ? "申请状态待核实"
            : urgent
              ? "即将截止"
              : "核对时可申请";
  return `<article class="card"><div class="row"><div class="tags">${tag(j.tag, "blue")}${tag(status, !active ? "" : urgent || !verified(j) ? "orange" : "green")}</div>${star(j.id)}</div><h3>${esc(j.title)}</h3><strong>${esc(j.n)} · 上海</strong>
 ${j.title !== j.original ? "<small>" + esc(j.original) + "</small>" : ""}
 <div class="hint">${esc(j.req)}</div><p>${esc(j.desc)}</p>
 <small>${j.date} ${j.discovered ? "首次发现" : "发布"}　${j.end ? j.end + " 截止" : "截止时间待核实"}　${esc(checked)} 核对</small>
 <footer>${link(j.url, "职位原文")}${taskBtn(j.id)}</footer></article>`;
}
function jobsPage() {
  const companySources = sourceList().filter(
    (s) => s.type === "企业" && !state.muted.includes(s.url),
  );
  const q = state.match.toLowerCase();
  const rows = jobs.filter(
    (j) =>
      !hiddenUrl(j.url) &&
      (!state.filter || j.tag === state.filter) &&
      [j.n, j.tag, j.title, j.original, j.desc]
        .join("")
        .toLowerCase()
        .includes(q),
  );
  return `<div class="cards">${rows.map(jobCard).join("") || empty("没有符合条件的职位，试试其他关键词。")}</div>
 <h2 style="margin:28px 0 8px">企业招聘入口</h2><p class="intro">包含女性健康、生殖医学、医学事务和临床支持方向。入口不代表当前有符合条件的空缺。</p>
 <div class="cards">${companySources
   .filter((s) => (s.name + s.note).toLowerCase().includes(q))
   .map(
     (s) =>
       `<div class="card"><div class="row"><h3>${esc(s.name)}</h3>${link(s.url, "招聘入口")}</div><p>${esc(s.note)}</p></div>`,
   )
   .join("")}</div>`;
}
function sourceCards() {
  const list = sourceList();
  return list
    .map((s, i) => {
      if (
        (state.filter && state.filter !== s.type) ||
        !(s.name + s.note + s.url)
          .toLowerCase()
          .includes(state.match.toLowerCase())
      )
        return "";
      const off = state.muted.includes(s.url),
        result = i < state.custom.length ? null : daily.sources[s.url];
      const status = off
        ? "已暂停"
        : !result
          ? "手动核对"
          : result.ok
            ? "采集成功"
            : "采集失败";
      const detail = !result
        ? ""
        : result.ok
          ? "本次新收录 " + result.added + " 条"
          : result.lastOK
            ? "保留旧数据 · 上次成功 " + displayTime(result.lastOK)
            : "尚未成功，请查看原站";
      return `<article class="card"><div class="row"><div class="tags">${tag(s.type, "blue")}${tag(i < state.custom.length ? "自定义" : "内置")}${tag(status, off || !result ? "" : result.ok ? "green" : "orange")}</div>${link(s.url, "访问")}</div><h3>${esc(s.name)}</h3><small>${esc(new URL(s.url).hostname)}</small><p>${esc(s.note)}</p><small>${esc(detail)}</small>
 <footer>${button("mute", off ? "恢复关注" : "暂停关注", "link", i)}<div class="actions">${i < state.custom.length ? button("editSource", ic("pencil", 16), "btn", i, "编辑来源") + button("removeSource", ic("trash-2", 16), "btn", i, "删除来源") : ""}${taskBtn("s" + i, "安排复查")}</div></footer></article>`;
    })
    .join("");
}
function secondary() {
  const page = state.page,
    savedList = hospitals.filter((h) => saved(h.id)),
    savedJobs = jobs.filter((j) => saved(j.id) && !hiddenUrl(j.url));
  const config = {
    jobs: [
      "企业、高校与航空招聘",
      "请核实岗位的学历、英语、执业范围及到岗时间。可申请仅代表核对时官网开放申请。",
      "搜索单位或岗位",
      ["医学事务", "临床支持", "高校医疗与教学", "航空健康"],
    ],
    exams: [
      "招考与公示",
      "按地区查看统一报名、考试方式和录用公示。各区、各批次的免笔试条件可能不同。",
      "搜索公告、岗位或考试方式",
      ["全市", ...allRegions],
    ],
    saved: ["我的关注", "保存在当前浏览器，点击星标可取消关注。", "", []],
    sources: [
      "信息源",
      "每天 19:00（北京时间）计划采集，发布可能延迟。暂停仅在本机隐藏同域名岗位及公告。新增网址可导出给小河接入，接入前需手动核对。",
      "搜索来源或网址",
      ["政府", "医院", "名录", "企业", "高校", "航空", "平台", "自定义"],
    ],
  }[page];
  const [title, intro, placeholder, opts] = config;
  $("content").innerHTML =
    `<div class="row"><h1>${title}</h1>${page === "sources" ? button("addSource", ic("plus", 17) + "添加来源", "primary") : button("about", ic("info", 15) + "数据说明", "link")}</div>
 <p class="intro">${intro}</p>${page === "sources" ? scanStatus() : ""}${placeholder ? `<div class="tools">${search("match", placeholder, state.match)}${select("filter", page === "exams" ? "所有区域" : "全部分类", opts, state.filter)}${page === "sources" ? button("exportSources", ic("download", 16) + "导出配置", "btn") : ""}</div>` : ""}
 ${page === "exams" ? '<div class="tools">' + select("kind", "招考与公示", ["招考", "公示", "招聘"], state.kind) + select("year", "全部年份", [...new Set(notices.map((n) => n.date.slice(0, 4)))].sort().reverse(), state.year) + "</div>" : ""}
 <div id="results"></div>`;
  if (page === "saved")
    $("results").innerHTML =
      `<div class="cards">${savedList.map((h) => '<div class="paper">' + hospitalCard(h) + "</div>").join("") + savedJobs.map(jobCard).join("") || empty('还没有关注的机构或岗位<br><a href="#map">去地图查看医院</a>')}</div>`;
  else results();
}
function results() {
  const el = $("results");
  if (state.page === "jobs") el.innerHTML = jobsPage();
  if (state.page === "exams") {
    const rows = records()
      .filter(
        (r) =>
          (!r.hospital ||
            r.source ||
            r.kind === "公示" ||
            state.kind === "招聘" ||
            state.match) &&
          (!state.filter || state.filter === r.area) &&
          (!state.kind ||
            r.kind === state.kind ||
            (state.kind === "招聘" && r.kind === "待核实")) &&
          (!state.year || r.date.startsWith(state.year)) &&
          (r.area + r.title + r.desc + (byId(r.hospital)?.n || "")).includes(
            state.match,
          ),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
    el.innerHTML =
      '<div class="cards">' +
      (rows
        .map((r) =>
          noticeCard(
            r.hospital && !r.title.includes(byId(r.hospital).n)
              ? { ...r, title: byId(r.hospital).n + " · " + r.title }
              : r,
          ),
        )
        .join("") || empty("暂无该条件下的公告")) +
      "</div>";
  }
  if (state.page === "sources")
    el.innerHTML =
      '<div class="cards">' +
      (sourceCards() || empty("暂无匹配的信息源")) +
      "</div>";
}
function sourceForm(i = -1) {
  const s = state.custom[i] || { name: "", url: "", type: "自定义", note: "" };
  modal(
    i < 0 ? "添加信息源" : "编辑信息源",
    `<form id="sourceForm" data-id="${i}">
 <label>名称<input name="name" value="${esc(s.name)}" maxlength="70" required placeholder="例如 上海某医院人事处"></label>
 <label>网页地址<input name="url" type="url" required placeholder="https://" value="${esc(s.url)}"></label>
 <strong>分类</strong>${select("sourceType", "分类", ["自定义", "企业", "医院", "政府", "平台", "名录"], s.type)}
 <label>重点关注<textarea name="note" rows="3" maxlength="300" placeholder="例如 妇科医师、招生批次、截止日期">${esc(s.note)}</textarea></label>
 <div class="hint">仅保存为本机关注入口，不会自动抓取。可在保存后安排复查，或导出配置交给小河接入。请勿填写带登录凭证的网址。</div>
 <button class="primary">保存来源</button></form>`,
    "source",
  );
}
function taskList() {
  return (
    [...state.tasks]
      .sort(
        (a, b) =>
          Number(a.done) - Number(b.done) ||
          (a.due || "9999").localeCompare(b.due || "9999"),
      )
      .map(
        (t) => `
 <div class="task ${t.done ? "done" : ""}"><input type="checkbox" aria-label="完成待办" data-task="${t.id}" ${t.done ? "checked" : ""}><div><strong>${esc(t.title)}</strong><small>${t.due ? esc(t.due) + (t.due < today() && !t.done ? " · 已逾期" : "") : "未设置日期"}　${t.url ? link(t.url, "查看来源") : ""}</small></div>
 ${button("editTask", ic("pencil", 16), "", t.id, "编辑待办")}${button("removeTask", ic("trash-2", 16), "", t.id, "删除待办")}</div>`,
      )
      .join("") || empty("还没有待办，可从医院或岗位详情添加。")
  );
}
function tasks(t = {}) {
  modal(
    "我的待办",
    `<form id="taskForm" data-id="${esc(t.id || "")}" data-url="${esc(t.url || "")}"><label>待办事项<input name="title" required maxlength="140" placeholder="例如 核对报名材料" value="${esc(t.title || "")}"></label><label>计划日期<input name="due" type="date" value="${esc(t.due || "")}"></label><button class="primary">${t.id ? "保存修改" : "添加待办"}</button></form>
 <div><h3>待办清单</h3>${taskList()}</div><small>仅保存在当前浏览器，不会推送系统通知。</small>
 ${button("soon", ic("bell") + "查看近期提醒", "btn")}`,
    "tasks",
  );
}
function taskFor(id) {
  const job = jobs.find((j) => j.id === id),
    hospital = byId(id),
    r = notices.find((r) => r.id === id);
  if (job)
    tasks({
      title: "核对投递 · " + job.n + " " + job.title,
      due: job.end >= today() ? job.end : "",
      url: job.url,
    });
  else if (hospital)
    tasks({
      title: "复查招聘 · " + hospital.n,
      url: hospital.portal || recruitmentLink(hospital, "招聘"),
    });
  else if (r)
    tasks({
      title: "跟进 · " + (byId(r.hospital)?.n || "") + r.title,
      due: r.end >= today() ? r.end : "",
      url: r.url,
    });
  else {
    const s = sourceList()[Number(id.slice(1))];
    tasks({ title: "复查来源 · " + s.name, url: s.url });
  }
}
function reminder() {
  const relevant = records().filter((r) => isActive(r) || isLead(r));
  modal(
    "近期提醒",
    `${recentJobs().length ? "<h3>近三天发布 · 已核实申请入口</h3>" + recentJobs().map(jobCard).join("") : ""}<h3>未来 14 天截止的岗位</h3>${soon().map(jobCard).join("") || empty("暂无即将截止的已收录岗位")}
 <h3>医院报名与待核实公告</h3>${relevant.map(noticeCard).join("") || empty("暂无近期公告")}
 <h3>关注机构的近期待办建议</h3>${
   hospitals
     .filter((h) => saved(h.id))
     .map(
       (h) =>
         `<div class="row"><div>${esc(h.n)}${status(historyFor(h.id))}</div>${taskBtn(h.id)}</div>`,
     )
     .join("") || "<small>关注医院后，可在此安排复查。</small>"
 }
 ${button("tasks", "打开我的待办", "primary")}`,
    "soon",
  );
}
function about() {
  modal(
    "数据来源与说明",
    `<div class="hint"><b>机构名录 · ${snapshot}</b>共 ${hospitals.length} 条机构及院区记录，其中 ${hospitals.filter((h) => h.t === "社区").length} 条社区机构。已关联 ${new Set(notices.map((r) => r.hospital).filter(Boolean)).size} 家机构的招聘或公示。</div>
 <h3>覆盖范围</h3><p>上海 16 区。目录来自 39 就医助手、家庭医生在线和部分官方简章，包含历史名称与分院。未与医疗机构执业登记名册完整比对，不能作为全市医院总数。部分等级和性质可能过时。</p>
 <p>分区按目录地址及部分跨区院区统计。多区机构可重复计入各区，全市列表按记录去重。地图为区域示意，数字位置不代表院址。三级、二级、一级筛选包含相应甲乙等。社区和民营是独立于等级的分类。</p>
 <h3>公告与预测</h3><p>招聘与公示取近三年公开资料，按来源区分官网和转载，未收录不等于没有招聘。公示只汇总到单位。层级不同的公告请以原文为准。预测采用历年同月，只有一个样本时也仅作复查提示。</p>
 <p>招聘信息每天 19:00（北京时间）计划采集，覆盖范围和最近结果见信息源。岗位截止及可投状态以官网为准。关注、待办及来源设置保存在本机。</p>
 ${button("goSources", "管理信息源", "primary")}`,
    "about",
  );
}
function header() {
  $("nav").innerHTML = pages
    .map(
      ([id, icon, name]) =>
        `<a class="${id === state.page ? "active" : ""}" href="#${id}">${ic(icon, 18)}${name}</a>`,
    )
    .join("");
  const n = state.tasks.filter((t) => !t.done).length;
  $("tasks").innerHTML =
    ic("list-checks", 19) + "我的待办" + (n ? "<b>" + n + "</b>" : "");
}
function route() {
  if ($("drawer").open) $("drawer").close();
  state.page = pages.find((p) => "#" + p[0] === location.hash)?.[0] || "map";
  Object.assign(state, { filter: "", match: "", kind: "", year: "" });
  header();
  $("mapPage").hidden = state.page !== "map";
  $("content").hidden = state.page === "map";
  if (state.page === "map") {
    filters();
    renderList();
    home();
  } else secondary();
  window.scrollTo(0, 0);
}
function changeDistrict(id) {
  // Stay on the map so several districts can be toggled without switching views.
  toggleMulti("d", id);
}
function exportSources() {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          sources: sourceList().map((s) => ({
            ...s,
            enabled: !state.muted.includes(s.url),
          })),
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "sources.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 500);
}
const actions = {
  tasks: () => tasks(),
  soon: reminder,
  about,
  close: () => $("drawer").close(),
  goSources: () => {
    $("drawer").close();
    location.hash = "sources";
  },
  clear: () => {
    Object.assign(state, { q: "", d: [], g: [], t: "", mode: "all" });
    filters();
    renderList();
    home();
  },
  mode: (m) => {
    state.mode = m;
    renderList();
  },
  district: changeDistrict,
  multiClear: (id) => {
    state[id] = [];
    syncMulti(id);
    renderList();
  },
  multiDone: (id) => {
    $(id).open = false;
    $(id).querySelector("summary").focus();
  },
  in: () => zoom(1.3),
  out: () => zoom(1 / 1.3),
  home,
  switch: () => {
    $("mapPage").classList.toggle("showMap");
    renderList();
    home();
  },
  hospital: detail,
  taskFor,
  star: (id) => {
    state.saved = saved(id)
      ? state.saved.filter((x) => x !== id)
      : [...state.saved, id];
    save();
    for (const el of document.querySelectorAll('button[data-do="star"]'))
      if (el.dataset.id === id) el.outerHTML = star(id);
    if (state.page === "saved") secondary();
    if (state.page === "map" && state.mode === "saved") renderList();
    toast(saved(id) ? "已加入我的关注" : "已取消关注");
  },
  removeTask: (id) => {
    state.tasks = state.tasks.filter((t) => t.id !== id);
    save();
    header();
    tasks();
  },
  editTask: (id) => tasks(state.tasks.find((t) => t.id === id)),
  addSource: () => sourceForm(),
  editSource: (i) => sourceForm(+i),
  exportSources,
  removeSource: (i) => {
    const u = state.custom[i].url;
    state.custom.splice(+i, 1);
    state.muted = state.muted.filter((x) => x !== u);
    save();
    results();
  },
  mute: (i) => {
    const u = sourceList()[i].url;
    state.muted = state.muted.includes(u)
      ? state.muted.filter((x) => x !== u)
      : [...state.muted, u];
    save();
    results();
  },
};
document.addEventListener("click", (e) => {
  for (const dropdown of document.querySelectorAll(".multi[open]"))
    if (!dropdown.contains(e.target)) dropdown.open = false;
  // Let the location link open without also opening its enclosing hospital card.
  if (e.target.closest("a.hospital-location, .hospital-location-group")) return;
  const el = e.target.closest("[data-do]");
  if (!el || (blockClick && el.closest("#canvas"))) return;
  actions[el.dataset.do]?.(el.dataset.id);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    for (const dropdown of document.querySelectorAll(".multi[open]")) {
      dropdown.open = false;
      dropdown.querySelector("summary").focus();
    }
  }
  if (e.target.matches(".hosp") && ["Enter", " "].includes(e.key)) {
    e.preventDefault();
    detail(e.target.dataset.id);
  }
});
document.addEventListener("input", (e) => {
  const { id, value } = e.target;
  if (id === "q") {
    state.q = value;
    renderList();
  }
  if (id === "match") {
    state.match = value;
    results();
  }
});
document.addEventListener("change", (e) => {
  const { id, value, dataset } = e.target;
  if (dataset.multi) toggleMulti(dataset.multi, value, e.target.checked);
  if (id === "t") {
    state[id] = value;
    e.target.classList.toggle("chosen", !!value);
    renderList();
  }
  if (["kind", "year", "filter"].includes(id)) {
    state[id] = value;
    e.target.classList.toggle("chosen", !!value);
    results();
  }
  if (dataset.task) {
    const t = state.tasks.find((t) => t.id === dataset.task);
    t.done = e.target.checked;
    save();
    header();
    e.target.closest(".task").classList.toggle("done", t.done);
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.target,
    v = Object.fromEntries(new FormData(form)),
    id = form.dataset.id;
  if (form.id === "sourceForm") {
    const s = {
      name: v.name.trim(),
      url: v.url.trim(),
      note: v.note.trim(),
      type: $("sourceType").value || "自定义",
    };
    if (
      !s.name ||
      !valid(s.url) ||
      new URL(s.url).username ||
      new URL(s.url).password
    )
      return toast("请填写名称和有效的公开网页地址");
    if (sourceList().some((x, i) => x.url === s.url && i !== +id))
      return toast("该网址已存在");
    if (+id < 0) state.custom.unshift(s);
    else {
      const old = state.custom[id];
      state.muted = state.muted.map((u) => (u === old.url ? s.url : u));
      state.custom[id] = s;
    }
    save();
    $("drawer").close();
    state.match = state.filter = "";
    secondary();
    toast("来源已保存");
  }
  if (form.id === "taskForm") {
    if (!v.title.trim()) return toast("请填写待办事项");
    const t = state.tasks.find((t) => t.id === id);
    if (t) Object.assign(t, v);
    else
      state.tasks.push({
        ...v,
        url: form.dataset.url,
        id: String(Date.now()),
        done: false,
      });
    save();
    header();
    tasks();
    toast("待办已保存");
  }
});
window.addEventListener("hashchange", route);
route();
