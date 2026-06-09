#!/usr/bin/env python3
"""Merge newly-found streaming titles into the master list, de-duplicating.

Usage:
    python3 merge.py --candidates candidates.csv [--master new_releases.csv] [--date YYYY-MM-DD]

`candidates.csv` must have the same header columns as the master (order
doesn't matter; extra columns are ignored, missing ones default to empty).
A row is considered a duplicate of an existing one when the normalized
(title, type, service) triple already exists in the master list, so the same
title appearing on multiple services is kept as separate rows.

The master file is rewritten in place, sorted by date_added (newest first)
then title. Prints a summary of how many rows were added vs. skipped.
"""
import argparse
import csv
import datetime as dt
import os
import re
import sys

COLUMNS = ["title", "type", "service", "release_date", "genre", "content_rating",
           "recommend", "why", "feedback", "link", "date_added"]


def norm(s: str) -> str:
    """Normalize a string for duplicate comparison."""
    s = (s or "").strip().lower()
    s = re.sub(r"[^a-z0-9]+", " ", s)  # drop punctuation
    return re.sub(r"\s+", " ", s).strip()


def key(row: dict) -> tuple:
    return (norm(row.get("title")), norm(row.get("type")), norm(row.get("service")))


def read_rows(path: str) -> list:
    if not os.path.exists(path):
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return [dict(r) for r in csv.DictReader(f)]


def write_rows(path: str, rows: list) -> None:
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS, extrasaction="ignore")
        w.writeheader()
        for r in rows:
            w.writerow({c: (r.get(c, "") or "").strip() for c in COLUMNS})


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--candidates", required=True, help="CSV of newly-found titles")
    ap.add_argument("--master", default=os.path.join(os.path.dirname(__file__), "new_releases.csv"))
    ap.add_argument("--date", default=dt.date.today().isoformat(), help="date_added stamp for new rows")
    args = ap.parse_args()

    master = read_rows(args.master)
    seen = {key(r) for r in master}

    candidates = read_rows(args.candidates)
    added, skipped = 0, 0
    for c in candidates:
        if not (c.get("title") or "").strip():
            continue
        k = key(c)
        if k in seen:
            skipped += 1
            continue
        if not (c.get("date_added") or "").strip():
            c["date_added"] = args.date
        master.append(c)
        seen.add(k)
        added += 1

    master.sort(key=lambda r: (r.get("date_added", ""), norm(r.get("title"))), reverse=True)
    write_rows(args.master, master)

    print(f"Added {added} new, skipped {skipped} duplicate(s). Master now has {len(master)} rows.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
