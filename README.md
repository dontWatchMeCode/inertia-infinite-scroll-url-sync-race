# `<InfiniteScroll>` URL sync drops a concurrent visit

Minimal repro. No backend framework: `server.js` is a plain `node:http` server that speaks the Inertia v3 protocol and sends what `Inertia::scroll()` sends (`scrollProps`, `mergeProps`/`prependProps` based on `X-Inertia-Infinite-Scroll-Merge-Intent`, partial reloads via `X-Inertia-Partial-Data` / `X-Inertia-Partial-Component`).

## Versions

- `@inertiajs/core` 3.11.0, `@inertiajs/vue3` 3.11.0
- `vue` 3.5.46
- `@playwright/test` 1.65.2 (Chromium), `esbuild` 0.28.2
- Node 26

## Files

```
client.js             Vue app setup
inbox.js              Page component with <InfiniteScroll> and a detail panel
other.js              A second page to navigate to
server.js             Inertia protocol server (port 4517)
tests/repro.spec.js   Playwright tests
sweep.js              Runs the partial reload without the artificial delay
slow-network.js       Runs the navigation without the artificial delay, on Slow 4G
playwright.config.js
```

## Run

```sh
npm install
npx playwright install chromium
npm test                                     # build + start server + run tests
npm test -- --repeat-each=10                  # repeat each test 10 times
npm run sweep                                # no artificial delay, about 5 minutes
CPU=6 npm run sweep                          # same, with 6x CPU throttling
npm run slow-network                         # no artificial delay, navigation on Slow 4G
```

Manual: `npm run build && npm start`, open http://localhost:4517, scroll to the bottom (page 2 loads), scroll to the bottom again and click an item or the "Other page" link within ~250 ms.

## Steps

1. `/` renders 20 items (`items` is a scroll prop, 2 pages). `<InfiniteScroll data="items">` without `preserve-url`.
2. Scroll down: page 2 loads and is appended.
3. Scroll so page-2 items are the most visible ones. This starts the 250 ms-debounced `?page=2` URL sync.
4. Within that window, click an item. It runs
   `router.get('/', { thread: id }, { only: ['thread'], preserveState: true, preserveScroll: true })`.

   A second test clicks a link to `/other` instead.

`/preserve-url` is the same page with `<InfiniteScroll preserve-url>` (control).

## Expected

The `thread` partial reload is applied: the panel shows `Thread 35 body` and the URL contains `thread=35`. The link opens `/other`.

## Actual

The server responds with `thread`, but the response is never applied. The panel never opens and the URL ends up as `/?page=2`, with no error or retry. Without the delay, the panel can open and still lose `thread=35` from the URL.

The link starts a visit, but `/other` never renders. The list stays on screen and the URL ends up as `/?page=2`.

With `preserve-url` the same flow works.

Results (`npm test -- --repeat-each=10`, 3.11.0):

| test | result |
| --- | --- |
| partial reload, without `preserve-url` | 10 / 10 failed |
| link, without `preserve-url` | 10 / 10 failed |
| client-side push, without `preserve-url` | 10 / 10 failed |
| partial reload, control with `preserve-url` | 10 / 10 passed |
| link, control with `preserve-url` | 10 / 10 passed |
| client-side push, control with `preserve-url` | 10 / 10 passed |

## Client-side visit

The “Switch to tab 2” button calls `router.push()` with `?tab=2`. Click it just after scrolling to page 2. The expected URL contains both `tab=2` and `page=2`, but Inertia can end up at `/?page=2` instead. With `preserve-url`, the URL keeps `?tab=2`.

Once page 2 is loaded, neither the push nor the URL sync needs a server request. A fix that waits only for server responses can therefore miss this case.

```sh
npm test -- --grep 'client-side push'
```

## Without the delay

`npm test` delays the app's `resolve` callback by 300 ms so the race is deterministic. Inertia is not patched.

`npm run sweep` removes the delay and uses a plain `import()` of an already loaded component. It schedules clicks 235–254 ms after scrolling and checks the panel and URL 800 ms after the scheduled click. There are 100 runs per throttling setting:

| | OK | panel didn't open | only URL lost |
| --- | --- | --- | --- |
| no throttling | 96 | 2 | 2 |
| 6x CPU throttling | 54 | 36 | 10 |

These are from one machine and the counts vary. The clicks are timed to hit the race, so these are not rates to expect in real use.

On simulated Slow 4G, `npm run slow-network` clicks the link, then scrolls to the already-loaded page 2 after 500 ms. The debounced URL sync can run before the destination component resolves. At the 3.5-second check, the list was still on screen in 10 of 10 runs; with `preserve-url`, `/other` had rendered in 10 of 10.

## Possible fixes

The [five prototype patches](prototypes/README.md) test different fixes. The choice is whether to change only infinite-scroll URL sync or also change when app-initiated visits run. I’d start with the infinite-scroll-only patch. If that scope sounds right, I’m happy to open a PR.
