# Contributing to Drone SmartScout

The most useful contribution at this stage is a filming problem you’ve
actually faced. [Open an issue](https://github.com/PangolinServices/Drone-SmartScout/issues/new)
and describe your subject, the available time, how far you could walk
and what made the shot difficult. A public landmark is enough.

For changes, fork the repository and open a small pull request against
`main`. Explain what changed and how you checked it. For a visual change,
include a phone and desktop screenshot with personal details removed.

Please discuss new dependencies or data sources in an issue first.
Include reuse terms for any assets as described in [Credits](CREDITS.md).
Original code contributions use the project's [MIT license](LICENSE).

## Local checks

Follow the [quick start](README.md#quick-start) to install dependencies.
Stop any production preview on port 4173 before running the browser suite.

```sh
npm run check
npm test
npx playwright install chromium
npm run test:e2e
```

The browser suite builds the static app and starts its own preview server.
With Google Chrome already installed, you can skip the Chromium download
and run `PW_CHANNEL=chrome npm run test:e2e` in a POSIX shell.

For planning changes, add a small case under [tests](tests) that shows the
limit or failure. For interaction changes, exercise the relevant
[example](docs/examples.md) under [e2e](e2e). Use fictional locations and
keep the tests independent of live providers.
