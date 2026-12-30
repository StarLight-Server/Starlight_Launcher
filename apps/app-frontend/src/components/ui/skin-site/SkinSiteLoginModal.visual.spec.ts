// SPDX-License-Identifier: GPL-3.0-only

import { I18N_INJECTION_KEY } from '@modrinth/ui'
import type { CDPSession } from '@vitest/browser-playwright'
import { mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { cdp, userEvent } from 'vitest/browser'
import { nextTick, ref } from 'vue'

import { waitFor } from '@/test/visual-harness'

import SkinSiteLoginModal from './SkinSiteLoginModal.vue'

const { requestCaptcha, verifyCaptcha, signIn } = vi.hoisted(() => ({
	requestCaptcha: vi.fn(async () => ({
		success: true,
		payload: {
			clientId: 'challenge',
			image: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>',
		},
	})),
	verifyCaptcha: vi.fn(async () => ({ success: true, payload: 'verified' })),
	signIn: vi.fn(async () => ({ success: true })),
}))

vi.mock('@/helpers/skin-site-api', () => ({
	requestCaptcha,
	verifyCaptcha,
	skinSiteRegisterCondition: vi.fn(),
	skinSiteRegisterEmailVerify: vi.fn(),
	skinSitePasswordReset: vi.fn(),
	skinSitePasswordResetEmailVerify: vi.fn(),
}))
vi.mock('@/composables/skin-site-session', () => ({
	signInSkinSite: signIn,
	registerSkinSite: vi.fn(),
}))
vi.mock('@modrinth/ui', async () => ({
	NewModal: (await import('@modrinth/ui/src/components/modal/NewModal.vue')).default,
	StyledInput: (await import('@modrinth/ui/src/components/base/StyledInput.vue')).default,
	...(await import('@modrinth/ui/src/composables/i18n')),
	...(await import('@modrinth/ui/src/providers/i18n')),
	...(await import('@modrinth/ui/src/utils/common-messages')),
	injectNotificationManager: () => ({ addNotification: vi.fn(), handleError: vi.fn() }),
}))

afterEach(() => {
	vi.clearAllMocks()
})

async function openLogin() {
	const wrapper = mount(SkinSiteLoginModal, {
		attachTo: document.body,
		global: {
			directives: { tooltip: {} },
			provide: {
				[I18N_INJECTION_KEY as symbol]: {
					locale: ref('en-US'),
					t: (key: string) => key,
					setLocale: () => {},
				},
			},
		},
	})
	wrapper.vm.show()
	await waitFor(() => !!document.querySelector('.modal-container.shown'))
	const username = document.querySelector<HTMLInputElement>('input[autocomplete="username"]')!
	const password = document.querySelector<HTMLInputElement>(
		'input[autocomplete="current-password"]',
	)!
	await userEvent.fill(username, '  Player  ')
	await userEvent.fill(password, 'Sample123')
	return { wrapper, username, password }
}

async function confirmChallenge() {
	await waitFor(() => document.querySelectorAll('.modal-container.shown').length === 2)
	const captcha = document.querySelector('input[type="range"]')!.closest('[role="dialog"]')!
	const buttons = captcha.querySelectorAll('button')
	buttons[buttons.length - 1].click()
}

it.each(['username', 'password'] as const)(
	'Enter in %s verifies once before signing in',
	async (field) => {
		const login = await openLogin()
		try {
			login[field].focus()
			await userEvent.keyboard('{Enter}')
			expect(requestCaptcha).toHaveBeenCalledOnce()
			expect(signIn).not.toHaveBeenCalled()
			// The login form is still mounted behind the challenge during the opening transition.
			login.password.form!.requestSubmit()
			expect(requestCaptcha).toHaveBeenCalledOnce()
			await confirmChallenge()
			await vi.waitFor(() => expect(signIn).toHaveBeenCalledOnce())
			expect(signIn).toHaveBeenCalledWith({
				username: 'Player',
				password: 'Sample123',
				clientId: 'verified',
			})
			expect(login.wrapper.emitted('signed-in')).toHaveLength(1)
		} finally {
			login.wrapper.unmount()
		}
	},
)

it('does not submit while the user is composing a username', async () => {
	const { wrapper, username } = await openLogin()
	try {
		username.focus()
		const session: CDPSession = cdp()
		const composing = vi.fn()
		username.addEventListener('compositionstart', composing)
		await session.send('Input.imeSetComposition', {
			text: '示例',
			selectionStart: 2,
			selectionEnd: 2,
		})
		expect(composing).toHaveBeenCalledOnce()
		await userEvent.keyboard('{Enter}')
		expect(requestCaptcha).not.toHaveBeenCalled()
		await session.send('Input.insertText', { text: '示例' })
		await userEvent.keyboard('{Enter}')
		expect(requestCaptcha).toHaveBeenCalledOnce()
	} finally {
		wrapper.unmount()
	}
})

it('ignores a late verification result after the user cancels', async () => {
	const { wrapper, password } = await openLogin()
	try {
		const pending = Promise.withResolvers<Awaited<ReturnType<typeof verifyCaptcha>>>()
		verifyCaptcha.mockReturnValueOnce(pending.promise)
		password.focus()
		await userEvent.keyboard('{Enter}')
		await confirmChallenge()
		expect(verifyCaptcha).toHaveBeenCalledOnce()
		await userEvent.keyboard('{Escape}')
		await waitFor(() => document.querySelectorAll('.modal-container.shown').length === 1)
		pending.resolve({ success: true, payload: 'cancelled' })
		await pending.promise
		await nextTick()
		expect(signIn).not.toHaveBeenCalled()
	} finally {
		wrapper.unmount()
	}
})

it('keeps invalid input in the form and permits retry after dismissing the challenge', async () => {
	const { wrapper, password } = await openLogin()
	try {
		await userEvent.fill(password, 'short')
		await userEvent.keyboard('{Enter}')
		expect(requestCaptcha).not.toHaveBeenCalled()
		await userEvent.fill(password, 'Sample123')
		const submit = document.querySelector<HTMLButtonElement>('button[type="submit"]')!
		expect(submit.form).toBe(password.form)
		const pending = Promise.withResolvers<Awaited<ReturnType<typeof requestCaptcha>>>()
		requestCaptcha.mockReturnValueOnce(pending.promise)
		submit.click()
		await waitFor(() => document.querySelectorAll('.modal-container.shown').length === 2)
		await userEvent.keyboard('{Escape}')
		await waitFor(() => document.querySelectorAll('.modal-container.shown').length === 1)
		await nextTick()
		password.focus()
		await userEvent.keyboard('{Enter}')
		expect(requestCaptcha).toHaveBeenCalledTimes(2)
		expect(signIn).not.toHaveBeenCalled()
		pending.resolve({ success: true, payload: { clientId: 'stale', image: '' } })
		await pending.promise
		await confirmChallenge()
		expect(verifyCaptcha).toHaveBeenCalledWith({ clientId: 'challenge', degree: 0 })
	} finally {
		wrapper.unmount()
	}
})
