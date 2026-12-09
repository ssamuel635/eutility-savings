#!/usr/bin/env python3
"""
Price check: what the daily GitHub run should tell Ebin about.

Reads price-checks/runs.csv (and the newest run's changes.json) and prints JSON for
.github/workflows/price-alerts.yml, which turns it into GitHub issues (GitHub emails
the repo owner about them):
  waiting       changes in the newest run that nobody has approved yet (0 = nothing waiting)
  age_days      how many days since that run
  missing       true when no run has arrived for more than MISSING_DAYS days
  waiting_md    issue text for "Price check waiting for approval"
  missing_md    issue text for "Price check didn't run"

The Monday task pushes its run folder and runs.csv, so this works on GitHub without the PC.

Usage:
  python tools/price_check/alerts.py
  python tools/price_check/alerts.py --folder price-checks --today 2026-12-09
"""
import argparse
import csv
import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MISSING_DAYS = 8  # a weekly run, plus a day's grace
SGT = timezone(timedelta(hours=8))


def num(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return 0


def latest_run(folder):
    """The newest row of runs.csv, or None."""
    log = Path(folder) / "runs.csv"
    if not log.exists():
        return None
    rows = [r for r in csv.DictReader(open(log, newline="", encoding="utf-8-sig")) if r.get("run_date")]
    return max(rows, key=lambda r: r["run_date"]) if rows else None


def terms_changes(folder, run_date):
    f = Path(folder) / run_date / "changes.json"
    if not f.exists():
        return 0
    try:
        return num(json.loads(f.read_text(encoding="utf-8")).get("summary", {}).get("terms_changes"))
    except (ValueError, OSError):
        return 0


def approved(folder, row):
    """Approved if apply.py logged an approver, or an approvals file is already in the run folder."""
    if (row.get("approved_by") or "").strip():
        return True
    return any((Path(folder) / row["run_date"]).glob("approved-*.json"))


def summarise(folder=ROOT / "price-checks", today=None):
    today = today or datetime.now(SGT).date()
    row = latest_run(folder)
    if row is None:
        return {"run": None, "waiting": 0, "age_days": None, "missing": True,
                "waiting_md": "", "missing_md": "No price check runs found in price-checks/runs.csv."}

    run = row["run_date"]
    age = (today - date.fromisoformat(run)).days
    parts = {
        "price changes": num(row.get("changed")),
        "plans withdrawn": num(row.get("withdrawn")),
        "new plans": num(row.get("new")),
        "promotion updates": num(row.get("promo_updates")),
        "deposit/ETF changes": terms_changes(folder, run),
    }
    waiting = 0 if approved(folder, row) else sum(parts.values())

    waiting_md = ""
    if waiting:
        lines = [f"- {n} {label}" for label, n in parts.items() if n]
        blocked, unverified = num(row.get("blocked")), num(row.get("unverified"))
        if blocked:
            lines.append(f"- {blocked} blocked by the accuracy checks (can't be approved, check by hand)")
        if unverified:
            lines.append(f"- {unverified} plan(s) couldn't be verified")
        waiting_md = "\n".join([
            f"The **{run}** price check has changes waiting for approval "
            f"({age} day{'s' if age != 1 else ''} ago). Until they're approved, the website shows the old prices and promos.",
            "",
            *lines,
            "",
            "**To approve:** on the PC, `git pull`, then run "
            f"`python tools/price_check/review_server.py price-checks/{run}`, tick what's right, type your name "
            f"and press Save approvals. Then ask Claude to \"apply the approved changes for {run}\".",
            "",
            "This issue closes by itself once the approval is pushed.",
        ])

    missing = age > MISSING_DAYS
    missing_md = ""
    if missing:
        missing_md = "\n".join([
            f"The last price check on GitHub is from **{run}** ({age} days ago). The Monday run may have failed "
            "or not pushed its results, so the website's prices may be out of date.",
            "",
            "**To check:** open the \"Eutility weekly price check\" scheduled task in the Claude app and look at "
            "its last run. If it ran, push the run folder; if not, start it with Run now.",
        ])

    return {"run": run, "waiting": waiting, "age_days": age, "missing": missing,
            "waiting_md": waiting_md, "missing_md": missing_md}


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("--folder", default=str(ROOT / "price-checks"))
    ap.add_argument("--today", help="YYYY-MM-DD (default: today in Singapore)")
    a = ap.parse_args(argv)
    today = date.fromisoformat(a.today) if a.today else None
    json.dump(summarise(a.folder, today), sys.stdout, ensure_ascii=False, indent=1)
    print()


if __name__ == "__main__":
    main()
