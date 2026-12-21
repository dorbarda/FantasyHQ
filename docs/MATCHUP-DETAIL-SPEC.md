# Matchup detail — tap a card

Drafted 2026-10-19 (suggestion #7 from the Matchups page review).
Decisions by Dor, 2026-10-19:
- **Pop-up** over `/matchups` (not a separate page).
- **Our own projections** (player average × games).
- **No day-by-day table**: totals only.
- **Rosters**: only the 3 key players = the 3 highest averages (e.g. facing Jokic, it matters a lot whether he has 2 or 4 games).
- **Watch list**: kept, as short notes.
- **Start-of-week numbers are frozen** in a file, so we can compare them with the final result later — and see what each manager did during the week (roster moves) to win.
- **Averages**: weeks 1–2 ESPN's season projection; week 3 60% projection + 40% last 15 days; week 4 20% + 80%; from week 5 the last 15 days only.
- **Freeze time**: every Sunday evening, ready for Monday's new matchup.

---

## 1. How it opens

- Tap a matchup card → pop-up over the matchups page. Close with ✕, tap outside, or Esc.
- Phone: full-screen sheet from the bottom. Desktop: centered box (max ~560px).
- Your own team on the left when it's your matchup (otherwise ESPN's home team).

## 2. Sections (top to bottom)

### 2.1 Header
Logos, team names, owners, records. Score row:

| State | Score shows |
| --- | --- |
| Not started | Our projected points, from today's rosters (so they agree with the win %) |
| Live | Actual points (big) + start-of-week projection (small) |
| Final | Actual points, winner in bold, + "Projected at start: X – Y" |

Under it: all-time H2H between the two owners, format `All-time W–L · Playoffs W–L`.

### 2.2 Key numbers (totals only)
Four tiles, left vs right, leader highlighted:

| Tile | Meaning |
| --- | --- |
| **Games** | Startable player-games this week |
| **Games left** | Same, from today to week end (live weeks only) |
| **Projected** | Our projected points for the week |
| **Injuries** | Players OUT / day-to-day |

### 2.3 Key players (3 per team)
The 3 players with the highest average (IR left out), and how many games
each one has this week. One row each:

```
Name            POS · NBA   games   avg   projected
```
Live/final weeks: add points scored so far.

### 2.4 Watch list (notes)
Up to 3 short notes, built from the numbers above. Examples of the kinds of notes:
- Day-to-day players and how many games they could cost.
- Games lost to the 10-player lineup limit.
- A big games gap ("+4 games for Mamba").

## 3. Definitions

| Term | Meaning |
| --- | --- |
| Week | ESPN matchup period, Monday–Sunday (week 1 = Tue Oct 20 – Sun Oct 25, 6 days). |
| Startable game | Player not on IR and not OUT that day, his NBA team plays that day, and he fits one of the 10 starting spots (PG, SG, SF, PF, C, G, F, 3× UTIL). If more than 10 can play, the highest averages start. An OUT player is out until ESPN's expected return date (player card `injuryDetails.expectedReturnDate`); with no date, or one already passed, he misses only his team's next game. Day-to-day players count. |
| Average | Weeks 1–2: ESPN's projected fantasy points per game for the season. Week 3: 60% ESPN projection + 40% actual average over the last 15 days. Week 4: 20% + 80%. Week 5 on: last 15 days only. A player with no games in the last 15 days uses the ESPN projection; a player with no ESPN projection uses the last 15 days. |
| Projected points | Σ player average × startable games. |

## 4. Frozen start-of-week numbers

- File per week: `data/projections/{season}/week-{NN}.json`.
- Written **once**, before the week's first game, and never changed after.
- Holds per team: games, games lost to the lineup limit, projected points,
  injuries, the 3 key players, and the whole roster with each player's games
  (to compare with roster moves later). `actual` is filled in when the week is final.
- The pop-up reads the frozen file for "projected" — so the number you see on
  Sunday is the same one that was there on Monday.
- Later: a season view "projection vs result" (how often the projected
  winner won, biggest surprises).

Built: `lib/week-projections.ts` (logic + tests), `scripts/freeze-week-projections.mts`,
Action `week-projections.yml` — Sundays 17:00 UTC (19:00/20:00 Israel) + 20:00 UTC
catch-up. Picks the week starting today or tomorrow, only before its first game
(a late GitHub run on Monday must not freeze the week after); never overwrites.
Week 10 (2026-27) was frozen a week early that way and re-frozen on 2026-12-21, before its first game.
Week 1 (2026-27) was frozen on 2026-10-19, the day before opening night.

## 5. Win probability (card chart)

Line chart under each matchup card on `/matchups`, ESPN style: above the
middle line the left team is favoured, below it the right team. A dot per
finished day; the first point ("Start") is the Sunday frozen projection. A
small diamond between them each time a run sees the win % move by 1 point or more
(roster moves during the day, injury news); hover shows its Israel time and
the moves each team made since the dot before (pickup = 1, IR move = 1;
start/bench swaps don't count — the model already starts the best lineup).

| Term | Meaning |
| --- | --- |
| Expected final | Points so far + Σ player average × startable games left. |
| Spread of one game | `12.1 + 0.079 × player average` fantasy points (standard deviation). Measured on 4,552 player-games of 2025-26 in this league vs. ESPN's preseason average: 12.9 at avg 18, 15.8 at avg 42, 18.5 at avg 58. |
| Spread of the gap | √(Σ spread² over both teams' games left). |
| Win % | Normal curve: chance(gap > 0) = Φ((expected A − expected B) ÷ spread of the gap). |

Example, week 1 start: PlottKe 1,401.3 vs Inglourious Basterds 1,345.9,
37 games each → gap 55.4, spread 129.4 → PlottKe 66.6%.

Not in the model: games a player misses (injury, rest) — the sample only has
games played — and roster moves later in the week. Both make the real spread a
little wider than the model.

## 6. Day by day (pop-up table)

Finished days only, days as columns. Two rows per team: **players played**
(starters with minutes or points that day) and **avg per player** (that day's
points ÷ players played; "–" when nobody played).

Data for §5–6: `data/projections/{season}/week-{NN}-daily.json`, written on
every run of the espn-snapshot Action by `scripts/update-week-daily.mts`. A day
counts as finished once its UTC date has passed — same rule as the home recap.
Daily lines are rebuilt every run. No win % is saved while a game is on (tip-off
to +4 h) or once a game has started on a day not finished yet: a day's big dot
is computed on the first run after all its games are over, then kept.

## 7. Build order

1. ~~Projection logic + Sunday freeze job.~~ Done. Reuse it for suggestions #1–#2.
2. ~~Pop-up on `/matchups` reading the frozen file + live ESPN scores.~~ Done
   (`components/MatchupGrid.tsx`, `components/MatchupDetail.tsx`). Cards before
   kick-off show today's projection (the frozen one if ESPN fails), and Battle of the Week uses it.
   Not yet: "Games left" tile, all-time H2H, your team on the left (needs to know who's viewing).
3. ~~Fill `actual` when a week ends.~~ Done — the daily snapshot Action runs
   `freeze-week-projections.mts --results-only` every morning and fills final
   scores once ESPN decides the week (usually the Monday/Tuesday after).
4. Later: the season comparison view.
