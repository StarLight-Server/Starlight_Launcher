import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

import { useNetworkStatus } from '../composables/useNetworkStatus.ts'
import type { InstancePlayer } from './instance-player.ts'

const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === '@tauri-apps/plugin-http') {
			return {
				url: `data:text/javascript,${encodeURIComponent(`export const fetch=async url=>Response.json({payload:url.endsWith('/user/refresh')?{jwt:'fixture.jwt'}:url.endsWith('/user')?{uuid:'owner',username:'Owner',permissions:[]}:[]})`)}`,
				shortCircuit: true,
			}
		}
		if (specifier.startsWith('@/')) {
			return nextResolve(new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href, context)
		}
		return nextResolve(specifier, context)
	},
})
const { resetSkinSiteSession, signOutSkinSite } =
	await import('../composables/skin-site-session.ts')
hooks.deregister()
const { onInstancePlayerChanged, prepareInstancePlayer, saveInstancePlayer } =
	await import('./instance-player.ts')

const player: InstancePlayer = {
	id: '12345678-1234-1234-1234-123456789abc',
	name: 'Skin',
	account_type: 'yggdrasil',
	skin_site_user: 'owner',
}
const check = 'plugin:auth|skin_site_player_for_relogin'
const login = 'plugin:auth|login_skin_site_player'
const save = 'plugin:auth|set_instance_player'
const network = useNetworkStatus()
const storage = new Map<string, string>()
let calls: string[]
let rejectedPlayer: InstancePlayer | null
let failCommand: string | undefined
let duringLogin: (() => void) | undefined

for (const key of ['localStorage', 'window', 'navigator']) {
	const previous = Object.getOwnPropertyDescriptor(globalThis, key)
	test.after(() => {
		if (previous) Object.defineProperty(globalThis, key, previous)
		else Reflect.deleteProperty(globalThis, key)
	})
}

test.beforeEach(() => {
	calls = []
	rejectedPlayer = player
	failCommand = undefined
	duringLogin = undefined
	storage.set('starlight-skin-site-token', 'old.jwt')
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => storage.set(key, value),
			removeItem: (key: string) => storage.delete(key),
		},
	})
	Object.defineProperty(globalThis, 'window', {
		configurable: true,
		value: {
			__TAURI_INTERNALS__: {
				async invoke(command: string, args: Record<string, unknown>) {
					calls.push(command)
					if (command === failCommand) throw new Error('Request failed')
					if (command === check) return rejectedPlayer
					if (command === login) {
						assert.deepEqual(args, { playerId: player.id, userId: 'owner', token: 'fixture.jwt' })
						duringLogin?.()
						return
					}
					if (command !== save) throw new Error(`Unexpected command ${command}`)
				},
			},
		},
	})
	Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { onLine: true } })
	network.refreshBrowserOffline()
	network.setSimulatedOffline(false)
	resetSkinSiteSession()
})

test('concurrent launches renew the rejected sidebar player once during session startup', async () => {
	await Promise.all([prepareInstancePlayer('one'), prepareInstancePlayer('two')])
	assert.deepEqual(calls, [check, login])
	rejectedPlayer = null
	await prepareInstancePlayer('one')
	assert.deepEqual(calls, [check, login, check])
})

test('offline mode skips auth and a healthy or unrelated account needs no site login', async () => {
	network.setSimulatedOffline(true)
	await prepareInstancePlayer('one')
	assert.deepEqual(calls, [])
	network.setSimulatedOffline(false)
	rejectedPlayer = null
	await prepareInstancePlayer('one')
	assert.deepEqual(calls, [check])
	assert.equal(storage.get('starlight-skin-site-token'), 'old.jwt')
})

test('a different site owner or signed-out session cannot renew the selected player', async () => {
	rejectedPlayer = { ...player, skin_site_user: 'other' }
	await prepareInstancePlayer('one')
	signOutSkinSite()
	rejectedPlayer = player
	await prepareInstancePlayer('one')
	assert.deepEqual(calls, [check, check])
})

test('a failed login is reported once and a later launch can retry', async () => {
	failCommand = login
	await assert.rejects(prepareInstancePlayer('one'), /Request failed/)
	failCommand = undefined
	await prepareInstancePlayer('one')
	assert.deepEqual(calls, [check, login, check, login])
})

test('signing out during renewal stops the pending launch', async () => {
	duringLogin = signOutSkinSite
	await assert.rejects(prepareInstancePlayer('one'), /皮肤站账号已变化/)
	assert.deepEqual(calls, [check, login])
})

test('only explicit successful instance saves notify player listeners', async () => {
	const changes: string[] = []
	const stop = onInstancePlayerChanged((id) => changes.push(id))
	try {
		await prepareInstancePlayer('one')
		assert.deepEqual(changes, [])
		await saveInstancePlayer('one', player)
		failCommand = save
		await assert.rejects(saveInstancePlayer('two', player), /Request failed/)
		assert.deepEqual(changes, ['one'])
	} finally {
		stop()
	}
})
