import { Resource } from '@tauri-apps/api/core'
import assert from 'node:assert/strict'
import test from 'node:test'

import { releaseUnusedUpdate, shouldDelayAppUpdate } from './app-update-policy.ts'

const now = Date.parse('2026-10-21T08:00:00Z')
const recent = { publishedAt: '2026-10-21T07:00:00Z' }

test('administrator rollbacks bypass the normal release waiting period', () => {
	assert.equal(shouldDelayAppUpdate({ ...recent, rollback: true }, 'release', false, now), false)
	assert.equal(shouldDelayAppUpdate({ rollback: true }, 'release', false, now), false)
})

test('ordinary releases retain the 24-hour delay and missing dates remain delayed', () => {
	assert.equal(shouldDelayAppUpdate(recent, 'release', false, now), true)
	assert.equal(shouldDelayAppUpdate({}, 'release', false, now), true)
	assert.equal(
		shouldDelayAppUpdate({ publishedAt: '2026-10-20T08:00:00Z' }, 'release', false, now),
		false,
	)
})

test('beta, forced updates and immediate fetching still bypass the delay', () => {
	assert.equal(shouldDelayAppUpdate(recent, 'beta', false, now), false)
	assert.equal(shouldDelayAppUpdate({ ...recent, forceUpdate: true }, 'release', false, now), false)
	assert.equal(shouldDelayAppUpdate(recent, 'release', true, now), false)
})

test('repeated checks release ignored handles while the selected download stays usable', async (t) => {
	const closed: number[] = []
	t.mock.method(Resource.prototype, 'close', async function (this: Resource) {
		closed.push(this.rid)
	})
	const active = { rid: 7 }
	await releaseUnusedUpdate(null, active)
	await releaseUnusedUpdate(active, active)
	await releaseUnusedUpdate({ rid: 8 }, active)
	await releaseUnusedUpdate({ rid: 9 }, active)
	assert.deepEqual(closed, [8, 9])
	await releaseUnusedUpdate(active)
	assert.deepEqual(closed, [8, 9, 7])
})

test('an unavailable webview during cleanup does not fail the update check', async (t) => {
	t.mock.method(Resource.prototype, 'close', async () => {
		throw new Error('webview closed')
	})
	const warn = t.mock.method(console, 'warn', () => {})
	await releaseUnusedUpdate({ rid: 0 })
	assert.equal(warn.mock.callCount(), 1)
})
