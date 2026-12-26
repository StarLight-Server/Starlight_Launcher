import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { watch } from 'vue'

import { deferred } from '../test/deferred.ts'

const platform = globalThis as unknown as {
	quickJoinInvoke: (command: string, args?: { instanceId: string }) => Promise<unknown>
}
const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		let source: string
		if (specifier === '@tauri-apps/api/core') {
			source = 'export const invoke = (...args) => globalThis.quickJoinInvoke(...args)'
		} else if (specifier.endsWith('/skin-site-session.ts')) {
			source = `
				export const skinSiteUser = { value: { uuid: 'user' } }
				export const skinSiteStatus = { value: 'signed-in' }
				export const skinSitePlayers = { value: [] }
				export const requestSkinSiteDownloadToken = async () => 'test'
				export const waitForSkinSiteSession = async () => {}
				export const requestSkinSitePlayers = async () => {}
			`
		} else if (specifier === './instance-player.ts') {
			source = 'export const authenticateInstancePlayer = async () => {}'
		} else {
			return nextResolve(specifier, context)
		}
		return { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true }
	},
})
const { useStarLightQuickJoin } = await import('./useStarLightQuickJoin.ts')
const { useHostedCreation, forgetHostedCreation } = await import('./useHostedCreation.ts')
const { hostedInstallFailures, dismissHostedInstallFailure } =
	await import('./hosted-install-errors.ts')
hooks.deregister()

const lookup = 'plugin:install|hosted_quick_join_instance'
const create = 'plugin:install|hosted_create_for_quick_join'
const sync = 'plugin:install|hosted_sync'

function setup() {
	const routes: unknown[] = []
	const calls: string[] = []
	const synced: string[] = []
	const api = {
		find: async (): Promise<string | null> => null,
		create: async () => ({ instanceId: 'new', created: true }),
		sync: async () => ({}),
	}
	platform.quickJoinInvoke = async (command, args) => {
		calls.push(command)
		switch (command) {
			case lookup:
				return api.find()
			case create:
				return api.create()
			case sync:
				synced.push(args!.instanceId)
				return api.sync()
			case 'plugin:install|hosted_has_game_account':
				return true
			case 'plugin:install|hosted_set_session':
				return
			default:
				assert.fail('unexpected command ' + command)
		}
	}
	const joiner = useStarLightQuickJoin({
		push: async (to) => {
			routes.push(to)
		},
	})
	return { ...joiner, api, routes, calls, synced }
}

test.afterEach(() => {
	const creation = useHostedCreation()
	assert.equal(creation.installing.value, false)
	if (creation.createdInstance.value) forgetHostedCreation(creation.createdInstance.value)
	for (const failure of hostedInstallFailures.value) dismissHostedInstallFailure(failure.id)
})

test('an existing instance is opened without any account, download or creation request', async () => {
	const { api, join, calls, routes } = setup()
	api.find = async () => 'local:existing'
	assert.equal(await join('check'), undefined)
	assert.deepEqual(calls, [lookup])
	assert.deepEqual(routes, [{ path: '/instance/local%3Aexisting/', query: { quickConfirm: '1' } }])
})

test('an instance appearing while the confirmation is open is reused before authentication', async () => {
	const { api, join, calls, routes } = setup()
	assert.equal(await join('check'), 'confirm-install')
	api.find = async () => 'appeared'
	await join('launch')
	assert.deepEqual(calls, [lookup, lookup])
	assert.deepEqual(routes, [{ path: '/instance/appeared/', query: { quickConfirm: '1' } }])
})

test('a hit during the native final check skips sync and honors download only', async () => {
	const { api, join, calls, routes, synced } = setup()
	api.create = async () => ({ instanceId: 'other', created: false })
	await join('download')
	assert.ok(calls.includes(create))
	assert.deepEqual(synced, [])
	assert.deepEqual(routes, [{ path: '/instance/other/', query: {} }])
	assert.equal(useHostedCreation().createdInstance.value, undefined)
})

test('double confirmation schedules one download and only launches after it completes', async (t) => {
	const { api, join, calls, routes, synced, checking } = setup()
	const busy: boolean[] = []
	const stop = watch(useHostedCreation().installing, (value) => busy.push(value), { flush: 'sync' })
	t.after(() => stop())
	const started = deferred<void>()
	const pending = deferred<object>()
	api.sync = () => {
		started.resolve()
		return pending.promise
	}
	const first = join('launch')
	await join('launch')
	await started.promise
	assert.equal(checking.value, true)
	assert.deepEqual(routes, ['/downloads'])
	pending.resolve({})
	await first
	assert.equal(calls.filter((command) => command === create).length, 1)
	assert.deepEqual(synced, ['new'])
	assert.deepEqual(routes, ['/downloads', { path: '/instance/new/', query: { quickLaunch: '1' } }])
	assert.equal(checking.value, false)
	assert.deepEqual(busy, [true, false])
	assert.equal(useHostedCreation().createdInstance.value, undefined)
})

test('download only opens the newly installed instance without launching it', async () => {
	const { join, routes, synced } = setup()
	await join('download')
	assert.deepEqual(synced, ['new'])
	assert.deepEqual(routes, ['/downloads', { path: '/instance/new/', query: {} }])
})

test('a concurrent download only redirects clicks for that same instance', async () => {
	const { api, join, routes, calls, synced } = setup()
	const pending = deferred<object>()
	api.sync = () => pending.promise
	const target = await useHostedCreation().beginQuickJoin()
	try {
		api.find = async () => 'ready'
		await join('check')
		api.find = async () => 'new'
		await join('check')
		assert.deepEqual(routes, [
			{ path: '/instance/ready/', query: { quickConfirm: '1' } },
			'/downloads',
		])
		assert.equal(calls.filter((command) => command === create).length, 1)
		assert.deepEqual(synced, ['new'])
	} finally {
		pending.resolve({})
		await target?.download
	}
})

test('a retry after creation failure checks for an existing instance again', async () => {
	const { api, join, calls, routes, synced } = setup()
	api.create = async () => {
		throw new Error('connection lost after creation')
	}
	await join('launch')
	assert.equal(hostedInstallFailures.value.length, 1)
	api.find = async () => 'recovered'
	await hostedInstallFailures.value[0]!.retry!()
	assert.deepEqual(routes, [{ path: '/instance/recovered/', query: {} }])
	assert.equal(calls.filter((command) => command === create).length, 1)
	assert.deepEqual(synced, [])
})

test('lookup failure does not offer installation and the next click can recover', async () => {
	const { api, join, calls, routes, checking } = setup()
	api.find = async () => {
		throw new Error('read failed')
	}
	await assert.rejects(join('check'), /read failed/)
	assert.equal(checking.value, false)
	assert.deepEqual(routes, [])
	api.find = async () => 'recovered'
	await join('check')
	assert.deepEqual(calls, [lookup, lookup])
	assert.deepEqual(routes, [{ path: '/instance/recovered/', query: { quickConfirm: '1' } }])
})

test('a retry after sync failure stays on the same instance', async () => {
	const { api, join, calls, routes, synced } = setup()
	api.sync = async () => {
		throw new Error('connection failed')
	}
	await join('launch')
	assert.deepEqual(routes, ['/downloads'])
	assert.equal(hostedInstallFailures.value.length, 1)
	api.sync = async () => ({})
	await hostedInstallFailures.value[0]!.retry!()
	assert.deepEqual(synced, ['new', 'new'])
	assert.equal(calls.filter((command) => command === create).length, 1)
	assert.equal(useHostedCreation().completed.value, true)
})
