#!/usr/bin/env python3
"""Apply thumbs up/down feedback into the master list.

The Google Sheet is regenerated from the master CSV on every run, so any
thumbs the user added in the Sheet must be pulled back into the git master
BEFORE regenerating, or they'd be lost. This script does that merge.

Usage:
    python3 apply_feedback.py --updates feedback.csv [--master new_releases.csv]

`feedback.csv` needs at least: title, service, feedback
(rows with an empty feedback value are ignored). Matching is by normalized
(title, service), so it survives minor formatting differences.
"""
import argparse
import csv
import os
import re
import sys

from merge import COLUMNS, norm, read_rows, write_rows  # reuse helpers


def fkey(title: str, service: str) -> tuple:
    return (norm(title), norm(service))


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--updates", required=True, help="CSV with title, service, feedback")
    ap.add_argument("--master", default=os.path.join(os.path.dirname(__file__), "new_releases.csv"))
    args = ap.parse_args()

    master = read_rows(args.master)
    index = {fkey(r.get("title"), r.get("service")): r for r in master}

    with open(args.updates, newline="", encoding="utf-8") as f:
        updates = [dict(r) for r in csv.DictReader(f)]

    applied, missed = 0, 0
    for u in updates:
        fb = (u.get("feedback") or "").strip()
        if not fb:
            continue
        row = index.get(fkey(u.get("title"), u.get("service")))
        if row is None:
            missed += 1
            continue
        row["feedback"] = fb
        applied += 1

    write_rows(args.master, master)
    print(f"Applied {applied} feedback update(s); {missed} had no matching master row.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
