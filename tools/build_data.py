#!/usr/bin/env python3
"""
Convert the Eutility price comparison sheet (Excel) into the JS data module
used by the site: assets/js/data/plans.js

Usage:
    pip install openpyxl
    python3 tools/build_data.py --rates-date 2026-09-22                 # uses data/price-comparison-sheet.xlsx
    python3 tools/build_data.py path/to/sheet.xlsx --rates-date YYYY-MM-DD

  --rates-date  the date the retailer rates in the sheet were checked (shown on the
                site as "rates as at ..."). Defaults to today.
  --as-of       the date used to drop promotions that have already ended (and to
                label the tariff quarter only if the SP row has no period). Defaults to today.

Every quarter: update the SP Group "Regulated Tariff" row (rate INCLUDING GST, and its
period in the "Time / Usage" column, e.g. "1 Jan 2027 – 31 Mar 2027") when SP Group
announces the new tariff, then re-run this script. The weekly price check does both on
approval. The site's tariff label ("Oct–Dec 2026") comes from that period, not from the date.
Promotions whose Expiry Date has passed are left out automatically (the site also
hides them at runtime once they end).

Sheet contract (same as the file supplied Sep 2026):
  Plans tab       : Retailer | Plan Name | Product Category | Pricing Type | Contract (Months) |
                    Time / Usage | Rate (¢/kWh) | Discount (%) | Daily Charge ($/day) |
                    Security Deposit / Requirement | ETF ($) | Source
  Promotions tab  : Retailer | Plan Name | Promotion | Promo Code | Eligibility / Conditions |
                    Promo Value | Start Date | Expiry Date | Source | Last Updated
Rows sharing Retailer + Plan Name are merged (Time-of-Use and Tiered plans use one row per band).
"""
import argparse
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools" / "price_check"))
from tariff_period import parse_period, period_label, quarter_label  # noqa: E402
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("sheet", nargs="?", default=str(ROOT / "data" / "price-comparison-sheet.xlsx"))
ap.add_argument("--rates-date", default=None, help="YYYY-MM-DD the rates were checked (default: today)")
ap.add_argument("--as-of", default=None, help="YYYY-MM-DD for promo expiry and tariff quarter (default: today)")
ARGS = ap.parse_args()
SRC = Path(ARGS.sheet)
OUT = ROOT / "assets" / "js" / "data" / "plans.js"
AS_OF = date.fromisoformat(ARGS.as_of) if ARGS.as_of else date.today()
RATES_DATE = date.fromisoformat(ARGS.rates_date) if ARGS.rates_date else date.today()

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def parse_date(v):
    """Expiry dates arrive as Excel dates or text like '30 Sep 2026' / '2026-09-30'.
    Returns a date, or None if the cell is blank or not a full date."""
    if v is None:
        return None
    if hasattr(v, "date") and not isinstance(v, date):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v).strip()
    for fmt in ("%d %b %Y", "%d %B %Y", "%Y-%m-%d", "%d/%m/%Y", "%d-%b-%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            pass
    return None


def sgd(v):
    """Show retailer money in the site's style: '$200' -> 'S$200'."""
    if not isinstance(v, str):
        return v
    return re.sub(r"(?<![A-Za-z])\$(?=\d)", "S$", v)


def tariff_period(text):
    """The site's tariff label, from the period in the SP Group row; warns when it's missing or over."""
    period = parse_period(text)
    if not period:
        print(f"  WARNING: the SP Group row has no tariff period in 'Time / Usage' (found {text!r}); "
              f"labelled by date as {quarter_label(AS_OF)}.")
        return quarter_label(AS_OF)
    if AS_OF > period[1]:
        print(f"  WARNING: SP Group's tariff period ended on {period[1].isoformat()}. "
              "Check SP Group's tariff page for the new rate and run the price check.")
    return period_label(*period)

DASHES = {"—", "-", "–", "", None}


def clean(v):
    if isinstance(v, str):
        v = v.strip()
    return None if v in DASHES else v


def num(v):
    v = clean(v)
    if v is None:
        return None
    if isinstance(v, (int, float)):
        return float(v)
    m = re.search(r"-?\d+(\.\d+)?", str(v))
    return float(m.group()) if m else None


def slug(*parts):
    s = "-".join(str(p) for p in parts).lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def pricing_kind(ptype):
    p = (ptype or "").lower()
    if "regulated" in p:
        return "regulated"
    if "time of use" in p:
        return "tou"
    if "tiered" in p:
        return "tiered"
    if "discount" in p:
        return "dot"
    if "fixed" in p:
        return "fixed"
    return "unknown"


def parse_tier(label):
    """'0–300 kWh' -> (0, 300); '301–600 kWh' -> (300, 600); '>600 kWh' -> (600, None)"""
    s = str(label).replace("–", "-")
    m = re.match(r"\s*>\s*(\d+)", s)
    if m:
        return float(m.group(1)), None
    m = re.match(r"\s*(\d+)\s*-\s*(\d+)", s)
    if m:
        lo, hi = float(m.group(1)), float(m.group(2))
        return (lo - 1 if lo > 0 else 0.0), hi
    return None, None


def is_off_peak(window):
    w = (window or "").lower()
    if "night" in w or "weekend" in w:
        return True
    # windows that start in the evening (19:00, 21:00, 23:00) are off-peak
    m = re.match(r"\s*(\d{1,2}):", w)
    return bool(m and int(m.group(1)) >= 18)


def main():
    wb = openpyxl.load_workbook(SRC, data_only=True)
    ws = wb["Plans"]
    rows = list(ws.iter_rows(min_row=2, values_only=True))

    plans, order = {}, []
    sp_period = None
    for r in rows:
        retailer, name = clean(r[0]), clean(r[1])
        if not retailer or not name or str(retailer).startswith("*"):
            continue
        if len(r) < 12 or (r[3] is None and r[6] is None and r[10] is None):
            continue
        key = (retailer, name)
        kind = pricing_kind(clean(r[3]))
        contract = num(r[4])
        window = clean(r[5])
        rate = num(r[6])
        disc_raw = clean(r[7])
        daily = num(r[8]) or 0.0

        if key not in plans:
            available = kind != "unknown" and "not yet" not in str(name).lower()
            p = {
                "id": slug(retailer, name),
                "retailer": retailer,
                "name": name,
                "category": clean(r[2]) or "Standard",
                "pricingType": kind,
                "pricingLabel": clean(r[3]),
                "contractMonths": int(contract) if contract is not None else None,
                "rate": None,
                "discount": None,
                "dailyCharge": daily,
                "tou": None,
                "tiers": None,
                "deposit": sgd(clean(r[9])),
                "etf": sgd(clean(r[10])) if not isinstance(r[10], (int, float)) else (
                    "None" if r[10] == 0 else f"S${r[10]}"),
                "source": clean(r[11]),
                "available": available,
                "promo": None,
                "notes": [],
            }
            plans[key] = p
            order.append(key)
        p = plans[key]

        if kind == "regulated":
            sp_period = window
        if kind in ("fixed", "regulated"):
            p["rate"] = rate
        elif kind == "dot":
            s = str(disc_raw or "")
            p["discount"] = {
                "value": num(s),
                "kind": "cents" if "*" in s else "percent",
            }
        elif kind == "tou":
            band = {"window": window, "rate": rate}
            p["tou"] = p["tou"] or {}
            p["tou"]["offPeak" if is_off_peak(window) else "peak"] = band
            if window and "weekend" in window.lower():
                p["tou"]["weekendOffPeak"] = True
        elif kind == "tiered":
            lo, hi = parse_tier(window)
            p["tiers"] = (p["tiers"] or []) + [{"from": lo, "to": hi, "rate": rate}]

    # Promotions
    promos = {}
    if "Promotions" in wb.sheetnames:
        for r in wb["Promotions"].iter_rows(min_row=2, values_only=True):
            retailer, name = clean(r[0]), clean(r[1])
            if not retailer or not name or (retailer, name) not in plans:
                continue
            ends = parse_date(clean(r[7]))
            if ends and ends < AS_OF:
                print(f"  skipped expired promotion: {retailer} {name} (ended {ends.isoformat()})")
                continue
            promos[(retailer, name)] = {
                "title": clean(r[2]),
                "code": clean(r[3]),
                "conditions": sgd(clean(r[4])),
                "value": sgd(clean(r[5])),
                "expires": ends.isoformat() if ends else None,
            }
    for key, pr in promos.items():
        plans[key]["promo"] = pr
        cond = (pr.get("conditions") or "").lower()
        if "referral-only" in cond or "requires a referral code" in cond:
            plans[key]["referralOnly"] = True
            plans[key]["notes"].append("Referral-only plan (requires a referral code).")

    out = []
    for key in order:
        p = plans[key]
        if p["tiers"]:
            p["tiers"].sort(key=lambda t: t["from"] or 0)
        if p["pricingType"] == "dot":
            p["notes"].append("Discount off SP Group’s tariff, so the price moves when SP Group revises its tariff each quarter.")
        if p["pricingType"] == "tou":
            p["notes"].append("Time-of-use plan: the estimate depends on how much you use in off-peak hours.")
        out.append(p)

    tariff = next((p["rate"] for p in out if p["pricingType"] == "regulated"), None)
    market = [p for p in out if p["available"] and p["pricingType"] != "regulated" and not p.get("referralOnly")]
    meta = {
        "source": SRC.name,
        "generated": date.today().isoformat(),
        "ratesAsAt": RATES_DATE.isoformat(),
        "regulatedTariff": tariff,           # SP Group household tariff, cents/kWh incl. GST
        "tariffPeriod": tariff_period(sp_period),
        "planCount": len(market),             # plans a customer can actually pick
        "retailerCount": len({p["retailer"] for p in market}),
    }

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        "// AUTO-GENERATED by tools/build_data.py — do not edit by hand.\n"
        f"// Source: {SRC.name}\n"
        f"export const META = {json.dumps(meta, ensure_ascii=False, indent=2)};\n\n"
        f"export const PLANS = {json.dumps(out, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )
    print(f"Wrote {OUT.relative_to(ROOT)} — {meta['planCount']} plans from {meta['retailerCount']} retailers, "
          f"SP tariff {tariff}¢/kWh ({meta['tariffPeriod']}), rates as at {meta['ratesAsAt']}")


if __name__ == "__main__":
    main()
