# Daily task: new US streaming releases → curated, self-learning list + Google Sheet

You are running as a scheduled daily session. Do the following, top to bottom.
Be concise; don't ask the user questions — make reasonable judgment calls.

## 0. Load the taste profile

Read `streaming/TASTE_PROFILE.md`. It holds the user's hard rules
(currently: **no subtitled/foreign-language**, **no musicals**) and learned
likes/dislikes. You'll use it to score recommendations in step 3.

## 1. Sync the user's thumbs back from the Sheet (do this FIRST)

The Sheet is regenerated each run, so pull any new feedback into git before
anything else:

- Find the tracking Sheet (file ID in `streaming/SHEET.txt`) and read it.
- For every row where the **feedback** column is `up` or `down`, write a small
  `streaming/feedback.csv` with header `title,service,feedback` and those rows.
- Apply it: `python3 streaming/apply_feedback.py --updates streaming/feedback.csv`
  then `rm streaming/feedback.csv`.
- If `SHEET.txt` doesn't exist yet (first run), skip this step.

## 2. Find what's newly available to stream in the US

Use web search/fetch for movies **and** shows that became available to stream in
the US in **roughly the last 7 days (emphasis on today/yesterday)**, across:
Netflix, Max (HBO), Disney+, Hulu, Amazon Prime Video, Apple TV+, Peacock,
Paramount+. Good sources: JustWatch "new this week", Decider, What's on Netflix,
TheWrap, service press releases. Skip leaving-soon lists, trailers, and unconfirmed dates.

## 3. Build a candidates CSV (with your recommendations)

Write finds to `streaming/candidates.csv` with **exactly** this header:

```
title,type,service,release_date,genre,content_rating,recommend,why,feedback,link,date_added
```

Per column:
- `type`: `movie` or `show`
- `service`: one of the names above (one row per service if it lands on several)
- `release_date`: US availability, `YYYY-MM-DD`
- `genre`: short, e.g. `Drama`, `Documentary`
- `content_rating`: `TV-MA`, `R`, `PG-13`, … if known, else blank
- `recommend`: **your call** — `yes` / `maybe` / `no` per TASTE_PROFILE.md
  (apply the hard rules strictly; use learned signals + judgement otherwise)
- `why`: short reason, **no commas** (e.g. `English sci-fi - matches likes`)
- `feedback`: leave blank (that's the user's column)
- `link`: a source/info URL
- `date_added`: leave blank — merge stamps today

Aim for quality: ~15–40 solid, real entries. Be honest in `recommend`; don't
inflate. Flag anything subtitled or musical as `no`.

## 4. Merge & de-duplicate into the master list

```
python3 streaming/merge.py --candidates streaming/candidates.csv
rm streaming/candidates.csv
```

Only genuinely new (title, type, service) rows are added; existing rows —
including the user's feedback — are preserved.

## 5. Update learned signals

Run `python3 streaming/learn.py` and use the summary to update the
**Learned signals** section of `streaming/TASTE_PROFILE.md` (likes/dislikes by
genre/service/type). Keep it short. Don't touch the hard rules.

## 6. Commit & push

Commit `streaming/new_releases.csv`, `streaming/TASTE_PROFILE.md`, and
`streaming/SHEET.txt` on the working branch and push. Message like
`chore(streaming): N new titles + feedback for <date>`.

## 7. Refresh the Google Sheet

Regenerate the Sheet from the full master CSV (Drive tools can't append in place):
- `create_file` with the CSV text, contentMimeType `text/csv` (auto-converts to a
  Google Sheet), title **`🎬 New US Streaming Releases`**.
- Save the new file ID to `streaming/SHEET.txt` and commit it.
- The **feedback** column is preserved because step 1 already pulled thumbs into
  the master before regenerating.

## 8. Report

Short summary: how many new today, new total, count of `yes` picks, the Sheet
link, and any taste shifts you noticed.
