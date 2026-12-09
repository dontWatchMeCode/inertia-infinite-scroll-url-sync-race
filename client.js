import { createApp, h } from 'vue'
import { createInertiaApp } from '@inertiajs/vue3'

// Set at build time (RESOLVE_DELAY_MS env, default 300). A delay makes the race
// deterministic. 0 leaves a plain `import()`, as in an app with code-split pages.
const RESOLVE_DELAY_MS = __RESOLVE_DELAY_MS__

createInertiaApp({
  resolve: async (name) => {
    if (RESOLVE_DELAY_MS > 0) {
      await new Promise((resolve) => setTimeout(resolve, RESOLVE_DELAY_MS))
    }
    return (await (name === 'Other' ? import('./other.js') : import('./inbox.js'))).default
  },
  setup({ el, App, props, plugin }) {
    createApp({ render: () => h(App, props) }).use(plugin).mount(el)
  },
})
