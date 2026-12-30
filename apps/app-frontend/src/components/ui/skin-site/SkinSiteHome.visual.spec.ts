// SPDX-License-Identifier: GPL-3.0-only

import '@/test/visual-styles.scss'

import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { h, ref, Suspense } from 'vue'

import SkinSiteHome from './SkinSiteHome.vue'

vi.mock('@modrinth/ui', () => ({
	Avatar: ({ size }: { size: string }) => h('span', { style: { width: size, height: size } }),
	Button: 'button',
	commonMessages: {},
	defineMessages: (messages: unknown) => messages,
	useVIntl: () => ({
		formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
	}),
}))
vi.mock('vue-router', () => ({ useRouter: () => ({}) }))
vi.mock('@/composables/skin-site-session', async () => {
	const { ref } = await import('vue')
	return {
		reloadSkinSiteSession: vi.fn(),
		requestSkinSitePlayers: vi.fn(),
		skinSiteStatus: ref('signed-in'),
		skinSiteUser: ref({ uuid: 'demo', permissions: [] }),
		skinSitePlayers: ref([]),
		skinSitePlayersStatus: ref('ready'),
		selectedSkinSitePlayerId: ref(null),
	}
})
vi.mock('@/helpers/settings.ts', () => ({ get: async () => ({ skin_site_nav_order: [] }) }))
vi.mock('@/helpers/skin-site-api', () => ({
	skinSiteAnnouncements: async () => ({
		success: true,
		payload: [
			{ id: 1, title: 'StarLight 新年活动玩法征集', updateAt: 1, star: true },
			{ id: 2, title: '服务器维护', subtitle: '详见公告', updateAt: 2, star: false },
		],
	}),
	skinSitePublicDonationSummary: async () => ({
		success: true,
		payload: { donorCount: 104, totalAmount: '16182.57' },
	}),
}))
vi.mock('@/helpers/remote-announcements', () => ({
	mapBroadcastAnnouncements: vi.fn(),
	OPEN_REMOTE_ANNOUNCEMENT_CENTER_EVENT: 'open-announcement',
}))
vi.mock('@/helpers/skins', () => ({ get_normalized_skin_texture: vi.fn() }))
vi.mock('@/helpers/skin-site-render', () => ({ fetchImageAsDataUrl: vi.fn() }))
vi.mock('@/components/ui/skin-site/SkinSiteDonationModal.vue', () => ({
	default: { render: () => null },
}))
vi.mock('@/components/ui/skin-site/SkinSiteBugCreateModal.vue', () => ({
	default: { render: () => null },
}))
vi.mock('@/components/ui/skin-site/SkinSiteProfileModal.vue', () => ({
	default: { render: () => null },
}))
vi.mock('@/components/ui/skin-site/SkinSiteQuickJoin.vue', async () => {
	const { h } = await import('vue')
	return { default: () => h('button', { style: 'height: 2.5rem' }, '一键加入 StarLight 服务器') }
})

it('fits Home in a desktop pane, keeps long account lists local and scrolls a small pane', async () => {
	const accountsCard = ref({
		defaultUser: '0',
		accounts: Array.from({ length: 14 }, (_, index) => ({
			profile: { id: String(index), name: `Player ${index}` },
		})),
		getAccountSkin: () => null,
		getAccountAvatarUrl: () => null,
	})
	const wrapper = mount(
		() => h(Suspense, null, {
			default: () => h(SkinSiteHome, null, {
				default: () => h('button', {
					class: 'home-floating-controls ml-auto',
					style: 'width: 10rem; height: 2.25rem',
				}, '自定义面板'),
			}),
		}),
		{ attachTo: document.body, global: { provide: { accountsCard }, directives: { tooltip: {} } } },
	)
	try {
		await flushPromises()
		const pane = wrapper.get('.skin-site-home').element.parentElement!
		pane.style.cssText = 'width: 906px; height: 670px'
		await vi.waitFor(() => expect(wrapper.findAll('.announcement-entry')).toHaveLength(2))
		expect(wrapper.findAll('.home-toolbar .selection-button')).toHaveLength(6)
		expect(wrapper.findAll('.player-preview .selection-button')).toHaveLength(14)
		expect(wrapper.get('.preview-actions').isVisible()).toBe(true)
		expect(wrapper.get('.donation-card').isVisible()).toBe(true)
		expect(pane.scrollHeight).toBe(pane.clientHeight)
		expect(pane.scrollWidth).toBe(pane.clientWidth)
		const rail = wrapper.get('.player-preview .selection-rail').element
		expect(rail.scrollHeight).toBeGreaterThan(rail.clientHeight)
		pane.style.cssText = 'width: 540px; height: 440px'
		expect(pane.scrollHeight).toBeGreaterThan(pane.clientHeight)
		expect(pane.scrollWidth).toBe(pane.clientWidth)
		pane.scrollTop = pane.scrollHeight
		expect(pane.scrollTop).toBeGreaterThan(0)
		const controls = wrapper.get('.home-floating-controls').element.getBoundingClientRect()
		expect(pane.getBoundingClientRect().right - controls.right).toBeGreaterThanOrEqual(72)
		expect(wrapper.get('.home-toolbar').element.getBoundingClientRect().bottom)
			.toBeLessThanOrEqual(pane.getBoundingClientRect().bottom + 1)
	} finally {
		wrapper.unmount()
	}
})
