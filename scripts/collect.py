"""Read configured public lists. A parser failure must not look like zero vacancies."""

from datetime import date, timedelta
import os
import re
import shutil
import time
from urllib.parse import urljoin, urlsplit

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BOARDS = {
    "www.shqp.gov.cn": "a[href*='/wsjkw/zpzl/20']",
    "www.shchildren.com.cn": "a[href*='/contents/435/']",
    "www.med66.com": "li a.atxt[href*='/shanghai/']",
    "join.sjtu.edu.cn": "a[href*='QsPreview.aspx']",
    "join.shsmu.edu.cn": "a[href*='/JobList/JobDetail/']",
    "rsc.shzq.edu.cn": "a[href*='/c547a']",
}
DYNAMIC = {"job.ceair.com", "tigermed.zhiye.com", "fosunpharma.zhiye.com"}
ROLE = re.compile(
    r"妇产|妇科|生殖|妇幼|女性健康|校医|航医|航空健康|医务室|保健医生|医学.{0,6}教师|"
    r"医[学药]专员|医学事务|医学联络|临床(医学|技术)?支持|临床协调|临床研究护士|"
    r"medical (affairs|science liaison|specialist|advisor)|clinical (trial coord|research physician|support)|"
    r"trainee cra|cra trainee|\b(CRP|MSL|CRC)\b|fertility|reproductive|women.s health",
    re.I,
)
SKIP = re.compile(
    r"科研助理|研究助理|实验室技术员|博士后|公告汇总|招聘汇总|课题组招聘|"
    r"\b(director|manager|senior|vice president|head of|principal|research assistant|laboratory technician)\b|总监|销售代表",
    re.I,
)
CONDITIONAL = "硕士有条件可报、需核实科室是否适用"
DATE = re.compile(r"(20\d\d)[./年-](\d{1,2})[./月-](\d{1,2})")


def dates(text):
    return [date(int(y), int(m), int(d)).isoformat() for y, m, d in DATE.findall(text)]


def clean(text):
    return " ".join(text.split())


def suitable(title, body):
    if SKIP.search(title) or not ROLE.search(title):
        return False
    if re.search(
        r"必须.{0,6}英语流利|英语听说读写流利|fluen\w* (?:in )?english (?:is )?(?:required|mandatory)",
        body,
        re.I,
    ):
        return False
    if re.search(
        r"至少[三四五六七八九3-9]年.{0,8}(?:行业|药企)|(?:minimum (?:of )?|at least )[3-9] years?.{0,30}(?:industry|pharma)",
        body,
        re.I,
    ) and not re.search("放宽|可替代|equivalent", body, re.I):
        return False
    if re.search(
        r"(要求博士|限博士|博士学位.{0,4}必需|博士研究生及以上|Ph\.?D\.? (?:is )?required)",
        body,
        re.I,
    ) and not re.search(r"放宽|硕士|master", body, re.I):
        return False
    return True


def excerpts(text):
    # Do not publish free-form page contents, contact details or application records.
    parts = re.split(r"[。；•\n]|(?<=\.)\s+(?=[A-Z])", text)
    parts = [
        clean(p)
        for p in parts
        if len(p) < 230 and not re.search(r"@|https?:|电话|联系|[0-9]{7}", p)
    ]

    def first(pattern):
        return next((p for p in parts if re.search(pattern, p, re.I)), "")

    req = first(r"硕士|本科|博士|学历|学位|bachelor|master.s|university degree|ph\.?d")
    relax = first("放宽|紧缺专业|紧缺科室")
    notes = [
        relax,
        first("住院医师规范化|规培|毕业生|毕业年份|应届"),
        first("CET|英语|English|工作经验|行业经验"),
    ]
    if "博士" in text and (relax or re.search("原则.{0,5}博士.{0,40}硕士", text)):
        notes.insert(0, CONDITIONAL)
    return req or "学历要求待核实", "。".join(
        dict.fromkeys(n for n in notes if n and n != req)
    )


def get_session():
    session = requests.Session()
    retry = Retry(
        total=2,
        backoff_factor=3,
        status_forcelist=(429, 500, 502, 503, 504),
        raise_on_status=False,
        allowed_methods={"GET", "POST"},
    )
    session.mount("https://", HTTPAdapter(max_retries=retry))
    session.headers["Accept-Language"] = "zh-CN,zh;q=0.9,en;q=0.8"
    return session


def check_url(home, link):
    url = urljoin(home, link)
    if urlsplit(url).scheme != "https" or urlsplit(url).netloc != urlsplit(home).netloc:
        raise ValueError("站外链接")
    return url.split("#")[0]


def load(session, url, body=None):
    response = (
        session.get(url, timeout=18)
        if body is None
        else session.post(url, json=body, timeout=18)
    )
    response.raise_for_status()
    return response


def html(response):
    return BeautifulSoup(response.content, "html.parser", from_encoding="utf-8")


def board(name, home, today, known):
    host = urlsplit(home).hostname
    with get_session() as session:
        links = html(load(session, home)).select(BOARDS[host])
        if not links:
            raise ValueError("栏目结构异常")
        rows = {}
        for a in links:
            url = check_url(home, a["href"])
            title = clean(a.get("title") or a.get_text(" ", strip=True))
            if (
                not title
                or len(title) > 140
                or SKIP.search(title)
                or url in rows
                or url in known
            ):
                continue
            parent = a.find_parent(["li", "tr"]) or a.parent
            listed = dates(parent.get_text(" ", strip=True))
            if host == "www.shqp.gov.cn":
                # Qingpu uses a separate <small> day before the year and month.
                time = parent.select_one(".time")
                if not time or not time.small:
                    continue
                listed = dates(
                    time.get_text(strip=True)[2:]
                    + "."
                    + time.small.get_text(strip=True)
                )
            if (
                not listed
                or not today - timedelta(days=30)
                <= date.fromisoformat(listed[0])
                <= today
            ):
                continue
            posted = listed[0]
            end = listed[1] if len(listed) > 1 and host.startswith("join.") else ""
            if end and end < today.isoformat():
                continue
            if host.startswith("join.") or host == "rsc.shzq.edu.cn":
                if not ROLE.search(title) and not re.search(
                    "人才招聘公告|医学院.{0,10}教师", title
                ):
                    continue
                text = html(load(session, url)).get_text(" ", strip=True)
                if (
                    not suitable(title + " " + text[:2000], text)
                    or "招聘已结束" in text
                ):
                    continue
                req, note = excerpts(text)
                rows[url] = dict(
                    title=title,
                    date=posted,
                    end=end,
                    url=url,
                    req=req,
                    desc=note,
                    tag="高校医疗与教学",
                    verified=False,
                )
                continue
            if not re.search("招聘|招考|新进人员|拟录用|招录|招考|拟聘", title):
                continue
            if re.search("公示|成绩", title):
                # No candidate names or score tables are copied.
                if host != "www.shqp.gov.cn":
                    continue
                kind = "公示"
            elif host == "www.shqp.gov.cn":
                kind = "招考"
            else:
                kind = "待核实"
            rows[url] = dict(
                title=title,
                date=posted,
                url=url,
                kind=kind,
                area="青浦区" if host == "www.shqp.gov.cn" else "全市",
            )
        return list(rows.values())


def workday(name, home, today, known):
    host = urlsplit(home).hostname
    api = (
        home.split(".com/")[0]
        + ".com/wday/cxs/"
        + host.split(".")[0]
        + "/"
        + urlsplit(home).path.strip("/")
    )
    results = []
    with get_session() as session:
        for offset in range(0, 300, 20):
            time.sleep(1)
            data = load(
                session,
                api + "/jobs",
                dict(appliedFacets={}, limit=20, offset=offset, searchText="Shanghai"),
            ).json()
            jobs = data["jobPostings"]
            if not jobs and not offset and data.get("total") != 0:
                raise ValueError("职位列表异常")
            for item in jobs:
                title = clean(item["title"])
                path = item["externalPath"]
                if not path.startswith("/job/"):
                    continue
                if home + path not in known and not suitable(title, ""):
                    continue
                time.sleep(1)
                response = load(session, api + path).json()
                job = response["jobPostingInfo"]
                url = check_url(home, job["externalUrl"])
                location = " ".join(
                    [
                        title,
                        job.get("location", ""),
                        *(job.get("additionalLocations") or []),
                    ]
                )
                if not re.search("Shanghai|上海", location, re.I):
                    continue
                text = BeautifulSoup(
                    job.get("jobDescription", ""), "html.parser"
                ).get_text("\n", strip=True)
                if not suitable(title, text) and url not in known:
                    continue
                req, note = excerpts(text)
                end = job.get("endDate") or ""
                # The displayed closing date takes priority over a Workday API boundary.
                closing = re.search(
                    r"Closing Date\s*(\d{1,2})-(\d{1,2})月-(20\d\d)", text, re.I
                )
                if closing:
                    day, month, year = map(int, closing.groups())
                    end = date(year, month, day).isoformat()
                results.append(
                    dict(
                        title=title,
                        url=url,
                        req=req,
                        desc=note,
                        date=job["startDate"],
                        end=end,
                        verified=job.get("canApply") is True,
                        tag=(
                            "临床支持"
                            if re.search(r"clinical|cra|crc|临床", title, re.I)
                            else "医学事务"
                        ),
                    )
                )
            if not offset:
                total = data.get("total")
                if not isinstance(total, int):
                    raise ValueError("缺失职位数")
            if offset + len(jobs) >= total:
                break
            if len(jobs) != 20:
                raise ValueError("列表缺页")
        else:
            raise ValueError("列表未完整读取")
    return results


def source_kind(url):
    host = urlsplit(url).hostname
    if host in BOARDS:
        return "board"
    if host.endswith(".myworkdayjobs.com"):
        return "workday"
    if host in DYNAMIC:
        return "browser"
    return ""


def air(page, home, today):
    page.locator("a[name=jobclass]").filter(has_text="医学类").first.click()
    page.locator("a[name=jobclass].on").filter(has_text="医学类").first.wait_for()
    page.wait_for_function("""() => {
      const rows = [...document.querySelectorAll('.jobList ul.list')];
      return document.querySelector('.jobList')?.innerText.includes('暂无数据')
        || (rows.length && rows.every(r=>r.querySelector('.list2')?.textContent.trim()==='医学类'));
    }""")
    results = []
    for row in page.locator(".jobList ul.list").all():
        if "上海" not in row.locator(".list4").inner_text():
            continue
        anchor = row.locator(".list1 a")
        title = clean(anchor.inner_text())
        if not re.search("航医|健康|医生|医师|医疗|医务|保健", title):
            continue
        url = check_url(home, anchor.get_attribute("href"))
        results.append(
            dict(
                title=title,
                url=url,
                req="学历要求待核实",
                desc="医学类上海岗位，需核对航医资质和招录对象。",
                date=today.isoformat(),
                discovered=True,
                end="",
                verified=False,
                tag="航空健康",
            )
        )
    return results


def zhiye(page, home, today):
    page.get_by_text("上海市", exact=True).first.click()
    page.wait_for_timeout(2800)
    items = page.locator('#JOB_LIST_CENTER_CONTENT [class*="STListItem-editor"]')
    items.first.wait_for()
    results = []
    for item in items.all():
        header = item.locator('[class*="STListItemContent-editor"]').first.inner_text()
        title = item.locator('[class*="STJobTitle-editor"]').first
        label = clean(title.inner_text())
        if "上海" not in header or not suitable(label, ""):
            continue
        listed = dates(header)
        if not listed:
            continue
        with page.expect_popup() as popup:
            title.click()
        detail = popup.value
        try:
            detail.get_by_text("任职资格", exact=True).first.wait_for()
            text = detail.locator("body").inner_text()
            url = check_url(home, detail.url)
            if "jobAdId=" not in url or not suitable(label, text):
                continue
            req, note = excerpts(text)
            results.append(
                dict(
                    title=label,
                    date=listed[0],
                    end="",
                    url=url,
                    req=req,
                    desc=note,
                    verified="立即投递" in text and "已结束" not in text,
                    tag="临床支持" if "临床" in label else "医学事务",
                )
            )
        finally:
            detail.close()
    return results


def browser(name, home, today, known):
    from playwright.sync_api import Error

    try:
        return browse(home, today)
    except Error:
        return browse(home, today)


def browse(home, today):
    from playwright.sync_api import sync_playwright

    with sync_playwright() as p:
        binary = shutil.which("google-chrome") or shutil.which("chromium")
        proxy = os.getenv("HTTPS_PROXY")
        with p.chromium.launch(
            executable_path=binary, proxy={"server": proxy} if proxy else None
        ) as b:
            page = b.new_page(locale="zh-CN", timezone_id="Asia/Shanghai")
            page.set_default_timeout(35000)
            page.route(
                "**/*",
                lambda route: (
                    route.abort()
                    if route.request.resource_type == "media"
                    else route.continue_()
                ),
            )
            page.goto(home, wait_until="domcontentloaded", timeout=40000)
            if urlsplit(home).hostname == "job.ceair.com":
                return air(page, home, today)
            return zhiye(page, home, today)
