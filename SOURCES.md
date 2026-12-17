# The Run-In v1.3.1 • data and reuse audit

Checked on 17 December 2026, UK time. The release is local. No service has been provisioned. The private source archive retains the original audit in SOURCES-v1.3.md.

## What was verified

The workspace sources matched all 12 entries in the v1.3 source ZIP byte for byte before development. All 12 original tests passed. A fresh Firefox import through the MediaWiki Action API returned the same scores, standings and deduction in all three divisions. Every score was reconciled to the results grid and the club totals. This checks two representations on the same page. They can share errors or lag behind real results. The second comparison covers OpenFootball finals where available. There is no independent official all-division feed.

| Division | Results through | Checked on 17 Dec, GMT | Played games | Remaining | Usable dates | Undated | Postponed | Conflict |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Championship | 13 Dec | 21:03:55 | 252 | 300 | 300 | 0 | 0 | 0 |
| League One | 15 Dec | 21:03:57 | 219 | 333 | 187 | 137 | 6 | 3 |
| League Two | 15 Dec | 21:03:58 | 226 | 326 | 184 | 141 | 0 | 1 |

All 697 completed games and 959 remaining pairings are included. The calendar shows 671 usable provisional dates. Of the remaining 288, 278 lack accepted dates, six are explicitly postponed and four have inconsistent reports. Recheck dates with clubs before travel. No date is inferred from another round or from the opponent pattern. Dates do not affect simulation order.

The table check covers all 72 clubs, each with P, W, D, L, GF, GA, GD and points. Southampton earned 36 points and has 32 after one four-point deduction. The simulator starts with 32. No other adjustment was present. The check requires the exact difference and an explicit matching sanction note on import. An amended result, a reduced sanction or an unexplained adjustment stops that results stream for human review against the [EFL decisions register](https://www.efl.com/governance/judgments-and-decisions/). Source consistency cannot establish that a sanction is legally final.

## Sources and conditions

- **Results, current tables, reported player leaders and deductions** come from Wikipedia contributors. The captured [Championship](https://en.wikipedia.org/w/index.php?oldid=1391927001), [League One](https://en.wikipedia.org/w/index.php?oldid=1391754272) and [League Two](https://en.wikipedia.org/w/index.php?oldid=1391753656) revisions identify the underlying articles and their histories. Normalisation includes team aliases, dates, scores, player keys, adjustment amounts and derived statistics. Adapted Wikipedia contributions are made available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) without warranty. Retain attribution, licence, revision links and a description of changes with redistributed data. See the [Wikimedia terms](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use) and [API usage guidelines](https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines). Requests identify The Run-In, have timeouts and use no login. Third-party material and third-party rights need their own review.
- **Full schedules and a supplementary score check** use [OpenFootball JSON](https://github.com/openfootball/football.json) and its [England source](https://github.com/openfootball/england). The project dedicates its data to the public domain. Daily JSON generation does not ensure a daily edit of the volunteer source. The 2026–27 en.2.json file passed the 552-pair test. Both en.3.json and en.4.json returned HTTP 404 during the live check. A conflicting final score is never silently substituted. Late or missing scores cannot establish a complete league table, so this source is never used alone to advance a results cutoff.
- **Partial fixture dates** come from numbered regular-season match rows on Wikipedia club season pages under the same CC BY-SA terms. See [Cambridge United](https://en.wikipedia.org/w/index.php?oldid=1391640443) and [Luton Town](https://en.wikipedia.org/w/index.php?oldid=1391476676) for examples. The second live sweep checked 48 pages between 21:06 and 21:08 GMT. It yielded 23 League One lists and 22 League Two lists. Reading, Newport County and Oldham had no accepted list. A club can still gain dates from opponents. Two out-of-season rows from Luton and Grimsby were isolated. No year was silently changed. If a date and a postponement disagree, the date is withheld. An expired date is overdue, never automatically classified as postponed or played. A missing row alone cannot prove cancellation.
- **Provenance** is regenerated in `exports/sources.json` with links to every accepted club revision and the relevant results and player pages. `exports/fixtures.json` records supporting clubs, dates, timestamps, conflicts and detected changes. Keep these alongside exports. The current site disclosure links the selected club's supporting pages. The source repository and current data use no EFL logos or scraped EFL pages. The [EFL terms](https://www.efl.com/terms-of-use/) restrict extraction and redistribution of site material. The open-source checks do not grant a licence to republish third-party material.

## Player data and alternatives

The private preview retains 785 goal records and 100 keeper records from the supplied December 2026 sample. An exact collection timestamp was unavailable. Minutes passed plausibility and duplication checks only. Leicester and Leyton Orient each had one fewer credited keeper clean sheet than team clean sheets in the original sample. Individual credits are not inferred from the team total.

Live scorer lists contained 14, 14 and 12 entries respectively. Live keeper lists contained nine, none and nine. Only listed players receive updated totals. A player leaving a list retains the last known credit. Older rates and playing time remain anchored to their original sample until a replacement is supplied. A new leader without minutes appears among reported leaders. The player panels can lag, especially for transfers and players outside the lists.

[FotMob](https://www.fotmob.com/) prohibits systematic automated collection. There is no FotMob scraper. Redistribution permission for the supplied sample has not been established. **Keep the complete ZIP and preview private.** The staging command removes that sample from both the shared runner and the public website variant. Public staging therefore has reported leaders only until a cleared player feed is supplied. Confirm rights for display, public archive, derived forecasts, retention after cancellation and social graphics before using any licensed supplier.

| Candidate | Finding and decision |
| --- | --- |
| [football-data.org](https://www.football-data.org/coverage) | The free list includes the Championship, with no League One or League Two shown in that tier. A token and separate coverage checks are needed. |
| [Football-Data.co.uk](https://www.football-data.co.uk/downloadm.php) | Available CSV files are useful for research. No public redistribution and indefinite archive permission was verified for this use. No automated import. |
| [Sportmonks](https://www.sportmonks.com/football-api/plans-pricing/) | A candidate for minutes and detailed stats. Advertised entry pricing starts at €29/month. Confirm all three leagues, current seasons, player statistics, keeper attribution and reuse terms in writing before trial or purchase. |
| [API-Football](https://www.api-football.com/terms) | A possible keyed supplier. Its terms leave third-party permissions to the user. No subscription or account was created. |
| [Football Web Pages](https://www.footballwebpages.co.uk/api) | Its free offer is for official non-league club sites. It requires a key. |

No complete, openly reusable, no-key minutes feed was verified. The JSON adapter described in DEPLOYMENT.md is a route for an authorised supplier or team-maintained data. Source access, a pricing plan or a boolean flag in JSON cannot establish redistribution rights.

## Update policy

| Category | Implemented mechanism | Dependency |
| --- | --- | --- |
| Results, table, team clean sheets, remaining opponents | Automatic validation and derivation at each successful import | Matching grid and table, consistent cutoffs and all 24 clubs |
| Deductions | Automatic for explicit additions and increases | Review for reversals, overturned decisions and wording changes |
| Dates | Complete source preferred, club fallback partial | Published, non-conflicting date required |
| Goals and keeper credits | Partial, per published leaderboard | League One keeper list absent at audit |
| Player minutes and full totals | Static private baseline or optional validated feed | Cleared source and field mapping needed |
| Forecast and movement archive | Automatic with the central updater | Schedule and remote storage still to be activated |
| Season rollover, corrections and backups | Operator review | Reviewed season definition, preservation of old stores |

Standalone browser checks are due on opening and every six hours while visible. A timer checks every 30 minutes. Failed checks can retry on the next cycle. Selected-club lookups cache for 12 hours. A configured shared reader checks one JSON dataset every 30 minutes while visible. No browser can write history. The proposed central schedule checks at 05:23, 11:23, 16:23, 19:23 and 22:23 UTC. Accepted partial club pages are rechecked after 23 hours. The template is inactive here.

Freshness describes successful checks, not proof a source has reported every recent game. Results and leaders become stale after 12 hours, calendars and licensed player receipts after 36. Results are also flagged for an overdue fixture or a cutoff older than eight days during the season. No successful receipt means unavailable. Static minutes carry a month label only. A failed request never advances a category's successful check time.
