# UX/UI review, page by page

Reviewed 21 Dec 2026 on the live site, at desktop (1440px) and phone (390px)
width. All menu pages were checked in light mode, and a few in dark mode.

**Priority:** 🔴 broken or misleading · 🟠 hard to use · 🟢 polish

**Not checked:** the trade advice behind the owner codes, the playoffs admin
page, the PDF export, and most tabs inside Depth, Draft and Playoffs.

---

## 1. Summary

The base is good: clear cards, fun avatars, useful data, fast pages. There are
three main problems:

1. **Some things are broken**, mostly on the phone. Fix these before any redesign.
2. **Everything has the same weight.** Most text is 10–13px, so the main answer
   on each page does not stand out.
3. **Pages do not connect.** You cannot click a team in Standings to open its page.

### Fix first

| # | Problem | Where | Cause |
|---|---|---|---|
| 1 | 🔴 Team names are missing on the phone | Standings | Fixed columns leave 0px for the name |
| 2 | 🔴 Owner names are missing on the phone | Records, Hall of Fame | Same |
| 3 | 🔴 Power rank is 0 and streak is "L0" for all 10 teams | Standings | `lib/espn.ts` accepts ESPN's 0 as a real rank, and finds no streak where it looks |
| 4 | 🔴 Logo is almost invisible | Sidebar, phone top bar, menu | Dark logo on dark background |
| 5 | 🔴 Bars, badges and tints do not show (about 60 uses) | Moves, Records, Depth, Draft and more | Classes like `bg-accent/50` do not work with our colour setup, so no CSS is created |
| 6 | 🔴 "No games scheduled" on a day with 10 games | NBA Live | A failed request looks the same as an empty day. NBA.com probably blocks our server (it blocked my test too) |
| 7 | 🔴 Rules say 9 categories, but the league scores points | Rules | Old text, "Last updated October 2024" |
| 8 | 🔴 Two-week playoff scores count as one-week records | Records | See the Records section |

---

## 2. Whole site

**Colour**
- 🟠 Green, red, orange and tan text is too light on white. The accessibility
  minimum for small text is 4.5:1.

  | Colour | Now | Use instead | New |
  |---|---|---|---|
  | Green `positive-bright` | 1.9 | `positive-strong` | 5.5 |
  | Red `negative-bright` | 2.8 | `negative-text` | 10.0 |
  | Tan `accent` (links) | 2.6 | `accent-text` | 5.9 |

  Orange (2.3) and white text on tan buttons (2.6) need a darker shade too.
- 🟠 Green and red are used too much. Use them only for win/loss and up/down.
  Use tan for "selected" or "leader", and grey for the rest.

**Text**
- 🟠 Raise the minimum to 12px, and use 14px for names and numbers in tables.
- 🟢 Too many small CAPITAL LABELS. Use normal 15–16px section titles.
- 🟢 Analysis and team pages mix in a typewriter font for numbers. Use Inter
  everywhere, with equal-width digits.

**Navigation**
- 🟠 Menu names and page titles differ. Pick one name for each:

  | Menu | Page title | Suggestion |
  |---|---|---|
  | League | Standings | Standings |
  | Moves | Transactions | Moves |
  | Depth | Full Season Depth | Depth |
- 🟠 The phone bottom bar has no Standings, a page people open often. Suggested
  bar: Home, Matchups, **Standings**, Trades, More.
- 🟠 The phone has two buttons for the same menu (top right and "More"). Keep "More".
- 🟠 Make every team and owner name a link to the team page.
- 🟢 Group the 16 menu items by need: **This week** (Home, Matchups, Schedule,
  Recap), **Season** (Standings, Trades, Moves, Analysis, Depth), **History**
  (Teams, Records, History, Draft), **NBA**, **Rules**.

**Consistency**
- 🟠 Name style changes: "Dor", "Dor Barda", "Gelless", "Dor Gelless". The league
  has two Dors, so "Dor" alone is unclear. Use "Dor B." and "Dor G." when short.
- 🟢 The logo says "shaqtin hq", but the browser tab says "Fantasy HQ". Choose one.
- 🟢 Almost every page has the same browser tab title. Use "Standings · Fantasy HQ".

**One personal feature:** let each user choose "my team" once, saved on the
device. Then highlight that row in every table and show that matchup first.
This would improve almost every page.

---

## 3. Page by page

### Home
**Job:** what happened last night, and how is my matchup?

- 🔴 The title says "Tonight", but the content is last night. Use "Last night in
  our league".
- 🟠 Matchup scores show "— – —" before the first game. Show projected points.
- 🟠 Win chance can add up to 101% (Barak 6%, Dor 95%). Calculate the second
  side as 100 minus the first.
- 🟠 Very long on the phone: about 8 screens. Matchups start below the first screen.
- 🟢 The date appears twice and the logo is repeated. Remove the "01" and "02" numbers.
- 🟢 Long player names are cut on the phone. Move the NBA team to the second line.

```
Last night · Sun, Dec 20
┌ My matchup ──────────────────────┐
│ Dor B. 1590   vs   1341 Barak    │
│ ███████████████████████░  95%    │
└──────────────────────────────────┘
[ Manager of the night ] [ Worst ]
Top 5 players
Other matchups    (one line each)
Surprises & busts (top 3, "show all")
```

### Matchups
**Job:** who is winning, and by how much?

- 🟠 The win probability chart is almost empty early in the week, but takes about
  a third of the card. Show one bar until there are 2 days of data.
- 🟠 Nothing shows that the card opens a detail window. Add "See details".
- 🟠 Projected scores are large but grey, so they look disabled. Use dark text
  with a "Projected" tag, and make the leader bold.
- 🟢 Team names are cut even on desktop, where there is space.
- 🟢 The first card sits lower than the card next to it. Align the tops.
- 🟢 In the detail window, "Projected" appears twice. Replace one with win chance.
- 🟢 Put the week arrows next to the title. They now use a full-width box.

### Standings
**Job:** where am I, and am I in the playoffs?

- 🔴 Names, power rank and streak are broken (items 1 and 3 above).
- 🟠 Add a playoff line after 8th place, and a "games back" column.
- 🟠 On desktop there is a big empty gap between the name and the numbers. Fill
  it with points against, last 5 results and this week's opponent.
- 🟠 The phone Top 10 Players table shows only the first letter of names. Hide
  GP and AVG on the phone.
- 🟢 "Live · Week 9" while Matchups shows Week 10. Write "After week 9".

```
Phone:
1  (o) Inglourious Basterds    8–1
       Omer R. · 12,776        W3 *
------------ playoff line ------------
9  (o) Flint Tropics 70's      3–6
* streak is an example, not real data
```

### Schedule
**Job:** which NBA teams play most this week?

- 🟠 "Busiest" lists 18 of 30 teams, so it does not help. Show teams with 4 games
  **and** no back-to-back, or the best days to stream.
- 🟠 On the phone the games total (GP) is hidden to the right. Move it next to
  the team name.
- 🟠 Add a "my players" filter.
- 🟢 Team codes differ in one table: NY and NYK, SA and SAS, WSH and WAS.
- 🟢 Team names are not on the same line as the games in their row.

### Depth
**Job:** who uses their roster best?

- 🟠 90 rows in one table, and it grows by 10 each week. Show one week, with a
  week picker.
- 🟠 Too much green and red. Use one colour, from light to dark.
- 🟠 On the phone, only days 1–5 are visible. Show total, score per player and
  efficiency first.
- 🟢 Change D1–D7 to Mon–Sun.
- 🟢 The "high" and "low" colour samples in the legend are missing (item 5).
- 💬 Efficiency = score per player ÷ players played, so playing more people
  always lowers it. In week 9 all 10 teams are red. Is this what you want?

### Recap
**Job:** a fun summary to share. This is the strongest page.

- 🟠 The link to other weeks is only at the bottom. Add week arrows at the top.
- 🟠 Final results come last, after 8 videos. Move them under the story.
- 🟢 Some awards have a Hebrew name with an English line, others only English.
  Use one style.
- 🟢 The numbers "8" and "7" on the luck cards need a label, like "beat 8 teams".
- 🟢 Add a "Share to WhatsApp" button.
- 🟢 Show 4 videos, then "show all".

### Draft
**Job:** who drafted well?

- 🟠 Texts say "Finished #3" and "Final rank" in the middle of the season. Use
  "Now #3" and "Rank so far".
- 🟠 "Highest Draft IQ: Dor" is unclear because there are two Dors.
- 🟠 The page is about 10 phone screens. The board and "Every Pick" show the same
  data. Make them two tabs.
- 🟠 On desktop 3 of 10 teams are hidden, with no hint to scroll.
- 🟢 Injured stars get a red "F". Add an injury mark so the grade is fair.

### Draft Prep
- 🟠 No page links to it. Add a tab inside Draft.
- 🟢 After the draft, the big "The draft is done" box is not needed. Start with
  projections against actual results.
- 🟢 The top boxes and the table have different widths.

### Teams
- 🟠 "fake 23" looks like an active team. Move it to a "Past teams" section.
- 🟢 Add this season's rank and record to each card.
- 🟢 Some avatars are cut at the top of the head (Yoav, Yuval).

### Team page
- 🟠 This season is missing: no current rank, roster or next matchup. Add "This
  season" at the top.
- 🟠 The header says 7 seasons, but the history shows 6.
- 🟠 The category chart does not fit a points league. Replace it with points per
  week or points by position.
- 🟠 "Longest win streak" and "lowest score" look equal. Separate good and bad records.
- 🟢 Large empty areas: under the career chart and in the records row.
- 🟢 Head-to-head rows with an emoji push the numbers out of line.

### Trades
- 🟠 Ten equal cards with locks. Remember the owner after the first code, then
  open their page directly.
- 🟠 The code form does not say where to get a code. Add "Lost your code? Ask
  Dor", if that is right.
- 🟢 On desktop the right third of the page is empty.

### Analysis
**Job:** who is really good, and who is lucky?

- 🟠 Too much on one page: 7 phone screens and 8 blocks. Use three tabs:
  Power, Luck, Weekly scores.
- 🟠 The radar with 10 teams together is not readable. Start with my team
  against the league average.
- 🟠 In Team Rankings nearly every number is coloured. Colour only the top and
  bottom 2 in the sorted column.
- 🟠 "Points against" uses bright boxes that pull the eye more than the rankings.
- 🟢 Names overlap in the bubble chart (Yoav, Dor, Ilay).
- 🟢 Explain "luck delta" simply: "wins above expected".

### Moves
- 🔴 Bars show only for the leaders (item 5). The rest look like zero.
- 🟠 The Trades Tracker is the most interesting part, but it is last. Move it up.
- 🟠 "Ahead by 325 pts" compares 3 players with 2. Add the average per game.
- 🟢 "Most Active Managers" can be a simple list, not 10 cards.

### Records
- 🔴 Names are missing on the phone (item 2).
- 🔴 "Highest Score (Week): 3,860" is from week 17 of 2020-21. The middle score
  that week was 3,475, against about 1,570 for the season, so it was a two-week
  matchup. "Biggest Blowout" (+1,252) is from the same week. Split these into
  regular weeks and two-week playoffs. Average per week is affected too.
- 🟠 "Closest Matchup: 0 pt margin" is a tie, but only one team is shown. Show both.
- 🟢 "GOAT" is given to the first row. Explain the rule, or remove it.
- 🟢 Make head-to-head cells open the list of games between the two owners.

### History
- 🟢 The year appears twice on each card, and the champion three times.
- 🟢 All seasons have the same size. Make the last champion big, and older ones
  one line each.
- 🟢 Old teams without a logo show initials. Use the owner's avatar.
- 🟢 The Hall of Shame gives ranks 1–5 to people with an equal "1× last".

### Rules
- 🔴 Wrong scoring rules (item 7). Please check every number here, including
  prizes, playoff weeks and the 100-move limit.
- 🟠 Put the main facts at the top: entry fee, prizes, trade deadline, playoff weeks.
- 🟢 Add links to sections, and limit the text width.

### NBA Live
- 🔴 The games box is wrong (item 6). Home already shows tonight's games, so use
  the same source. If loading fails, say "Could not load games".
- 🟠 Stat leaders do not show which owner has the player. That is what makes this
  page ours.
- 🟢 "EAST Eastern Conference" says the same thing twice.
- 🟢 Six different colours for the stats have no meaning.

### Playoffs pool
- 🟠 The dates (April 14–17 and April 18) are from 2026. Hide them until the NBA
  publishes the 2027 dates.
- 🟠 Seven tabs lead with an empty page. Until April, show last year's podium,
  the scoring rules and a countdown.
- 🟢 The 2026 archive is clean. Showing results as a bracket would be nicer.

---

## 4. Suggested order

1. **Fixes:** the 8 items in section 1.
2. **Base:** colours, text size, names, links between pages, phone bottom bar.
3. **Main pages:** Standings, Home, Matchups, with "my team".
4. **Data pages:** Analysis, Depth, Draft, Moves.
5. **History pages:** Teams, Records, History, Playoffs.

## 5. Decisions (21 Dec 2026)

| Question | Answer | Status |
|---|---|---|
| League rules | From the ESPN league settings | Rules page updated. Prizes and code of conduct are not in ESPN, still to confirm |
| Playoff teams | **8** (round 1 is 2 weeks) | Playoff line in Standings goes after 8th place |
| Name | **Fantasy HQ** | New wordmark, readable on dark |
| "fake 23" | Move to "Past teams" | Done on Teams |
| Depth efficiency | Keep the formula, colour inside each week | Done |
