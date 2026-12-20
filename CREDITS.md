# Drone SmartScout credits

Created by Marcin Zaranski, Pangolin Services.

The original project code is licensed under [MIT](LICENSE). That grant
excludes illustrations, logos, fonts and map data, including artwork
embedded in source files. Third-party materials retain their own licenses.

## Illustrated atlas

Project artwork and screenshots © 2026 Marcin Zaranski. All rights reserved.

The six WebP plates in `static/art/atlas-v2/` are original Design B
illustrations. Their vector geometry was drawn for this project, without
external imagery, map tiles or fonts. The [artwork notes, sources and export
instructions](docs/artwork/README.md) identify each plate. Atlas shapes,
framing and illustrated light are not geographic or daylight evidence.

The folded-map mark and the field/sail illustrations are local SVG work.
The images in `docs/screenshots/` show the running app with example data.
The MIT code license does not grant permission to redistribute artwork
or screenshots, including the original vector artwork source.

The app requests installed system fonts, including Avenir Next, Helvetica
Neue and Menlo where available. No fonts, map tiles or flight records are bundled.

## Pedestrian data

[rynek.json](src/lib/rynek.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
The [source extract](https://api.openstreetmap.org/api/0.6/map?bbox=19.9338,50.0604,19.9406,50.0639)
was retrieved on 20 December 2026. The JSON contains five pedestrian ways
with their original IDs, versions and ordered WGS84 coordinates. Other
features, tags and contributor metadata were omitted. The pilot uses
ways 237397734 v17, 23257190 v37, 1527224198 v5, 337145503 v6 and
1427294724 v3. Walking times, proposed subjects and access reports are
separate from these map data.

[wejscie24.json](src/lib/wejscie24.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The bounded [Krynica Morska extract](https://api.openstreetmap.org/api/0.6/map?bbox=19.425,54.380,19.462,54.395) was retrieved on 20 December 2026. The distributed JSON includes the two complete ways, [25941601 v15](https://www.openstreetmap.org/way/25941601/history/15) and [972505809 v1](https://www.openstreetmap.org/way/972505809/history/1), with ordered node IDs, coordinates, node revisions and original map tags. Contributor metadata, unrelated features and changeset identifiers are not redistributed. The two paths meet at node 282972626. The route descriptions, assumed walking paces and creative framing are not map facts.

The coastal storyboard in `static/art/atlas-v2/Coast.svg` is original project illustration, not a map, photograph, survey or documented view; the project artwork terms above apply.

## World overview

The offline overview and city index use [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)
public-domain data. The [source and redistribution record](docs/worldwide.md)
identifies both extracts and what was changed. The overview is not a street
map, an official jurisdiction boundary or a source of airspace restrictions.

## Daylight calculations

Solar positions are computed locally using the [NOAA GML calculation
details](https://gml.noaa.gov/grad/solcalc/calcdetails.html). The [test
fixtures](tests/daylight.test.ts) compare the four daily horizon crossings
to [U.S. Naval Observatory data](https://aa.usno.navy.mil/data/RS_OneDay).
These are astronomical calculations, not observed light, tree cover, weather
or access. [Dates, coordinates and example source queries](docs/milestone-2.md#daylight-cross-check).

## Dependencies

Svelte, SvelteKit and their runtime dependencies retain their respective
licenses. The lockfile identifies resolved packages and versions.

When adding an asset, record its creator, source URL or original file,
version, local path, modifications, license and required notices here.
Check permission for redistribution and offline use before including it.
