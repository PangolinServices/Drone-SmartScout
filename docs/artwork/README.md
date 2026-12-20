# Kraków atlas plates · revision 2

Illustrations © 2026 Marcin Zaranski, Pangolin Services. All rights
reserved. The artwork and original vector source below are outside the
MIT code license.

These compositions were drawn for Drone SmartScout with original vector
paths and a shared set of architectural details. The WebP plates are rendered from the included vector geometry. No
image-model output, photographs, external illustrations, map tiles or fonts
were used.
The map is a stylized impression of Rynek Główny: the Cloth Hall, Town Hall
Tower and the unequal basilica spires provide recognizable landmarks.
Street fronts, proportions, weather, shadows and sightlines are fictional.
None of these pictures or their pixels are routing or daylight data.

| Runtime plate under `static/art/atlas-v2/` | Use |
| --- | --- |
| `Square.webp` | Schematic city atlas |
| `Shutters.webp` | A: brass latch, street reveal and roofline |
| `Arch.webp` | B: limestone rim, unequal spires and square |
| `Skyline.webp` | C: matched upside-down and upright roofline |
| `Glass.webp` | C on dry ground: the same roofline reflected in glass |
| `Tower.webp` | D: the square's Town Hall Tower, from dial to wide view |

The two Python files build the vector masters. The production app opens
only the local WebP plates. Existing Design B concept proofs were not edited.
The export helper uses Chrome and the project's existing Playwright dev
dependency (no third-party downloads or services are part of the export).

From the repository root, with the development dependencies installed:

```sh
masters=$(mktemp -d)
SMARTSCOUT_ART_MASTERS="$masters" python3 docs/artwork/compose.py
node docs/artwork/render.mjs "$masters"
```

The service worker caches all six files for field use. The artwork shown
in an older saved guide can refresh without changing that guide's selected
shots, timing, access record or field progress.
