# 🎬 New US Streaming Releases — daily tracker

A daily routine that finds movies & shows newly available to stream in the US
across the major services, keeps a deduplicated master list in git, and mirrors
it to a Google Sheet.

## Files

| File | Purpose |
| --- | --- |
| `new_releases.csv` | **Master list** — durable, deduplicated, version-controlled source of truth. |
| `TASTE_PROFILE.md` | Your hard rules + learned likes/dislikes that drive the `recommend` column. |
| `merge.py` | Appends newly-found titles into the master, de-duplicating on (title, type, service). |
| `apply_feedback.py` | Pulls your 👍/👎 from the Sheet back into the master before it's regenerated. |
| `learn.py` | Aggregates your feedback by genre/service so recommendations improve over time. |
| `DAILY_TASK.md` | The exact prompt the scheduled daily session runs. |
| `SHEET.txt` | Google Drive file ID of the tracking Sheet (created on first run). |
| `candidates.csv` / `feedback.csv` | Scratch files written + deleted within a run (not committed). |

## Columns

`title, type, service, release_date, genre, content_rating, recommend, why, feedback, link, date_added`

- **recommend** — Claude's pick (`yes` / `maybe` / `no`) based on `TASTE_PROFILE.md`.
- **why** — short reason for the pick.
- **feedback** — *your* column: set `up` (👍 want to / liked) or `down` (👎 not for me).

## The learning loop

1. You set `up` / `down` in the **feedback** column of the Google Sheet.
2. Next run reads those thumbs back into the git master *before* regenerating the
   Sheet (so votes are never lost), via `apply_feedback.py`.
3. `learn.py` tallies likes/dislikes by genre/service/type.
4. Claude updates the **Learned signals** in `TASTE_PROFILE.md` and uses them to
   score future titles. Your hard rules (no subtitled, no musicals) always win.

## How a run works

1. Web-search for what's newly streaming in the US (all major services), last ~7 days.
2. Write finds to `candidates.csv`.
3. `python3 streaming/merge.py --candidates streaming/candidates.csv` — merges new
   rows into `new_releases.csv`, skipping anything already present.
4. Commit & push the updated master list.
5. Refresh the Google Sheet from the master list.

## Turning on the daily schedule

The search step needs Claude's web tools and the Google Drive integration, so the
routine runs as a **scheduled Claude Code on the web session**, not a plain cron job:

1. Go to Claude Code on the web → this repo's environment → **Automations / Scheduled sessions**.
2. Create a daily schedule (pick a time, e.g. 8:00am).
3. Set the session prompt to:

   > Follow the instructions in `streaming/DAILY_TASK.md`.

4. Make sure the environment has the **Google Drive** connector enabled and network
   access allowing web search.

Docs: https://code.claude.com/docs/en/claude-code-on-the-web

## Notes / limitations

- **Data source is web search**, so coverage depends on what's published; the routine
  favors quality over completeness and de-dupes across days.
- The Google Drive tools can't append to a Sheet in place, so the Sheet is
  **regenerated** from the master CSV each run. The git CSV is always the
  authoritative list. If you'd prefer one permanent Sheet link, say so and we can
  adapt the approach.
