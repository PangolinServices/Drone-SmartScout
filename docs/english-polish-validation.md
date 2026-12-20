# English and Polish release-candidate checks

20 December 2026 · static production browser build. The runtime under test was
`e6404632dde7480469633996a18b5745f5dedef13ee5edeffba5df445732ac70`, built on the
exact v0.3.1 source tree from commit `922bd10aac553f1ddb5712a3199f31fba04fd5e1c08b0aad1679a1c021f82e75`.
Node 22.23.1 and the locked dependencies were installed from a local cache.

| Check | Result |
| --- | --- |
| Types, service worker and production build | Passed with no diagnostics. |
| Automated regressions | 65 unit tests and 110 Chromium tests passed. |
| Previous saves and offline | A built-in guide from M3 and another from the exact v0.3.1 source each survived a worker replacement and actual local server shutdown. Both reopened in Polish and English with unchanged guide data and working preview. |
| Print | The offline print view showed Polish text and used a 12 mm browser page-margin rule, including for continuation pages. This was not a physical print check. |
| Narrow layout and keyboard | At 320×480 and 200% root text, three keyboard-selected ideas kept their focus visible. Polish Field save, a simulated storage failure, and retry fit without horizontal overflow or losing focus. |
| Privacy and locale | The migration and layout probes recorded no offsite requests. Display language did not write to the saved guide. |

These are desktop browser and simulated-fixture checks, not observed route
conditions, clearance, physical-phone or field evidence. The app does not
connect to live routing, airspace or access feeds. Real devices, Safari app
behavior, assistive-speech, site checks and novice usability are still open in
the [M4 test card](field-validation/M4-two-site-test-card.md).
