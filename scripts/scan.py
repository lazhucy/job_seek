"""Run without flags for a preview, or --write to update the public daily feed."""

import argparse
import concurrent.futures as cf
from datetime import date, datetime, timedelta
import hashlib
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

import collect

ROOT = Path(__file__).resolve().parents[1]


def dataset(key):
    text = (ROOT / "data" / f"{key}.js").read_text(encoding="utf8")
    return json.loads(text.split("=", 1)[1].strip().rstrip(";"))


def identity(link):
    url = urlsplit(link)
    if url.hostname.endswith(".myworkdayjobs.com"):
        return url.hostname + "/" + url.path.rstrip("/").split("_")[-1]
    return url.netloc + url.path.rstrip("/") + ("?" + url.query if url.query else "")


def base_title(title):
    return re.sub(r"转载|转发|^上海市?|\W", "", title).lower()


def scan(entries, known, today):
    tasks = {}
    results = {}
    # Keep requests to the shared Workday platform sequential.
    with cf.ThreadPoolExecutor(4) as pool, cf.ThreadPoolExecutor(1) as workday_pool:
        for name, url, *_ in entries:
            kind = collect.source_kind(url)
            if not kind:
                continue
            executor = workday_pool if kind == "workday" else pool
            tasks[executor.submit(getattr(collect, kind), name, url, today, known)] = (
                name,
                url,
            )
        for future in cf.as_completed(tasks):
            name, url = tasks[future]
            try:
                rows = future.result()
                for row in rows:
                    collect.check_url(url, row["url"])
                    date.fromisoformat(row["date"])
                    if row.get("end"):
                        date.fromisoformat(row["end"])
                    if len(row["title"]) > 200 or re.search(
                        r"@|\d{12}|[<>]", row["title"]
                    ):
                        raise ValueError("异常标题")
                results[url] = rows
                print(name, len(rows), "条待比对", file=sys.stderr, flush=True)
            except Exception as e:
                response = getattr(e, "response", None)
                reason = type(e).__name__
                if response is not None:
                    reason = f"{response.request.method} HTTP {response.status_code}"
                print(name, reason, "未能完整核对", file=sys.stderr, flush=True)
                results[url] = None
    return results


def merge(now, entries, results, old, base_jobs, base_notices, units):
    today = now.date()
    day = today.isoformat()
    feed = dict(
        time=now.isoformat(timespec="minutes"),
        sources={},
        notices=[],
        jobs=[],
        states={},
    )
    previous = old.get("sources", {})
    jobs = {identity(j["url"]): j for j in base_jobs}
    notices = {identity(n["url"]) for n in base_notices}
    for j in old.get("jobs", []):
        k = identity(j["url"])
        if k not in jobs:
            jobs[k] = j
            feed["jobs"].append(j)
    for n in old.get("notices", []):
        k = identity(n["url"])
        if k not in notices and (today - date.fromisoformat(n["date"])).days <= 1096:
            notices.add(k)
            feed["notices"].append(n)
    titles = {base_title(n["title"]) for n in base_notices + feed["notices"]}
    states = feed["states"] = dict(old.get("states", {}))
    recent = (today - timedelta(days=30)).isoformat()
    for name, home, category, *_ in entries:
        if home not in results:
            continue
        rows = results[home]
        status = feed["sources"][home] = dict(
            ok=rows is not None,
            added=0,
            lastOK=previous.get(home, {}).get("lastOK", ""),
        )
        if rows is None:
            continue
        status["lastOK"] = feed["time"]
        seen = set()
        for row in rows:
            k = identity(row["url"])
            if k in seen or row["date"] > day:
                continue
            seen.add(k)
            uid = "auto" + hashlib.sha256(k.encode()).hexdigest()[:16]
            if "kind" in row:
                short = base_title(row["title"])
                if k in notices or short in titles or row["date"] < recent:
                    continue
                h = next((h for h in units if h["n"] in row["title"]), {})
                if home.startswith("https://www.shchildren.com.cn"):
                    h = next(h for h in units if h["n"] == "上海市儿童医院")
                area = h.get("d", row["area"])
                desc = "自动收录，具体单位、岗位、资格和时间请核对原文。"
                if row["kind"] == "公示":
                    desc = "区级公示，请以原文为准。"
                if category == "平台":
                    desc = "转载线索，原始发布日期及是否仍接受报名待核实。"
                notice = dict(
                    row,
                    id=uid,
                    hospital=h.get("id", ""),
                    start="",
                    end="",
                    desc=desc,
                    discoveredOn=day,
                    source=home,
                )
                notice["area"] = area
                feed["notices"].append(notice)
                titles.add(short)
                notices.add(k)
            else:
                if k in jobs:
                    job = jobs[k]
                    # No update to human-entered qualifications or closing dates.
                    states[job["id"]] = dict(
                        checked=day, open=True if row["verified"] else None
                    )
                    if job.get("source") and not row.get("discovered"):
                        job.update(
                            {a: row[a] for a in ["end", "req", "desc", "verified"]}
                        )
                    continue
                if row["date"] < recent or (row["end"] and row["end"] < day):
                    continue
                if not row["verified"] and category == "企业":
                    continue
                if any(
                    j["n"] == name
                    and base_title(j["original"]) == base_title(row["title"])
                    and j["date"] == row["date"]
                    for j in jobs.values()
                ):
                    continue
                job = dict(
                    row,
                    id=uid,
                    n=name,
                    original=row["title"],
                    source=home,
                    discoveredOn=day,
                )
                feed["jobs"].append(job)
                jobs[k] = job
                states[uid] = dict(checked=day, open=True if row["verified"] else None)
            status["added"] += 1
        # Only a complete Workday list can count as evidence for a missing job.
        if collect.source_kind(home) == "workday":
            for k, job in jobs.items():
                if (
                    k in seen
                    or urlsplit(job["url"]).hostname != urlsplit(home).hostname
                ):
                    continue
                prev = states.get(job["id"], {})
                if prev.get("missingSince") and prev["missingSince"] < day:
                    states[job["id"]] = dict(prev, open=False)
                else:
                    states[job["id"]] = dict(prev, missingSince=day)
    for key in ["notices", "jobs"]:
        feed[key].sort(key=lambda r: r["date"], reverse=True)
    return feed


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group()
    group.add_argument(
        "--config", type=Path, help="Preview a local exported sources.json"
    )
    group.add_argument("--write", action="store_true")
    args = parser.parse_args()
    path = ROOT / "data/daily.js"
    old = dataset("daily") if path.exists() else {}
    entries = dataset("sources")
    enabled = {s[1] for s in entries}
    if args.config:
        enabled = {
            s["url"]
            for s in json.loads(args.config.read_text(encoding="utf8"))["sources"]
            if s["enabled"]
        }
        entries = [s for s in entries if s[1] in enabled]
    now = datetime.now(ZoneInfo("Asia/Shanghai"))
    jobs, notices = dataset("jobs"), dataset("notices")
    known = {
        r["url"] for r in jobs + notices + old.get("jobs", []) + old.get("notices", [])
    }
    results = scan(entries, known, now.date())
    feed = merge(now, entries, results, old, jobs, notices, dataset("hospitals"))
    errors = [u for u, rows in results.items() if rows is None]
    review = [r for r in feed["jobs"] + feed["notices"] if r["url"] not in known]
    summary = dict(
        checked=sorted(set(results) - set(errors)),
        manual=sorted(enabled - set(results)),
        errors=errors,
        review=review,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    if (results and len(errors) == len(results)) or (not results and args.write):
        sys.exit("All sources failed. Previous feed retained.")
    if args.write:
        data = json.dumps(feed, ensure_ascii=False, indent=2, sort_keys=True).replace(
            "<", r"\u003c"
        )
        path.write_text("const daily = " + data + "\n", encoding="utf8")
    elif errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
