"""Offline regression checks for the scheduled feed."""

from datetime import datetime, timedelta
import unittest

import collect
import scan

NOW = datetime.fromisoformat("2026-12-22T19:00+08:00")
HOME = "https://example.wd5.myworkdayjobs.com/Careers"
ROW = dict(
    date="2026-12-22",
    title="Clinical Support",
    url=HOME + "/job/Shanghai/Support_123",
    verified=True,
    end="",
    req="本科",
    desc="",
    tag="临床支持",
)


def update(rows, prior=None, day=0):
    return scan.merge(
        NOW + timedelta(days=day),
        [("Example", HOME, "企业")],
        {HOME: rows},
        prior or {},
        [],
        [],
        [],
    )


class ScanTest(unittest.TestCase):
    def test_repost(self):
        first = update([ROW, ROW])
        self.assertEqual(len(first["jobs"]), 1)
        second = update([dict(ROW, url=HOME + "/job/Shanghai/Repost_123")], first)
        self.assertEqual(second["sources"][HOME]["added"], 0)
        self.assertEqual(second["jobs"], first["jobs"])

    def test_closed_or_old(self):
        self.assertFalse(update([dict(ROW, verified=False)])["jobs"])
        self.assertFalse(update([dict(ROW, end="2026-12-21")])["jobs"])
        self.assertFalse(update([dict(ROW, date="2026-01-01")])["jobs"])

    def test_failures_and_recovery(self):
        first = update([ROW])
        key = first["jobs"][0]["id"]
        missed = update([], first, 1)
        failed = update(None, missed, 2)
        self.assertTrue(failed["states"][key]["open"])
        self.assertFalse(failed["sources"][HOME]["ok"])
        self.assertEqual(failed["sources"][HOME]["lastOK"], missed["time"])
        self.assertEqual(failed["jobs"], first["jobs"])
        closed = update([], failed, 3)
        self.assertFalse(closed["states"][key]["open"])
        self.assertTrue(update([ROW], closed, 4)["states"][key]["open"])

    def test_notice(self):
        row = dict(
            title="上海市社区招聘",
            kind="招考",
            url=HOME + "/news",
            date="2026-12-22",
            area="全市",
        )
        items = update([row, dict(row, title="社区招聘", url=HOME + "/news2")])[
            "notices"
        ]
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]["end"], "")

    def test_requirements(self):
        self.assertFalse(collect.suitable("妇产科科研助理", ""))
        self.assertFalse(collect.suitable("妇科医生", "限博士"))
        self.assertFalse(collect.suitable("医学专员", "Fluent English required"))
        body = "原则要求博士。紧缺科室可放宽至硕士。"
        self.assertTrue(collect.suitable("妇科医生", body))
        self.assertIn(collect.CONDITIONAL, collect.excerpts(body)[1])

    def test_external_link(self):
        with self.assertRaises(ValueError):
            collect.check_url(HOME, "//other.example.com/job")


if __name__ == "__main__":
    unittest.main()
