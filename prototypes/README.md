# Inertia fix prototypes

Each patch is an independent experiment against Inertia [1144406](https://github.com/inertiajs/inertia/commit/1144406ab22cefe4145530aabd1154a915c8518a). Apply one `fix.patch` at a time from the root of a clean checkout at that commit. These patches are not part of the default repro.

| Patch | What it changes | Tradeoff |
| --- | --- | --- |
| [Wait in infinite scroll](wait-response/fix.patch) | The scroll sync waits for response and client-visit queues, then reads the URL again. | Smallest scope. A response starting between the two waits is still untested. |
| [Write the URL directly](direct-history-url/fix.patch) | Wait for pending page updates, then write through Inertia’s history queue without calling `router.replace()`. | Updates `usePage().url` and emits `clientVisit` separately. |
| [Make client visits wait](wait-all-client-visits/fix.patch) | App-initiated client visits wait for pending same-component page updates before copying the page. | Changes timing for unrelated app visits; a component that never resolves can block them. |
| [Apply URL-only replacements to the latest page](weak-url-only/fix.patch) | URL-only `replace()` waits for the pending page update to finish. | Changes how app-initiated replacements handle flash and overlapping query params. |
| [Give responses priority over replacements](response-wins/fix.patch) | Same-component `replace()` waits for the page update, then applies its changes to the resulting page. `push()` keeps its ordering. | Changes app-initiated replacement timing and adds a URL callback option. |

All five passed the standalone repro, the Slow 4G check, and 14 targeted Vue/Chromium race tests in the development checkout. The upstream Vue suite had one pre-existing failure. The patches don't include the test harness; the final versions weren't tested in React or Svelte.
