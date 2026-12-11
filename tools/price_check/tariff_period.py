"""
SP Group's tariff period, taken from SP's own wording rather than today's date.

SP's tariff page says e.g. "ELECTRICITY TARIFF (wef 1 Oct - 31 Dec 26)". The price check
keeps that text in its evidence, apply.py stores the period in the SP Group row of the
price sheet ("Time / Usage" column), and tools/build_data.py labels the site with it
("Oct–Dec 2026"). That way a rebuild in early January, before SP's new tariff is in,
can't label the old rate as the new quarter.
"""
import re
from datetime import date

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
_MON = {m.lower(): i + 1 for i, m in enumerate(MONTHS)}
_RANGE = re.compile(
    r"(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s*(\d{2,4})?\s*(?:-|–|—|to)\s*(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s*(\d{2,4})")


def _year(y):
    y = int(y)
    return y + 2000 if y < 100 else y


def parse_period(text):
    """'wef 1 Oct - 31 Dec 26' / '1 Oct 2026 – 31 Dec 2026' -> (date(2026,10,1), date(2026,12,31)), or None."""
    m = _RANGE.search(str(text or ""))
    if not m:
        return None
    d1, m1, y1, d2, m2, y2 = m.groups()
    if m1.lower() not in _MON or m2.lower() not in _MON:
        return None
    end = date(_year(y2), _MON[m2.lower()], int(d2))
    start_month = _MON[m1.lower()]
    start_year = _year(y1) if y1 else (end.year if start_month <= end.month else end.year - 1)
    try:
        return date(start_year, start_month, int(d1)), end
    except ValueError:
        return None


def period_label(start, end):
    """(1 Oct 2026, 31 Dec 2026) -> 'Oct–Dec 2026' (the site's label)."""
    if start.year == end.year:
        return f"{MONTHS[start.month - 1]}–{MONTHS[end.month - 1]} {end.year}"
    return f"{MONTHS[start.month - 1]} {start.year}–{MONTHS[end.month - 1]} {end.year}"


def period_text(start, end):
    """(1 Oct 2026, 31 Dec 2026) -> '1 Oct 2026 – 31 Dec 2026' (what the price sheet keeps)."""
    return f"{start.day} {MONTHS[start.month - 1]} {start.year} – {end.day} {MONTHS[end.month - 1]} {end.year}"


def quarter_label(d):
    """Fallback when the sheet has no period: the calendar quarter of date d."""
    q = (d.month - 1) // 3
    return f"{MONTHS[q * 3]}–{MONTHS[q * 3 + 2]} {d.year}"
