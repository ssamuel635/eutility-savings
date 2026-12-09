"""Checks the approval reminder fires when it should.  Run: python3 tools/price_check/test_alerts.py"""
import json
import sys
import tempfile
from datetime import date
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from alerts import summarise
from runlog import record

fails = 0


def check(name, ok):
    global fails
    print(("PASS " if ok else "FAIL ") + name)
    fails += not ok


with tempfile.TemporaryDirectory() as d:
    d = Path(d)
    check("no runs at all counts as missing", summarise(d, date(2026, 12, 9))["missing"])

    record(d, "2026-11-30", changed=0, promo_updates=0)
    s = summarise(d, date(2026, 12, 1))
    check("a run with no changes isn't waiting", s["waiting"] == 0 and not s["missing"])

    record(d, "2026-12-07", changed=3, promo_updates=6, blocked=1)
    (d / "2026-12-07").mkdir()
    (d / "2026-12-07" / "changes.json").write_text(json.dumps({"summary": {"terms_changes": 2}}), encoding="utf-8")
    s = summarise(d, date(2026, 12, 9))
    check("unapproved changes are waiting (prices + promos + terms)", s["waiting"] == 11 and s["run"] == "2026-12-07")
    check("age in days", s["age_days"] == 2)
    check("issue text names the run and the blocked item", "2026-12-07" in s["waiting_md"] and "1 blocked" in s["waiting_md"])
    check("a fresh run isn't missing", not s["missing"])

    (d / "2026-12-07" / "approved-2026-12-07.json").write_text("{}", encoding="utf-8")
    check("an approvals file in the run folder clears it", summarise(d, date(2026, 12, 9))["waiting"] == 0)
    (d / "2026-12-07" / "approved-2026-12-07.json").unlink()

    record(d, "2026-12-07", approved_by="ebin", plans_approved=3)
    check("an approver in the run log clears it", summarise(d, date(2026, 12, 9))["waiting"] == 0)

    s = summarise(d, date(2026, 12, 15))
    check("8 days after the last run is not missing yet", not s["missing"])
    s = summarise(d, date(2026, 12, 16))
    check("9 days after the last run is missing", s["missing"] and "2026-12-07" in s["missing_md"])

sys.exit(1 if fails else 0)
