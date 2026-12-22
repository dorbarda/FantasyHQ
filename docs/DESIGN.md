# Fantasy HQ design: "Steel sticker album"

- **Colours:** white-teal page, deep teal bars, white cards. Mustard = winning / favourite, soft teal = losing / underdog. On a matchup, mustard follows the win odds, not the live score. Tokens: `app/globals.css` (light and dark). On the Draft page: mustard = did better than the pick, teal = did worse. Moves: mustard = better side of a trade, teal = worse; pickup counts have no colour.
- **Font:** Inter, with Heebo for Hebrew. Nothing heavier than 800.
- **Stickers** (`.sticker`, `components/Portrait.tsx`): people and big moments.
- **Sheets** (`.sheet`, `.sheet-head`): dense lists and tables.
- **Depth colours:** one hue, compares teams within the same week.
- **Text:** do not use mustard or `*-bright` colours for text on white.
- **Menu:** top bar on desktop, five tabs on the phone.
