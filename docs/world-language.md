# World atlas: English and Polish

On the Explore screen choose **Atlas świata po polsku**, or open `/world?lang=pl`. The English atlas is at `/world`. Switch languages in the atlas header without losing selected pins, an open creative comparison or a reported restriction. The language is the only shareable setting in the URL. No location or subject is encoded in it, and no preference is saved to browser storage. Once the atlas is ready, returning to the main planner keeps the selected language. The static loading view uses the English fallback with a bilingual notice.

In Polish, each coordinate field accepts either a decimal comma or point. The two values are displayed separately with a semicolon. Distances are still metres, times are still estimated minutes one way, and neither the interface language nor the device time zone establishes where the rules of a country apply. The three Polish places in the offline index are searchable by their local names, including Warszawa (the Natural Earth row is labelled Warsaw). Other place names and country labels remain as supplied by the source. These are not street-address or worldwide Polish-exonym searches.

Map controls remain disabled until local JavaScript has started. The Back and source-credit links still work without it. Opening the planner does not wait for an offline download or an external data source.

## Coverage of this release

| Surface | Available in Polish |
| --- | --- |
| World pin picker, source credits, coordinate validation and search feedback | Yes |
| World mapped versus estimated walking evidence, AI availability, local-law responsibility and ground restrictions | Yes. A change of language changes no planning or jurisdiction state. |
| World subject chooser, selected treatments, comparison, schematic player and shot descriptions | Yes |
| Main planner, curated Explore/Compare, saved outings, field and print guides, built-in airspace reminders | See the [curated planner’s language scope](brief-language.md). External sources are not translated. |
| Typed prompt interpretation, location-specific source facts, course of the sun | Not translated or reinterpreted by the display language. |
| Physical phone, native screen-reader speech and field participation | Not established by automated localization checks. |

## Keeping the languages aligned

World copy lives in `src/lib/world/language.ts`. Presentation uses the same content keys for native labels, visible statuses and controls. Locale-specific formatting is intentionally separate from stable shot IDs, stored restriction categories, arithmetic and map geometry. A missing Polish scope should be documented, never silently described as full bilingual coverage.

Test language changes in World and the curated planner separately. Keep geography, source attribution, saved data and access decisions independent of language. Automated keyboard, enlarged-text and offline checks do not replace testing on physical phones, with assistive speech, or in the field.
