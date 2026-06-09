#!/usr/bin/env python3
"""Summarize thumbs up/down feedback so recommendations can be tuned.

Reads the master list and tallies how 'up' vs 'down' feedback breaks down by
genre, service, and type. The daily routine runs this and uses the output
(plus judgement) to update TASTE_PROFILE.md.

Usage:
    python3 learn.py [--master new_releases.csv]
"""
import argparse
import collections
import os
import sys

from merge import norm, read_rows  # reuse helpers


def tally(rows, field):
    up = collections.Counter()
    down = collections.Counter()
    for r in rows:
        fb = norm(r.get("feedback"))
        val = (r.get(field) or "").strip() or "(blank)"
        if fb == "up":
            up[val] += 1
        elif fb == "down":
            down[val] += 1
    keys = sorted(set(up) | set(down), key=lambda k: -(up[k] + down[k]))
    return [(k, up[k], down[k]) for k in keys]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--master", default=os.path.join(os.path.dirname(__file__), "new_releases.csv"))
    args = ap.parse_args()

    rows = read_rows(args.master)
    rated = [r for r in rows if norm(r.get("feedback")) in ("up", "down")]
    ups = [r for r in rated if norm(r.get("feedback")) == "up"]
    downs = [r for r in rated if norm(r.get("feedback")) == "down"]

    print(f"Feedback so far: {len(rated)} rated  ({len(ups)} up / {len(downs)} down)  "
          f"out of {len(rows)} titles.")
    if not rated:
        print("No thumbs yet - nothing to learn from.")
        return 0

    for field in ("genre", "service", "type"):
        print(f"\nBy {field} (up / down):")
        for name, u, d in tally(rated, field):
            print(f"  {name:<14} {u:>3} / {d:<3}")

    print("\nLiked titles:")
    for r in ups:
        print(f"  + {r.get('title')} ({r.get('genre')}, {r.get('service')})")
    print("\nDisliked titles:")
    for r in downs:
        print(f"  - {r.get('title')} ({r.get('genre')}, {r.get('service')})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
