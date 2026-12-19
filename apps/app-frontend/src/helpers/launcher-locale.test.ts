import assert from 'node:assert/strict'
import test from 'node:test'

import { deferred } from '../test/deferred.ts'
import { createLocaleSwitcher } from './launcher-locale.ts'

test('bundled locales and previously installed messages need no import', async () => {
	const active = { value: 'en-US' }
	const installs: string[] = []
	const change = createLocaleSwitcher(active, ['en-US', 'zh-CN'], async (code) => {
		installs.push(code)
	})

	await change('zh-CN')
	assert.equal(active.value, 'zh-CN')
	await change('fr-FR')
	await change('en-US')
	await change('fr-FR')
	assert.equal(active.value, 'fr-FR')
	assert.deepEqual(installs, ['fr-FR'])
})

test('concurrent changes share the import and only save the latest choice', async () => {
	const pending = deferred<void>()
	const active = { value: 'en-US' }
	let count = 0
	const change = createLocaleSwitcher(active, ['en-US'], () => {
		count++
		return pending.promise
	})
	let saves = 0
	const save = async () => {
		saves++
	}

	const first = change('de-DE', save)
	const second = change('de-DE', save)
	assert.equal(active.value, 'en-US')
	assert.equal(count, 1)
	pending.resolve()
	await Promise.all([first, second])
	assert.equal(active.value, 'de-DE')
	assert.equal(saves, 1)
})

test('a slow import cannot overwrite a later switch to a bundled language', async () => {
	const pending = deferred<void>()
	const active = { value: 'en-US' }
	const change = createLocaleSwitcher(active, ['en-US', 'zh-CN'], () => pending.promise)
	const old = change('zh-TW', async () => assert.fail('stale choice persisted'))
	await change('zh-CN')
	pending.resolve()
	await old
	assert.equal(active.value, 'zh-CN')
})

test('failed imports can be retried and a failed save keeps the previous language', async () => {
	const active = { value: 'en-US' }
	let attempts = 0
	const change = createLocaleSwitcher(active, ['en-US'], async () => {
		if (++attempts === 1) throw new Error('missing file')
	})
	await assert.rejects(
		change('ja-JP', async () => assert.fail('saved too early')),
		/missing file/,
	)
	assert.equal(active.value, 'en-US')

	const save = deferred<void>()
	const retry = change('ja-JP', () => save.promise)
	assert.equal(active.value, 'en-US')
	save.reject(new Error('save failed'))
	await assert.rejects(retry, /save failed/)
	assert.equal(active.value, 'en-US')
	await change('ja-JP')
	assert.equal(active.value, 'ja-JP')
	assert.equal(attempts, 2)
})
