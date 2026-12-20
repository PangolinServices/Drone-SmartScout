# Milestone 2 · Walking and light

The local mapped pilot answers two different questions: **Can I get there and back?** and **Will it be daylight while I film?** The nine original examples remain simulated. Nothing here is a site survey or a flight clearance.

## Part 1 · Walking, access and return

- Add a local Kraków pilot with a small attributed pedestrian network. Keep the illustrated atlas schematic. Derive metres and walking estimates from mapped paths only after confirmation.
- Check every start-to-stop route independently, then budget only the legs actually walked, including transfers and a separate return unless explicitly one-way. Identify the endpoint. Protect setup, filming and contingency.
- Show the source and age of access reports. Allow a scout to record observed walking times and compare them with estimates. Block closed or private paths and hard overruns. Missing or stale access requires another check. Preserve evidence in saved and printable guides.
- Exercise the five-minute boundary, barriers, a slow return, one-way travel, unavailable evidence, revisions, offline reopening and unchanged fixture behaviour.

The original walking replay uses 19 December 2026. All scout reports used in tests are synthetic. Geometry alone cannot certify access or a sightline.

## Part 2 · Daylight and artwork

The mapped Kraków pilot calculates civil dawn, sunrise, sunset and civil dusk for the selected date and **Europe/Warsaw**. Arrival, setup and filming have separate times. The schedule shows when the return ends, what time remains in reserve, and the deadline. The nine illustrative scenarios have not been turned into live forecasts.

The calculation uses an unobstructed horizon. Daylight does not mean direct sun on a wall. Local shade, weather, the condition of a footpath and the position of a camera are separate questions; check them on location. An elapsed or saved plan is a record of what was calculated, not fresh evidence.

Square, Shutters, Arch and Skyline now share an original Design B illustration set across the atlas, comparison cards and storyboards. Read the [art and data credits](../CREDITS.md). Physical trials in Kraków and Krynica Morska remain Milestone 4.

## Try the walking pilot locally

Open [Kraków · mapped walks](http://localhost:5173/?demo=mapped) after starting the development server. Select A, confirm it and expand the route report. For a **synthetic test**, mark all paths open at 07:55 and recheck. The default 08:00 departure gives a 40-minute outing. Try a nine-minute return to see the 46-minute rejection. Try a seven-minute transfer instead to see the independent walking limit fail. Edit the brief to select one-way travel.

![The mapped pilot shows timing at both stops, return, reserve, and the difference between sunlight potential and an unknown local shadow.](screenshots/daylight.jpg)

The fixed start is the west end of a mapped passage across the square. A goes to Szewska and along it, B crosses the passage, and C heads southwest. These are three preselected paths, not a citywide routing service. The route snapshot was downloaded on 20 December, one day after the replay date. It cannot prove historical access. [Map sources and versions](../CREDITS.md#pedestrian-data) are separate from scout reports.

Only the mapped Kraków replay accepts these computed solar results. Krynica Morska is a calculation cross-check, not a second mapped walking pilot. No live weather, shadow model or routing service is called.

The pilot assumes 60 metres per minute and a report no more than 60 minutes old at departure. Both are provisional settings for testing. The scout reports on the entire route including viewpoints and any return. Individual timed walks are optional. A slower observation increases the allowance. Shared outbound sections carry delays into the independent limit check before rounding. A slower direct observation adds only the shortfall to the itinerary. Return estimates use the reversed pedestrian geometry with their own time observation. No location or report is sent to a service.

### Daylight cross-check

The offline model follows [NOAA’s published calculation details](https://gml.noaa.gov/grad/solcalc/calcdetails.html). Civil twilight uses a solar centre 6° below the horizon; sunrise and sunset use 0.833° below it. The [reference tests](../tests/daylight.test.ts) compare all four events to independent U.S. Naval Observatory ephemerides, not to photographs or measurements in the street.

For 19 December 2026, the reference gives **07:35 sunrise / 15:39 sunset in Kraków**, and **08:00 / 15:18 in Krynica Morska**. See the [Kraków reference](https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-19&coords=50.062,19.937&tz=1) and [coastal reference](https://aa.usno.navy.mil/api/rstt/oneday?date=2026-12-19&coords=54.380,19.450&tz=1), retrieved 20 December 2026. Six city/date cases cover winter, summer and both Warsaw clock changes, using the local UTC offset at each event. The two-minute comparison tolerance concerns model agreement, not the time direct light reaches a particular building.

### Snapshot cross-check

The five way versions and coordinate lists matched the source XML. The three routes share the same starting node. Both Szewska joins use matching node IDs. An independent great-circle calculation on the original node sequences gave the following distances.

| Route | Source distance | App display | Estimated outbound time |
| --- | ---: | ---: | ---: |
| A · Start to stop 1 | 63.90 m | 64 m | 2 min |
| A · Stop 1 to stop 2 | 109.92 m | 110 m | 2 min |
| A · Start to stop 2 | 173.83 m | 174 m | 3 min |
| B · Passage | 35.74 m | 36 m | 1 min |
| C · Southwest | 107.06 m | 107 m | 2 min |

The two timed legs in A round up individually because filming interrupts the walk. The uninterrupted approach rounds once. These checks verify map geometry and arithmetic only. Access reports and elapsed times used in the automated tests were synthetic.
