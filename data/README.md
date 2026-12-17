# Data: adult literacy rates, 1820 on

**Source:** Our World in Data, [Literacy](https://ourworldindata.org/literacy). Licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit: *Our World in Data*. Data that Our World in Data took from other providers also stays under those providers' terms (see the source lists below).

**Where it was downloaded from:** ourworldindata.org could not be reached from the build environment, so both files come from Our World in Data's own public GitHub repository [owid/owid-datasets](https://github.com/owid/owid-datasets) (commit `6155d4c`, April 2025). That repository is archived, so this is an older release of the data than the live charts on ourworldindata.org: the world series ends in 2016 and the country series in 2015.

| File | What it is | OWID dataset |
| --- | --- | --- |
| `raw/owid-global-literacy-since-1800.csv` | World share of adults (15+) who are literate, 1800 to 2016. Unchanged copy. | *Global literacy since 1800 (OWID based on OECD & UNESCO (2019))*. 1820 to 1940: OECD (2014) *How Was Life?*. 1950 to 1970: UNESCO (1972). 1980 to 2000: Carr-Hill and Pessoa (2008) and UNESCO Institute for Statistics (2013). 2012 to 2016: UNESCO Institute for Statistics. OWID copied the 1820 value to 1800. |
| `raw/owid-cross-country-literacy-rates.csv` | Literacy rate by country, 1475 to 2015. Unchanged copy. | *Cross-country literacy rates: World Bank, CIA World Factbook, and other sources*. Based on World Bank WDI (UNESCO Institute for Statistics), extended with the CIA World Factbook, Broadberry and O'Rourke (2010) for 1820 and 1870, the US National Center for Education Statistics, OxLAD for Latin America, and Buringh and Van Zanden (2009) before 1800. |
| `literacy.csv` | The file the page uses. Built by `node scripts/build-data.cjs`. | Both of the above |
| `literacy.js` | The same rows wrapped in a script, so the page works when opened from disk. Generated. | |

## How `literacy.csv` is built

- Columns: `entity, year, literacy_rate_pct, series (world or country), source_file`. Values are copied exactly, with no rounding.
- Rows from 1820 on only. The world file's 1800 row is a copy of 1820, and the country file's pre-1800 rows are 50- to 100-year period estimates.
- The country file's own `World` rows are left out (they disagree with the dedicated world series, for example 36% in 1950 against 56%), as are World Bank regional and income-group aggregates such as *Sub-Saharan Africa* or *Low income*. That leaves 217 countries and territories.

## Cautions for teachers

- Sources use the same idea of literacy (can read and write, age 15+), but they measure it differently and don't always agree. Small changes from year to year may be noise.
- The world series changes source in 1950, which may explain part of the jump from 1940 to 1950.
- Many countries have only a few estimates, sometimes decades apart. The chart joins estimates more than 20 years apart with a dashed line.
