# Taste profile

Used by the daily routine to score each new title's `recommend` column
(`yes` / `maybe` / `no`) and `why`. The routine updates the **Learned signals**
section over time based on 👍/👎 feedback in the list. Hard rules below are
set by the user and are not overridden by learning unless the user says so.

## Hard rules (always apply)

- **No subtitled / foreign-language titles.** If a title is primarily not in
  English (foreign film/series, or a doc whose subjects speak another language),
  mark `recommend = no` and say so in `why`. When in doubt about language, lean `no`.
- **No musicals.** Stage-to-screen musicals or song-driven musical films →
  `recommend = no`. (Music documentaries and biopics are fine.)

## Scoring guidance

- `yes` — clearly in English, fits known likes, well-regarded or high-interest.
- `maybe` — English and watchable but generic, niche, or unproven (most reality,
  procedurals, B-movies, standups land here unless feedback says otherwise).
- `no` — violates a hard rule, or clearly against learned dislikes.

## Learned signals (auto-updated from 👍/👎)

_No feedback recorded yet. As thumbs accumulate, the routine notes patterns here,
e.g. "Likes: sci-fi, true-crime docs. Dislikes: reality dating, period drama."_

- Likes: _(none yet)_
- Dislikes: _(none yet)_

## How feedback works

In the Google Sheet (or the master CSV), set the **feedback** column to:

- `up` — you want to watch / watched and liked it 👍
- `down` — not interested / didn't like it 👎

Leave it blank if undecided. The routine reads these back each run, never
overwrites an existing thumb, and folds the patterns into this profile.
