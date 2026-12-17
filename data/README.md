# Data: adult literacy rates, 1820 to 2024

**Source:** Our World in Data, [Literate and illiterate world population](https://ourworldindata.org/grapher/literate-and-illiterate-world-population) (indicator "Literate", last updated 12 May 2026). Citation: *UNESCO (1957) and other sources, with major processing by Our World in Data*. Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Data that Our World in Data took from other providers also stays under those providers' terms.

Downloaded from ourworldindata.org on 17 December 2026 (chart CSV download, full data).

| File | What it is |
| --- | --- |
| `raw/owid-literate-and-illiterate-world-population.csv` | Unchanged download. Columns: Entity, Code, Year, Illiterate, Literate. World and 240+ countries, territories and aggregates, 1475 to 2024. |
| `raw/owid-literate-and-illiterate-world-population.metadata.json` | Unchanged metadata: definitions, sources and processing notes. |
| `literacy.csv` | The file the page uses. Built by `node scripts/build-data.cjs`. |
| `literacy.js` | The same rows wrapped in a script, so the page works when opened from disk. Generated. |

## Sources inside the dataset (from OWID's processing notes)

- **1820 to 1970, world estimates:** OECD (2014), *How Was Life? Global Well-being since 1820*.
- **1900 to 1950, countries:** UNESCO (1953), *Progress of literacy in various countries*. 26 countries with different definitions and age limits.
- **1950, countries:** UNESCO (1957), *World Illiteracy at Mid-Century*, the first worldwide assessment. Reported as ranges; OWID uses the midpoint (for example, 10 to 20% becomes 15%).
- **1970 to today:** UNESCO Institute for Statistics. A person counts as literate if they can read and write a short, simple sentence about everyday life. Adults are 15 and over.
- **Before 1800:** Buringh and Van Zanden (2009), for 10 European countries. Not used here.

## How `literacy.csv` is built

- Columns: `entity, year, literacy_rate_pct, series (world or country)`. Values are the "Literate" column, copied exactly with no rounding.
- Rows from 1820 on only.
- Regional (SDG) and income-group aggregates are left out. Historical states such as the USSR and Yugoslavia stay in. That leaves 230 countries and territories.

## Cautions for teachers

- Definitions of literacy changed over time and between countries. Early records often counted anyone who could sign their name. OWID says to compare historical and modern figures with caution.
- The world line falls from 42% in 1940 to 36% in 1950. That dip may come from changes in counting rather than a real fall.
- Many countries have only a few estimates, sometimes decades apart, and recent survey estimates can jump from year to year (India: 81.7% in 2023, 78.2% in 2024). The chart joins estimates more than 20 years apart with a dashed line.

## Earlier version

The first build of this page used OWID's archived GitHub repository [owid/owid-datasets](https://github.com/owid/owid-datasets), because ourworldindata.org couldn't be reached at the time. That older release ended in 2016 and put the 1950 world figure at 56%. It was replaced with this current download; it is still in the git history.
