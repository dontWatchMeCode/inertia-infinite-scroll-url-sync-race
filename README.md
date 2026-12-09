# `<InfiniteScroll>` URL sync drops a concurrent partial-reload response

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
server.js             Inertia protocol server (port 4517)
tests/repro.spec.js   Playwright tests
sweep.js              Runs the flow without the artificial delay
playwright.config.js
```

## Run

```sh
npm install
npx playwright install chromium
npm test                                     # build + start server + run tests
npm test -- --repeat-each=10                 # show it is deterministic
npm run sweep                                # no artificial delay, about 5 minutes
CPU=6 npm run sweep                          # same, with 6x CPU throttling
```

Manual: `npm run build && npm start`, open http://localhost:4517, scroll to the bottom (page 2 loads), scroll to the bottom again and click an item within ~250 ms.

## Steps

1. `/` renders 20 items (`items` is a scroll prop, 2 pages). `<InfiniteScroll data="items">` without `preserve-url`.
2. Scroll down: page 2 loads and is appended.
3. Scroll so page-2 items are the most visible ones. This starts the 250 ms-debounced `?page=2` URL sync.
4. Within that window, click an item. It runs
   `router.get('/', { thread: id }, { only: ['thread'], preserveState: true, preserveScroll: true })`.

`/preserve-url` is the same page with `<InfiniteScroll preserve-url>` (control).

## Expected

The `thread` partial reload is applied: the panel shows `Thread 35 body` and the URL contains `thread=35`.

## Actual

The server responds with `thread`, but the response is never applied. The panel never opens and the URL ends up as `/?page=2` (the `thread` param is gone). No error, no retry. Without the delay, sometimes only the URL is lost.

With `preserve-url` the same flow works.

Results (`npm test -- --repeat-each=10`, 3.11.0):

| test | result |
| --- | --- |
| without `preserve-url` | 10 / 10 failed |
| control, with `preserve-url` | 10 / 10 passed |

## Without the delay

`npm test` delays the app's `resolve` callback by 300 ms so the race is deterministic. Inertia is not patched.

`npm run sweep` removes the delay and uses a plain `import()` of an already loaded component. It clicks 235-254 ms after scrolling, around the 250 ms debounce, 100 runs in total:

| | OK | response dropped | only URL lost |
| --- | --- | --- | --- |
| no throttling | 96 | 2 | 2 |
| 6x CPU throttling | 54 | 36 | 10 |

These are from one machine and the counts vary. The clicks are timed to hit the race, so these are not rates to expect in real use.
