<p align="center">
  <img src="static/mark.svg" width="56" alt="">
</p>
<h1 align="center">Drone SmartScout</h1>
<p align="center">
  Plan a short film around the time you have.<br>
  <sub>by Pangolin Services · Created by Marcin Zaranski</sub>
</p>
<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#one-morning-in-kraków">Kraków walkthrough</a> ·
  <a href="docs/examples.md">Nine demos</a> ·
  <a href="CONTRIBUTING.md">Contribute</a>
</p>

![A Kraków filming brief beside an illustrated map of Rynek Główny](docs/screenshots/explore.jpg)

You have 45 minutes before the shops open. Every shot needs to be within
a five-minute walk of the square. Do you wait for light on the shutters
or look for the skyline in a puddle?

Drone SmartScout helps filmmakers compare ideas, preview the cuts and
take a shot list into the field. A phone or camera is enough.

The nine examples use simulated walks, weather and light. For a different
kind of check, the [mapped Kraków pilot](docs/milestone-2.md) combines
three mapped pedestrian routes with a calculation of when the sun is up.
It cannot tell whether a shutter is in shadow or a passage is open.
Aerial ideas are studies only: the app neither controls a drone nor grants
permission to fly.

## Quick start

With Node.js 22.17 or newer and npm 10.9, run the following in a terminal.
No account, API key or external map service is needed.

```sh
git clone https://github.com/PangolinServices/Drone-SmartScout.git
cd Drone-SmartScout
npm ci
npm run dev
```

Open [the Kraków example](http://localhost:5173/?demo=krakow). If Vite
prints a different port, use that address and choose **Try this example**.

To try the mapped pilot, open [Kraków · mapped walks](http://localhost:5173/?demo=mapped). Select **A** and analyse it. Before you choose that outing, it needs a dated access report. The [walkthrough](docs/milestone-2.md#try-the-walking-pilot-locally) uses a clearly marked synthetic report.

For a quieter example, open [Krynica Morska · mapped walk](http://localhost:5173/?demo=coast). The [Wejście 24 walk](docs/coastal-walk.md) has two edits: follow the paved approach onto sand, or stay on paving if the sand section is unsuitable. Each needs its own scout report.

## Start somewhere else

From Explore, select **Choose a worldwide location**. Place a start and subject on
the world overview, enter their coordinates, or search the offline city index.
Only the bundled walks have mapped pedestrian evidence. If you have a GPX recording
of your own walk, choose **Import a walking track** to inspect its shape and distance
without uploading it. Otherwise, SmartScout shows a rough allowance, not directions. The [world location study](docs/worldwide.md)
does not produce a field guide or check airspace. You can compare two
15-second diagrams for an everyday subject, but they are composition ideas,
not pictures of the site. No live routing, aviation or access feed is connected.
Optional AI estimates use only a browser model already installed on your
device. The app does not download one.

![An offline Nairobi study showing a rough estimate, not mapped walking directions](docs/screenshots/world-study.jpg)

[Compare the two schematic treatments](docs/screenshots/world-schematic.jpg) from the same offline study.

## English and Polish

English is the default. Choose **Polski** for the [built-in planner](docs/brief-language.md),
including compare, previews, field guides, saved plans and print. The [World
atlas](docs/world-language.md) is also available in Polish. The planner can
suggest fields from a short list of Polish and English ground-planning phrases
and asks before applying them. It does not interpret general prompts or translate
private notes or external sources. Switching languages does not change the route,
time zone, restrictions or saved guide.

[Zacznij tutaj: pierwszy plan po polsku](docs/ZACZNIJ-TUTAJ.pl.md).

See the [Polish brief](docs/screenshots/curated-brief-pl.jpg) and
[comparison](docs/screenshots/curated-compare-pl.jpg) from the built-in Kraków
example. These captures use the simulated demo, not a scout report.
[Read the browser validation results](docs/english-polish-validation.md).


## One morning in Kraków

Select **Find shots**, check **A** and **C**, then press **Analyse & compare (2)**.
A works even if the paving is dry. C starts in a reflection and can use a
shop window instead. Each idea is a separate outing.

<p align="center">
  <img src="docs/screenshots/compare.jpg" width="31%" alt="Compare two ideas and see the recommended shutter scene">
  <img src="docs/screenshots/sample.jpg" width="31%" alt="The illustrated street reveal at eight seconds with its storyboard and shot list">
  <img src="docs/screenshots/field.jpg" width="31%" alt="The field guide for shot two with 40 minutes remaining">
</p>

### Before the shutters lift

Play **A**. The first shot lasts four seconds in the edit. The guide asks
you to record eight, leaving room to trim the take.

| In the edit | Where to stand | What to film |
| --- | --- | --- |
| 0–4 s | Facing the shopfront | Hold on the latch. Cut on the glint. |
| 4–10 s | Same spot | Keep the shutter on the left as the street comes into view. |
| 10–15 s | Looking down the street | Match the roofline and hold the brighter end of the street still. |

The outing allows 12 minutes for walking, 3 for setup, 25 for filming and
5 in reserve. Try [the barrier example](docs/examples.md#walking-and-weather)
to see why the same 45-minute plan can still fail the walking limit.

## Take the guide offline

Stop the development server and run the production preview. The service
worker runs in production builds on localhost or HTTPS.

```sh
npm run build
npm run preview
```

1. Open [the production preview](http://localhost:4173/?demo=krakow) and choose a plan.
2. Select **Save on this device** and wait for the offline cache confirmation.
3. Disconnect, reload the same address and open **Saved**. The sample and checklist use separate clocks.

Anyone using that browser profile can reopen saved briefs, notes and
progress. Delete them under **Saved**. Browsers can evict local data, so
use **Print guide** for a field copy. After an update, close all SmartScout tabs
and installed-app windows, then reopen. This lets the new offline version
replace the previous one.

## Field validation

The [two-site test card](docs/field-validation/M4-two-site-test-card.md) and
[dry browser evidence](docs/field-validation/M4-dry-compatibility.md) separate
simulated checks from real field observations. Physical device, field and
novice testing are still pending.

## How it works

The [brief](src/lib/brief.ts) keeps prompt and form edits together.
The [planner](src/lib/planner.ts) checks only the one to three confirmed
ideas. It checks the walk to each stop separately from the whole outing.
The [shot sheet](src/lib/shots.ts) supplies both the written guide and
the [timed SVG frames](src/lib/frames.ts). Pressing Play starts no new
planning work.

Built with SvelteKit and TypeScript. [Run the tests](CONTRIBUTING.md#local-checks)
or [explore all nine scenarios](docs/examples.md).

## Contribute a filming problem

What shot did you nearly miss because of a detour, a closing gate or a
change in the light? [Suggest a scenario](https://github.com/PangolinServices/Drone-SmartScout/issues/new?template=filming-scenario.md)
using a public landmark and the time you had.

[Contribution guide](CONTRIBUTING.md) · [Report a security issue](SECURITY.md)

## License

Original code © 2026 Marcin Zaranski, released under the [MIT license](LICENSE).
Project artwork and screenshots are **all rights reserved**. Fonts and map
data are separate from the code license. See [Credits](CREDITS.md).
