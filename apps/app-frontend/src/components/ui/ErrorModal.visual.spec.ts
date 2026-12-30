// SPDX-FileCopyrightText: 2026 StarLight Team
// SPDX-License-Identifier: GPL-3.0-only

import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

import ErrorModal from './ErrorModal.vue'

vi.mock('@/helpers/analytics', () => ({ trackEvent: vi.fn() }))
vi.mock('@/helpers/auth.js', () => ({ login: vi.fn(), set_default_user: vi.fn() }))
vi.mock('@/helpers/install', () => ({ install_existing_instance: vi.fn() }))
vi.mock('@/helpers/settings.ts', () => ({ cancel_directory_change: vi.fn() }))
vi.mock('@/helpers/utils', () => ({ exportErrorLogs: vi.fn() }))
vi.mock('@/store/error.js', () => ({ handleSevereError: vi.fn() }))
vi.mock('@/config', () => ({ AxolotlBrandConfig: { supportUrl: '' } }))
vi.mock('@modrinth/ui', async () => {
    const { defineComponent, h, ref } = await import('vue')
    const control = defineComponent({
        setup:
            (_, { slots }) =>
            () =>
                h('div', slots.default?.()),
    })
    return {
        Button: control,
        ButtonLink: control,
        Collapsible: control,
        NewModal: defineComponent({
            props: ['header'],
            setup(props, { slots, expose }) {
                const open = ref(false)
                expose({ show: () => (open.value = true) })
                return () => (open.value ? h('div', [props.header, slots.default?.()]) : null)
            },
        }),
        commonMessages: { closeButton: { defaultMessage: 'Close' } },
        defineMessages: (messages: unknown) => messages,
        injectNotificationManager: () => ({ handleError: vi.fn() }),
        useVIntl: () => ({
            formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
        }),
    }
})

it('points a second launcher to the running copy without suggesting reinstall or repair', async () => {
	const wrapper = mount(ErrorModal, { global: { directives: { tooltip: () => {} } } })
	try {
		await wrapper.vm.show(
			{ field_name: 'Theseus', code: 'databaseInUse', message: 'locked system.db' },
			null,
			true,
			'state_init',
		)
		await nextTick()
		expect(wrapper.text()).toContain('Switch to the open window')
		expect(wrapper.text()).not.toContain('Download and install the app again')
		expect(wrapper.text()).not.toContain('locked system.db')
	} finally {
		wrapper.unmount()
	}
})

it('explains incomplete imports without directing users to reinstall', async () => {
    const wrapper = mount(ErrorModal, { global: { directives: { tooltip: () => {} } } })
    try {
        const message =
            'Launcher data migration did not complete; original data is retained. Select a legacy instance source.'
        await wrapper.vm.show({ message }, null, true, 'state_init')
        await nextTick()
        expect(wrapper.text()).toContain('Your original database has been preserved')
        expect(wrapper.text()).not.toContain('Download and install the app again')
        expect(wrapper.text()).toContain(message)

        await wrapper.vm.show({ message: 'Other startup error' }, null, true, 'state_init')
        await nextTick()
        expect(wrapper.text()).toContain('Download and install the app again')
        expect(wrapper.text()).not.toContain('Your original database has been preserved')
    } finally {
        wrapper.unmount()
    }
})
