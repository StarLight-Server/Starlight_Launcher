// SPDX-FileCopyrightText: 2026 StarLight Team
// SPDX-License-Identifier: GPL-3.0-only

import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query'
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { defineComponent, h, Suspense } from 'vue'

import { list } from '@/helpers/instance'
import type { GameInstance } from '@/helpers/types'

import Library from './Index.vue'

vi.mock('@/helpers/instance', () => ({
    list: vi.fn(),
    list_all_screenshots: vi.fn(),
    list_screenshot_groups: vi.fn(),
    list_screenshots: vi.fn(),
    list_synced_screenshots_with_warnings: vi.fn(),
}))
vi.mock('@/helpers/events', () => ({
    instance_listener: vi.fn(),
    instance_groups_listener: vi.fn(),
}))
vi.mock('@/helpers/direct-link-sync', () => ({ DIRECT_LINKS_CHANGED_EVENT: 'direct-links' }))
vi.mock('@/store/breadcrumbs.js', () => ({
    useBreadcrumbs: () => ({ setRootContext: vi.fn() }),
}))
vi.mock('vue-router', () => ({
    useRoute: () => ({ path: '/library' }),
    useRouter: () => ({ push: vi.fn() }),
}))
vi.mock('@modrinth/ui', () => ({
    Button: {
        render() {
            return h('button')
        },
    },
    NavTabs: () => h('nav'),
    commonMessages: { retryButton: { defaultMessage: 'Retry' } },
    defineMessages: (messages: unknown) => messages,
    injectNotificationManager: () => ({ handleError: vi.fn() }),
    useVIntl: () => ({
        formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
    }),
}))

function mountLibrary() {
    const client = new QueryClient()
    const wrapper = mount(
        defineComponent(() => () => h(Suspense, null, { default: () => h(Library) })),
        {
            global: {
                plugins: [[VueQueryPlugin, { queryClient: client }]],
                stubs: {
                    RouterView: defineComponent({
                        props: ['instances'],
                        setup: (props) => () => h('span', props.instances[0].name),
                    }),
                },
            },
        },
    )
    return { wrapper, client }
}

it('distinguishes a failed instance query from an empty library and can retry', async () => {
    const read = vi.mocked(list).mockReset().mockRejectedValue(new Error('database unavailable'))
    const { wrapper, client } = mountLibrary()
    try {
        await vi.waitFor(() => expect(wrapper.find('[role="alert"]').exists()).toBe(true))
        expect(wrapper.text()).not.toContain('No instances found')
        read.mockResolvedValue([{ id: 'saved', name: 'Saved instance' }] as GameInstance[])
        await wrapper.get('button').trigger('click')
        await vi.waitFor(() => expect(wrapper.text()).toContain('Saved instance'))
        expect(wrapper.find('[role="alert"]').exists()).toBe(false)

        read.mockRejectedValue(new Error('refresh failed'))
        await client.invalidateQueries()
        expect(wrapper.text()).toContain('Saved instance')
    } finally {
        wrapper.unmount()
        client.clear()
    }
})

it('shows the empty state only after a successful empty query', async () => {
    vi.mocked(list).mockReset().mockResolvedValue([])
    const { wrapper, client } = mountLibrary()
    try {
        await vi.waitFor(() => expect(wrapper.text()).toContain('No instances found'))
        expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    } finally {
        wrapper.unmount()
        client.clear()
    }
})
