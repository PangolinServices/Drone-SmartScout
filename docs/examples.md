# Nine ways to try Drone SmartScout

Start the [local app](../README.md#quick-start) and open **Sample data**.
Each link below assumes Vite is listening on port 5173. For a different
port, choose the named example from the menu.

All examples use 19 December 2026 in Europe/Warsaw. The demo starts at
08:00 with simulated light and weather from 07:55. Walks and sightlines
are invented for testing. The illustrated map is schematic.

## Selection and playback

| Example | What to try |
| --- | --- |
| [Kraków at first light](http://localhost:5173/?demo=krakow) | Check A and C. Open **Demo trace** before confirming, then after playback. Each selected idea should appear once per stage. B should never appear. |
| [Four ideas](http://localhost:5173/?demo=four) | Select three ideas, sort by walking time and remove one. The fourth choice becomes available without changing its letter. |
| [Sample retry](http://localhost:5173/?demo=retry) | Select B. Read its shot list while the sample is unavailable. **Retry sample** repeats only the render. |
| [30-second edit](http://localhost:5173/?demo=long) | The arch film has four shots. The sample covers three excerpts in 15 seconds. Shot four appears only in the full guide. |

Choose B in Kraków and try **Make it quieter**. Confirm the new crop
with **Reanalyse this idea**. Other completed ideas keep their results.

## Walking and weather

| Example | What to try |
| --- | --- |
| [Walking barrier](http://localhost:5173/?demo=barrier) | A still takes 45 minutes overall, but stop 2 is six minutes from the start. The five-minute limit rules it out. |
| [Dry paving](http://localhost:5173/?demo=dry) | Play C. A window replaces the puddle and the reflection cuts to the real roofline. |

## Aerial studies

The red sail is in a fictional field. No aircraft is connected. All checks
are simulated and official review stays unresolved.

| Example | What to try |
| --- | --- |
| [Red sail](http://localhost:5173/?demo=sail) | Open **Review inputs** and enter an 11-minute window. The 12-minute block fails. Accept a ground ending and confirm again to review the shorter study. |
| [Generic drone](http://localhost:5173/?demo=generic) | Open the manual shot list. Battery duration is unknown and no model-specific moves are assumed. |
| [Prohibited area](http://localhost:5173/?demo=blocked) | The aerial version is blocked. Accept the ground brief, select S again and analyse it before choosing the outing. |

## Reset and recovery

**Sample data → Reset demo** restores the starting brief without deleting
saved snapshots. On the selection screen, **Demo controls** can delay a
result or fail one route check. Cancel an analysis or retry one item to see
what happens to the others.

The prompt recognises the supplied wording and a limited set of places,
times and preferences. Use the form to correct the interpretation. New
wording can be kept as notes, but the prototype cannot scout a new place.
