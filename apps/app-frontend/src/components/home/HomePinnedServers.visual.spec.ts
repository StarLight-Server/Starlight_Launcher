// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import '@/test/visual-styles.scss'

import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import HomePinnedServers from './HomePinnedServers.vue'

const backend = vi.hoisted(() => ({
    unpin: vi.fn(),
    join: vi.fn(),
    running: null as unknown,
    favoriteWorlds: null as unknown,
}))
vi.mock('@/helpers/worlds', () => ({
    getWorldIdentifier: () => 'world',
    hasServerQuickPlaySupport: () => true,
    set_world_display_status: backend.unpin,
    showWorldInFolder: vi.fn(),
    start_join_server: backend.join,
}))
vi.mock('@/helpers/instance', () => ({ kill: vi.fn(), run: vi.fn() }))
vi.mock('@/helpers/utils', () => ({
    copyToClipboard: vi.fn(),
    createInstanceShortcut: vi.fn(),
    showInstanceInFolder: vi.fn(),
}))
vi.mock('@/helpers/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('@/store/error', () => ({ handleSevereError: vi.fn() }))
vi.mock('@/composables/useMinecraftLaunchError', () => ({ useMinecraftLaunchError: () => vi.fn() }))
vi.mock('@/components/home/home-dashboard-runtime', async () => {
    const { ref } = await import('vue')
    return {
        useHomeDashboardRuntime: () => ({
            favoriteWorlds: backend.favoriteWorlds,
            favoritesLoaded: ref(true),
            runningInstanceIds: (backend.running ??= ref<string[]>([])),
            gameVersions: ref([]),
            refreshServer: vi.fn(),
            refreshRecentWorlds: vi.fn(),
            getServerData: () => ({ refreshing: false, status: null }),
            refreshFavorites: vi.fn(),
        }),
    }
})
vi.mock('@/components/ui/InstanceIcon.vue', () => ({ default: { render: () => null } }))
vi.mock('@modrinth/ui', async () => {
    const { defineComponent, h, ref } = await import('vue')
    return {
        Avatar: defineComponent({ setup: () => () => h('span') }),
        PopoutMenu: defineComponent({
            setup:
                (_, { slots }) =>
                () =>
                    h('button', slots.default?.()),
        }),
        ButtonLink: defineComponent({
            setup:
                (_, { slots }) =>
                () =>
                    h('a', slots.default?.()),
        }),
        SmartClickable: (
            await import('../../../../../packages/ui/src/components/base/SmartClickable.vue')
        ).default,
        Button: (await import('../../../../../packages/ui/src/components/base/buttons/Button.vue'))
            .default,
        OverflowMenu: defineComponent({
            props: ['options'],
            setup: (props, { slots }) => {
                const open = ref(false)
                return () =>
                    h('div', [
                        h(
                            'button',
                            {
                                'data-more-trigger': '',
                                onClick: () => {
                                    open.value = !open.value
                                },
                            },
                            slots.default?.(),
                        ),
                        ...(open.value
                            ? props.options.map((option: { id: string; action: () => void }) =>
                                  h(
                                      'button',
                                      { 'data-menu-action': option.id, onClick: option.action },
                                      slots[option.id]?.(),
                                  ),
                              )
                            : []),
                    ])
            },
        }),
        commonMessages: {
            openFolderButton: { defaultMessage: 'Open folder' },
            refreshButton: { defaultMessage: 'Refresh' },
        },
        defineMessages: (value: unknown) => value,
        injectNotificationManager: () => ({ handleError: vi.fn(), addNotification: vi.fn() }),
        useVIntl: () => ({
            formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
        }),
    }
})

it.each(['1x1', '2x1'] as const)('keeps unpin available at %s', async (dashboardSize) => {
    const { ref } = await import('vue')
    backend.unpin.mockReset().mockResolvedValue(undefined)
    backend.favoriteWorlds = ref([
        {
            type: 'server',
            name: 'A long server name that must leave room for the menu',
            instance_id: 'instance-one',
            address: 'localhost:25565',
            index: 0,
            display_status: 'favorite',
        },
    ])
    const wrapper = mount(HomePinnedServers, {
        attachTo: document.body,
        props: {
            instances: [{ id: 'instance-one', name: 'Instance' }] as never,
            dashboardSize,
        },
        global: { directives: { tooltip: {} } },
    })
    wrapper.element.setAttribute(
        'style',
        `width:${dashboardSize === '1x1' ? 250 : 520}px;background:var(--surface-2)`,
    )
    try {
        await flushPromises()
        const menu = wrapper.get('.home-server-menu')
        expect(getComputedStyle(menu.element).display).not.toBe('none')
        expect(menu.element.getBoundingClientRect().right).toBeLessThanOrEqual(
            wrapper.element.getBoundingClientRect().right,
        )
        await menu.get('[data-more-trigger]').trigger('click')
        expect(menu.find('[data-menu-action="link-local-server"]').exists()).toBe(false)
        await menu.get('[data-menu-action="unpin-home"]').trigger('click')
        expect(backend.unpin).toHaveBeenCalled()
    } finally {
        wrapper.unmount()
    }
})

it('offers Stop only on the server the running game was joined through', async () => {
    const { ref } = await import('vue')
    backend.join.mockReset().mockResolvedValue(undefined)
    backend.favoriteWorlds = ref(
        ['one.example', 'two.example'].map((address, index) => ({
            type: 'server',
            name: address,
            instance_id: 'instance-one',
            address,
            index,
            display_status: 'favorite',
        })),
    )
    const running = backend.running as ReturnType<typeof ref<string[]>>
    running.value = []
    const wrapper = mount(HomePinnedServers, {
        props: { instances: [{ id: 'instance-one', name: 'Instance' }] as never },
        global: { directives: { tooltip: {} } },
    })
    const plays = () => wrapper.findAll('.home-item-row-play')
    try {
        await flushPromises()
        // The instance runs, started elsewhere: both rows keep a disabled Play.
        running.value = ['instance-one']
        await flushPromises()
        expect(wrapper.findAll('.home-item-row-play.is-stop')).toHaveLength(0)
        expect(plays().every((play) => play.attributes('disabled') !== undefined)).toBe(true)

        // Joined through the first row: only that row turns into Stop.
        running.value = []
        await flushPromises()
        await plays()[0].trigger('click')
        await flushPromises()
        expect(backend.join).toHaveBeenCalledWith('instance-one', 'one.example')
        running.value = ['instance-one']
        await flushPromises()
        const rows = wrapper.findAll('.home-item-row')
        expect(rows[0].find('.home-item-row-play.is-stop').exists()).toBe(true)
        expect(rows[1].find('.home-item-row-play.is-stop').exists()).toBe(false)
        expect(rows[1].get('.home-item-row-play').attributes('disabled')).toBeDefined()
    } finally {
        wrapper.unmount()
        running.value = []
    }
})
