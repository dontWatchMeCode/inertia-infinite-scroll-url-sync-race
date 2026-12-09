import { h } from 'vue'
import { InfiniteScroll, Link, router } from '@inertiajs/vue3'

export default {
  props: { items: Object, thread: Object, preserveUrl: Boolean },
  setup(props) {
    const open = (id) =>
      router.get(
        window.location.pathname,
        { thread: id },
        { only: ['thread'], preserveState: true, preserveScroll: true, onSuccess: (page) => (window.lastSuccess = page.props.thread) },
      )

    return () =>
      h('div', [
        h(Link, { href: '/other', class: 'link', 'data-testid': 'other-link' }, () => 'Other page'),
        props.thread
          ? h('div', { class: 'panel', 'data-testid': 'thread-panel' }, props.thread.body)
          : null,
        h(
          InfiniteScroll,
          { data: 'items', preserveUrl: props.preserveUrl },
          {
            default: () =>
              props.items.data.map((item) =>
                h('div', { key: item.id, class: 'item', 'data-testid': `item-${item.id}`, onClick: () => open(item.id) }, item.title),
              ),
          },
        ),
      ])
  },
}
