# Two centuries of learning to read

An interactive data story about the share of the world's adults who can read, from 1820 to the latest year in the data. Made by Tideline Learning Studio for teacher professional development and high school world history classes.

Open `index.html` in a browser. No build step or server needed.

## The story

One line chart stays on screen while 5 steps scroll past:

1. **The starting point.** The 1820 world value as a big number.
2. **The 1800s.** The world line draws itself forward to 1900.
3. **The 1900s to today.** The line continues to 2024, with 3 notes at turning points.
4. **Different starting lines.** India (highlighted) against Mexico and Italy.
5. **Explore.** Learners search for and pick up to 3 countries. Countries with only 1 estimate, or none in the last 20 years before the latest world estimate, are marked in the list and get a note on the chart's limits.

Every chart state has a one-sentence summary (also announced to screen readers) and a Show table button. Hover over or tap a dot to see its exact value; with a keyboard, focus the chart and use the arrow keys.

## Sharing a comparison

Step 5 shows a link to the countries picked, and a Copy link button. The link looks like `index.html?countries=India,Sri%20Lanka,Pakistan#explore`: the first country is highlighted, names are matched without caring about capitals or accents, and anything past 3 is left out. Opening it goes straight to step 5 with those countries picked.

## For teachers

The page ends with a For teachers section: learning goals, a discussion question for each step, a group activity with 4 ready-made comparison links, and links to the worksheet, its answer key and a pilot plan. `worksheet.html` is a printable 4-page student worksheet (one part per page on Letter or A4). `worksheet.html?answers=1` is the same sheet with answers filled in; only the For teachers section links to it. `pilot.html` is a printable pilot plan: what to prepare, a 50-minute lesson outline, what to watch for, an exit ticket and questions for afterwards. All three read their numbers from the same data file as the story.

## Files

| File | What it is |
| --- | --- |
| `index.html`, `story.css`, `story.js` | The story. Plain SVG and JavaScript, no libraries. |
| `worksheet.html`, `worksheet.css`, `worksheet.js` | The printable student worksheet and answer key. |
| `pilot.html` | The pilot plan for teachers. Shares `worksheet.css`. |
| `literacy-core.js` | Shared by both pages: reads the data, formats values and fills the number spans. |
| `data/` | The CSV, the raw Our World in Data download and a note on source and license. See `data/README.md`. |
| `docs/number-sources.md` | Every number shown on the page and the CSV line it comes from. Generated. |
| `tokens.css`, `components.css`, `CLAUDE.md`, `scripts/check.cjs`, `assets/`, favicons | Copied from the Tideline brand kit. |

## Scripts

```bash
node scripts/build-data.cjs        # rebuild data/literacy.csv and data/literacy.js from data/raw/
node scripts/fill-numbers.cjs      # write CSV values into the number spans in all 3 pages
node scripts/check.cjs index.html worksheet.html pilot.html  # Tideline brand check: contrast, controls, phone width, tokens
node scripts/verify-numbers.cjs    # every number on both pages matches the CSV; writes docs/number-sources.md
```

The checks need Playwright and Chromium.

## Data and license

Data: Our World in Data, licensed under CC BY 4.0. See `data/README.md` for sources, cautions and how the CSV was built.
