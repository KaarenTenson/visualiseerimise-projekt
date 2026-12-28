# CVI: Dominions 6 dashboard

Status: first draft. Everything here can change; open choices are at the end.

## 1. Idea

**A war chronicle on a map table.** The dashboard tells how a finished game was won, turn by turn. It should feel like ink on parchment, but read like a modern chart.

- **Calm:** the data is the decoration.
- **Old, not fake-old:** the mood comes from colour and headings, not from scroll images or burnt edges.
- **Clear:** someone who has never played should see who is ahead.

## 2. Name and logo

- Working name: **Dominions 6 Chronicle**
- Logo: the name in the heading font. No symbol yet.
- Do not use the official game logo or artwork without checking permission.

## 3. Colour

### Base

| | Role | Colour | Used for |
|---|---|---|---|
| ![#F3EAD7](cvi-colours/F3EAD7.svg) | Parchment | `#F3EAD7` | Page background |
| ![#FBF6EA](cvi-colours/FBF6EA.svg) | Light parchment | `#FBF6EA` | Cards and charts |
| ![#2B2118](cvi-colours/2B2118.svg) | Ink | `#2B2118` | Main text |
| ![#6B5A48](cvi-colours/6B5A48.svg) | Faded ink | `#6B5A48` | Labels, axes, notes |
| ![#D8C9AC](cvi-colours/D8C9AC.svg) | Line | `#D8C9AC` | Borders and gridlines |
| ![#8C2F1B](cvi-colours/8C2F1B.svg) | Seal red | `#8C2F1B` | Links, buttons, selected item |

### Teams

| | Team | Colour |
|---|---|---|
| ![#1F5C99](cvi-colours/1F5C99.svg) | Team 1 | Blue `#1F5C99` |
| ![#B5482A](cvi-colours/B5482A.svg) | Team 2 | Rust `#B5482A` |

### Rules

- A team keeps its colour everywhere, even when the ranking changes.
- A nation uses its team's colour and is told apart by its name, not by a colour of its own.
- To compare nations, highlight one and turn the rest grey, or give each nation its own small chart.
- Seal red is close to rust, so never use it inside a chart.
- Never show meaning by colour alone. Add a name, icon or label.

## 4. Type

| Use | Font | Size |
|---|---|---|
| Page title | Cinzel, bold | 32 px |
| Section heading | Cinzel, bold | 20 px |
| Text and tables | Source Sans 3 | 16 px |
| Chart labels and notes | Source Sans 3 | 13 px |
| Big numbers | Source Sans 3, semibold | 32 px |

- Cinzel is for headings only.
- Numbers in tables line up on the right and use equal-width digits.

## 5. Layout

- One column, at most 1100 px wide, with cards inside it.
- Spacing in steps of 8 px: 8, 16, 24, 32.
- Cards: light parchment, 1 px line, 4 px corners, no shadow.
- On a phone, everything stacks into one column.

Order on the page:

1. **Title:** game name, turn and version
2. **Key numbers:** turns, nations still in, leading team, thrones held
3. **Main chart:** the two teams over time
4. **Nations:** one small chart each
5. **Table:** final standings

## 6. Charts

| Question | Data | Chart |
|---|---|---|
| Who was ahead, and when? | Provinces, income, research, army size | Line chart, one line per team |
| How did each nation do? | The same stats per nation | Eight small line charts with the same scale |
| Who held the thrones? | Thrones per turn | Step line |
| How did it end? | Values at the last turn | Table or bars |

- Show one stat at a time. Never put two different scales in one chart.
- Lines are 2 px, gridlines 1 px. Bars start at zero.
- Write the team name at the end of its line.
- Hovering shows the turn and the exact values.
- Mark important events on the chart, such as "Hinnom out, turn 16".

## 7. Icons

- Simple one-colour line icons in ink, 20 px, always with a text label.
- Start with four: province, throne, army, research.

## 8. Words

- Short, factual sentences: "Hinnom was eliminated after turn 16."
- Use the game's own terms, and explain the harder ones on hover (dominion, ascension points).
- Chart titles say what happened: "Team 2 held more land, Team 1 held the thrones."

## 9. The data

Source: <https://results.kaarentenson.win/history/2>. Only the data is used, not the look.

- Game "aeglane", Dominions 6 v6.38, 36 turns
- 2 teams of 4 nations, 185 provinces, 7 thrones
- Team 1 ("Team Ubar" in the data): Ubar, C'tis, Abysia, Hinnom
- Team 2 ("Team Muspelheim" in the data): Muspelheim, Ur, Helheim, Fomoria
- Stats per turn: provinces, forts, income, gem income, blood slave income, research, dominion, army size, ascension points and thrones

| At turn 36 | Team 1 | Team 2 |
|---|---|---|
| Thrones | 6 | 0 |
| Ascension points | 8 | 0 |
| Provinces | 45 | 57 |
| Income | 6357 | 5158 |
| Army size | 1140 | 1257 |

**Possible main story:** Team 2 ended with more land and a bigger army, but Team 1 held six of the seven thrones.

## 10. To think through

- [ ] Is parchment the right mood, or should it be dark and more magical?
- [ ] Who is it for: the players, or people who do not know the game?
- [ ] Is the thrones story the main story?
- [ ] Is it for this one game, or should it work for others? Others may have more teams, or none, and need more colours.
- [ ] Should nations have their own symbols?
- [ ] English or Estonian?
- [ ] Is the name right?
