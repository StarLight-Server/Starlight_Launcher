import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

import { deferred } from '../test/deferred.ts'

type FetchHandler = (url: string, options: RequestInit) => Promise<Response>
const testGlobal = globalThis as unknown as {
	skinSiteTestFetch: FetchHandler
	skinSiteTestHead: (texture: string) => Promise<string>
}
const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === '@/helpers/skin-site-render') {
			const renderer = new URL('../helpers/skin-site-render.ts', import.meta.url).href
			return {
				url: `data:text/javascript,${encodeURIComponent(`export { fetchImageAsDataUrl } from ${JSON.stringify(renderer)}; export const renderSkinHead=texture=>globalThis.skinSiteTestHead(texture)`)}`,
				shortCircuit: true,
			}
		}
		if (specifier === '@tauri-apps/plugin-http') {
			return {
				url: 'data:text/javascript,export const fetch=(...args)=>globalThis.skinSiteTestFetch(...args)',
				shortCircuit: true,
			}
		}
		if (specifier.startsWith('@/')) {
			return nextResolve(new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href, context)
		}
		return nextResolve(specifier, context)
	},
})
const session = await import('./skin-site-session.ts')
hooks.deregister()

const user = { uuid: 'owner', username: 'Player', permissions: [] }
const ok = (payload: unknown) => Response.json({ payload })
const storage = new Map<string, string>()
const tokenKey = 'starlight-skin-site-token'
let calls: Array<{ path: string; token: string | undefined }> = []
let respond: FetchHandler

test.beforeEach(() => {
	storage.clear()
	Object.defineProperty(globalThis, 'localStorage', {
		configurable: true,
		value: {
			getItem: (key: string) => storage.get(key) ?? null,
			setItem: (key: string, value: string) => storage.set(key, value),
			removeItem: (key: string) => storage.delete(key),
		},
	})
	calls = []
	respond = async (url) => {
		if (url.endsWith('/user/refresh')) return ok({ username: 'Player', jwt: 'fresh-token' })
		if (url.endsWith('/user')) return ok(user)
		return ok([])
	}
	testGlobal.skinSiteTestFetch = async (url, options = {}) => {
		calls.push({
			path: new URL(url).pathname,
			token: (options.headers as Record<string, string>)?.Authorization,
		})
		return respond(url, options)
	}
	session.resetSkinSiteSession()
})

test.afterEach(async () => {
	session.signOutSkinSite()
	await new Promise((resolve) => setImmediate(resolve))
	Reflect.deleteProperty(globalThis, 'localStorage')
})

test('startup renews the stored JWT before loading the user with the new token', async () => {
	storage.set(tokenKey, 'old-token')
	await session.initSkinSiteSession()
	assert.deepEqual(calls.slice(0, 2), [
		{ path: '/starlight/user/refresh', token: 'Bearer old-token' },
		{ path: '/starlight/user', token: 'Bearer fresh-token' },
	])
	assert.equal(storage.get(tokenKey), 'fresh-token')
	assert.equal(session.skinSiteStatus.value, 'signed-in')
})

test('simultaneous startup consumers share one refresh', async () => {
	storage.set(tokenKey, 'old-token')
	await Promise.all([
		session.initSkinSiteSession(),
		session.initSkinSiteSession(),
		session.waitForSkinSiteSession(),
	])
	assert.equal(calls.filter((call) => call.path.endsWith('/refresh')).length, 1)
})

test('startup without a stored token does not make authenticated requests', async () => {
	await session.initSkinSiteSession()
	assert.equal(session.skinSiteStatus.value, 'signed-out')
	assert.deepEqual(calls, [])
})

test('an expired token is cleared when renewal is rejected', async () => {
	storage.set(tokenKey, 'expired-token')
	respond = async () => Response.json({ errorMessage: 'Expired' }, { status: 401 })
	await session.initSkinSiteSession()
	assert.equal(storage.has(tokenKey), false)
	assert.equal(session.skinSiteStatus.value, 'signed-out')
	assert.equal(calls.length, 1)
})

test('temporary renewal failure preserves the token and allows startup retry', async () => {
	storage.set(tokenKey, 'old-token')
	respond = async () => Response.json({ errorMessage: 'Unavailable' }, { status: 503 })
	await session.initSkinSiteSession()
	assert.equal(session.skinSiteStatus.value, 'error')
	assert.equal(storage.get(tokenKey), 'old-token')
	respond = async (url) =>
		url.endsWith('/refresh')
			? ok({ jwt: 'fresh-token' })
			: url.endsWith('/user')
				? ok(user)
				: ok([])
	await session.initSkinSiteSession()
	assert.equal(session.skinSiteStatus.value, 'signed-in')
})

test('a late refresh cannot restore a session after sign-out', async () => {
	storage.set(tokenKey, 'old-token')
	let finish!: (response: Response) => void
	respond = () =>
		new Promise((resolve) => {
			finish = resolve
		})
	const initializing = session.initSkinSiteSession()
	await new Promise((resolve) => setImmediate(resolve))
	session.signOutSkinSite()
	finish(ok({ username: 'Player', jwt: 'late-token' }))
	await initializing
	assert.equal(storage.has(tokenKey), false)
	assert.equal(session.skinSiteStatus.value, 'signed-out')
	assert.equal(session.skinSiteUser.value, null)
})

test('a malformed refresh response never replaces the saved token', async () => {
	storage.set(tokenKey, 'old-token')
	respond = async () => ok({ username: 'Player' })
	await session.initSkinSiteSession()
	assert.equal(storage.get(tokenKey), 'old-token')
	assert.equal(session.skinSiteStatus.value, 'error')
})

test('a failed sign-in attempt does not invalidate a pending startup renewal', async () => {
	storage.set(tokenKey, 'old-token')
	let finish!: (response: Response) => void
	respond = async (url) => {
		if (url.endsWith('/refresh'))
			return new Promise((resolve) => {
				finish = resolve
			})
		if (url.endsWith('/login'))
			return Response.json({ errorMessage: 'Invalid password' }, { status: 401 })
		return url.endsWith('/user') ? ok(user) : ok([])
	}
	const initializing = session.initSkinSiteSession()
	await new Promise((resolve) => setImmediate(resolve))
	await session.signInSkinSite({ username: 'Player', password: 'wrong', clientId: 'captcha' })
	finish(ok({ username: 'Player', jwt: 'fresh-token' }))
	await initializing
	assert.equal(session.skinSiteStatus.value, 'signed-in')
	assert.equal(storage.get(tokenKey), 'fresh-token')
})

test('rejection of an old startup token does not discard a new successful login', async () => {
	storage.set(tokenKey, 'expired-token')
	let finishRefresh!: (response: Response) => void
	let finishLogin!: (response: Response) => void
	respond = async (url) => {
		if (url.endsWith('/refresh'))
			return new Promise((resolve) => {
				finishRefresh = resolve
			})
		if (url.endsWith('/login'))
			return new Promise((resolve) => {
				finishLogin = resolve
			})
		return url.endsWith('/user') ? ok(user) : ok([])
	}
	const initializing = session.initSkinSiteSession()
	const signingIn = session.signInSkinSite({
		username: 'Player',
		password: 'valid',
		clientId: 'captcha',
	})
	await new Promise((resolve) => setImmediate(resolve))
	finishRefresh(Response.json({ errorMessage: 'Expired' }, { status: 401 }))
	await initializing
	finishLogin(ok({ username: 'Player', jwt: 'login-token' }))
	await signingIn
	assert.equal(session.skinSiteStatus.value, 'signed-in')
	assert.equal(storage.get(tokenKey), 'login-token')
})

test('explicit sign-out discards a late successful login', async () => {
	let finishLogin!: (response: Response) => void
	respond = () =>
		new Promise((resolve) => {
			finishLogin = resolve
		})
	const signingIn = session.signInSkinSite({
		username: 'Player',
		password: 'valid',
		clientId: 'captcha',
	})
	await new Promise((resolve) => setImmediate(resolve))
	session.signOutSkinSite()
	finishLogin(ok({ username: 'Player', jwt: 'late-login-token' }))
	await signingIn
	assert.equal(session.skinSiteStatus.value, 'signed-out')
	assert.equal(storage.has(tokenKey), false)
})

const player = { uuid: 'player', name: 'Player', isMojang: false }

const login = { username: 'Player', password: 'test', clientId: 'captcha' }

test('an unusable login result cannot replace an existing account or its saved token', async () => {
	storage.set(tokenKey, 'old-token')
	await session.initSkinSiteSession()
	respond = async () => ok({ username: 'Player', jwt: '   ' })
	const result = await session.signInSkinSite(login)
	assert.equal(result.success, false)
	assert.equal(storage.get(tokenKey), 'fresh-token')
	assert.equal(session.skinSiteUser.value?.uuid, user.uuid)
})

test('a rejected new credential does not produce a signed-in placeholder account', async () => {
	respond = async (url) =>
		url.endsWith('/login')
			? ok({ username: 'Player', jwt: 'rejected' })
			: Response.json({ errorMessage: 'Rejected' }, { status: 401 })
	const result = await session.signInSkinSite(login)
	assert.equal(result.success, false)
	assert.equal(session.skinSiteStatus.value, 'signed-out')
	assert.equal(session.skinSiteUser.value, null)
	assert.equal(storage.has(tokenKey), false)
})

test('a temporary profile error is retryable without displaying a signed-in placeholder', async () => {
	respond = async (url) =>
		url.endsWith('/login')
			? ok({ username: 'Player', jwt: 'retry-token' })
			: Response.json({ errorMessage: 'Try again' }, { status: 503 })
	const result = await session.signInSkinSite(login)
	assert.equal(result.success, false)
	assert.equal(session.skinSiteStatus.value, 'error')
	assert.equal(session.skinSiteUser.value, null)
	assert.equal(storage.get(tokenKey), 'retry-token')
	respond = async (url) =>
		url.endsWith('/refresh') ? ok({ jwt: 'renewed' }) : url.endsWith('/user') ? ok(user) : ok([])
	await session.initSkinSiteSession()
	assert.deepEqual(session.skinSiteUser.value, user)
})

test('registration verifies the returned token without submitting the captcha twice', async () => {
	respond = async (url) => {
		if (url.endsWith('/register')) return ok({ username: 'Player', jwt: 'registration-token' })
		if (url.endsWith('/user')) return ok(user)
		if (url.endsWith('/player')) return ok([])
		return Response.json({ errorMessage: 'Captcha already used' }, { status: 403 })
	}
	const result = await session.registerSkinSite({
		clientId: 'used-once',
		email: 'example@example.invalid',
		emailVerifyCode: 'fixture',
		password: 'fixture',
	})
	await session.waitForSkinSiteSession()
	assert.equal(result.success, true)
	assert.equal(session.skinSiteUser.value?.uuid, user.uuid)
	assert.equal(storage.get(tokenKey), 'registration-token')
	assert.deepEqual(calls, [
		{ path: '/starlight/register', token: undefined },
		{ path: '/starlight/user', token: 'Bearer registration-token' },
		{ path: '/starlight/skin/player', token: 'Bearer registration-token' },
	])
})

test('other views wait for login verification without a second token renewal', async () => {
	const profile = deferred<Response>()
	respond = async (url) => {
		if (url.endsWith('/login')) return ok({ username: 'Player', jwt: 'new-token' })
		if (url.endsWith('/user')) return profile.promise
		return ok([])
	}
	const attempt = session.signInSkinSite(login)
	await new Promise((resolve) => setImmediate(resolve))
	const other = session.waitForSkinSiteSession()
	assert.equal(session.skinSiteStatus.value, 'checking')
	profile.resolve(ok(user))
	await Promise.all([attempt, other])
	assert.equal(session.skinSiteStatus.value, 'signed-in')
	assert.equal(calls.filter((call) => call.path.endsWith('/refresh')).length, 0)
	assert.equal(calls.filter((call) => call.path.endsWith('/user')).length, 1)
})

test('signing out while a login is being verified suppresses its success notification', async () => {
	const profile = deferred<Response>()
	respond = async (url) =>
		url.endsWith('/login') ? ok({ username: 'Player', jwt: 'new-token' }) : profile.promise
	const attempt = session.signInSkinSite(login)
	await new Promise((resolve) => setImmediate(resolve))
	session.signOutSkinSite()
	profile.resolve(ok(user))
	const result = await attempt
	assert.ok(!result.success && result.errorType === 'Superseded')
	assert.equal(session.skinSiteStatus.value, 'signed-out')
	assert.equal(storage.has(tokenKey), false)
})

test('login cannot silently authenticate against an old token if storage is read-only', async (t) => {
	storage.set(tokenKey, 'saved-token')
	t.mock.method(localStorage, 'setItem', () => {
		throw new Error('unavailable')
	})
	respond = async () => ok({ username: 'Player', jwt: 'cannot-save' })
	const result = await session.signInSkinSite(login)
	assert.ok(!result.success && result.errorType === 'StorageError')
	assert.equal(storage.get(tokenKey), 'saved-token')
	assert.equal(calls.length, 1)
})

async function startWithPendingPlayers() {
	const pending = deferred<Response>()
	storage.set(tokenKey, 'old-token')
	respond = async (url) => {
		if (url.endsWith('/starlight/skin/player')) return pending.promise
		if (url.endsWith('/user')) return ok(user)
		return ok({ jwt: 'token' })
	}
	await session.initSkinSiteSession()
	return { pending, request: session.requestSkinSitePlayers() }
}

test('sign-out discards the old player list before loading any textures', async () => {
	const { pending, request } = await startWithPendingPlayers()
	session.signOutSkinSite()
	const signedOut = session.requestSkinSitePlayers()
	const rejected = assert.rejects(signedOut, /请先登录/)
	pending.resolve(ok([player]))
	await rejected
	assert.deepEqual(await request, [])
	assert.equal(session.skinSitePlayersStatus.value, 'idle')
	assert.deepEqual(session.skinSitePlayers.value, [])
	assert.ok(!calls.some((call) => call.path.includes('/player/skin/')))
})

test('an older list cannot clear a replacement request or publish its error', async () => {
	const { pending, request } = await startWithPendingPlayers()
	const newer = deferred<Response>()
	respond = async (url) => (url.endsWith('/starlight/skin/player') ? newer.promise : ok({}))
	const reload = session.reloadSkinSitePlayers()
	pending.resolve(Response.json({ errorMessage: 'Old error' }, { status: 503 }))
	assert.deepEqual(await request, [])
	assert.equal(session.skinSitePlayersStatus.value, 'checking')
	assert.equal(session.requestSkinSitePlayers(), reload)
	newer.resolve(ok([player]))
	await reload
	assert.equal(session.skinSitePlayersStatus.value, 'ready')
	assert.equal(session.skinSitePlayers.value[0].uuid, player.uuid)
})

test('a texture arriving after an account change cannot replace the new players', async () => {
	const { pending, request } = await startWithPendingPlayers()
	const texture = deferred<Response>()
	const started = deferred<void>()
	respond = async (url) => {
		if (url.endsWith('/player/skin/player')) {
			started.resolve()
			return texture.promise
		}
		if (url.endsWith('/login')) return ok({ username: 'New', jwt: 'new-token' })
		if (url.endsWith('/user')) return ok({ ...user, uuid: 'new-user', username: 'New' })
		if (url.endsWith('/starlight/skin/player')) return ok([{ ...player, uuid: 'new-player' }])
		return ok({})
	}
	pending.resolve(ok([player]))
	await started.promise
	await session.signInSkinSite({ username: 'New', password: 'test', clientId: 'test' })
	await new Promise((resolve) => setImmediate(resolve))
	texture.resolve(ok({}))
	await request
	assert.equal(session.skinSitePlayers.value[0]?.uuid, 'new-player')
	assert.equal(session.skinSitePlayersStatus.value, 'ready')
	assert.equal(session.skinSiteUser.value?.uuid, 'new-user')
})

test('sign-out while preparing a texture prevents an upload with a different session', async (t) => {
	const { pending, request } = await startWithPendingPlayers()
	pending.resolve(ok([player]))
	await request
	const png = deferred<Response>()
	t.mock.method(globalThis, 'fetch', () => png.promise)
	const upload = session.requestSkinSiteSkinUpdate(
		player.uuid,
		'data:image/png;base64,AA==',
		'slim',
	)
	session.signOutSkinSite()
	png.resolve(new Response(new Uint8Array([0])))
	await assert.rejects(upload, /登录/)
	assert.ok(!calls.some((call) => call.path.endsWith('/SKIN')))
})

test('player heads are cropped from one downloaded local texture rather than a cross-origin image', async (t) => {
	const textureUrl = 'https://skin.starlight.cool/yggdrasil/textures/test'
	const textureData = 'data:image/png;base64,iVBORw=='
	const previousReader = Object.getOwnPropertyDescriptor(globalThis, 'FileReader')
	Object.defineProperty(globalThis, 'FileReader', {
		configurable: true,
		value: class {
			result: string | null = null
			onload?: () => void
			readAsDataURL(blob: Blob) {
				void blob.arrayBuffer().then((bytes) => {
					this.result = `data:${blob.type};base64,${Buffer.from(bytes).toString('base64')}`
					this.onload?.()
				})
			}
		},
	})
	t.after(() => {
		if (previousReader) Object.defineProperty(globalThis, 'FileReader', previousReader)
		else Reflect.deleteProperty(globalThis, 'FileReader')
	})
	t.mock.method(globalThis, 'fetch', async () => {
		throw new TypeError('Cross-origin image request blocked')
	})
	testGlobal.skinSiteTestHead = async (source) => {
		if (source !== textureData) throw new Error('Cross-origin canvas image blocked')
		return 'data:image/png;base64,local-head'
	}
	respond = async (url) => {
		if (url === textureUrl)
			return new Response(new Uint8Array([137, 80, 78, 71]), {
				headers: { 'Content-Type': 'image/png' },
			})
		if (url.endsWith('/player/skin/player'))
			return ok({
				skin: textureUrl,
				cape: 'https://skin.starlight.cool/yggdrasil/textures/cape',
				elytra: 'https://skin.starlight.cool/yggdrasil/textures/elytra',
				model: 'slim',
			})
		if (url.endsWith('/player')) return ok([{ uuid: 'player', name: 'Player', isMojang: false }])
		return url.endsWith('/user') ? ok(user) : ok({ jwt: 'token' })
	}
	storage.set(tokenKey, 'old-token')
	await session.initSkinSiteSession()
	const [player] = await session.requestSkinSitePlayers()
	assert.equal(player.skinState, 'ready')
	assert.equal(player.skinDataUrl, textureData)
	assert.equal(player.headDataUrl, 'data:image/png;base64,local-head')
	assert.equal(player.model, 'slim')
	assert.equal(player.capeUrl, 'https://skin.starlight.cool/yggdrasil/textures/cape')
	assert.equal(player.elytraUrl, 'https://skin.starlight.cool/yggdrasil/textures/elytra')
	assert.equal(calls.filter((call) => call.path === '/yggdrasil/textures/test').length, 1)
})
