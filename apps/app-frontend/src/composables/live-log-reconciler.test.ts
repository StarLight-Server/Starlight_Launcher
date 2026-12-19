import assert from 'node:assert/strict'
import test from 'node:test'

import {
	createLiveLogReconciler,
	type LiveLogSnapshot,
} from './live-log-reconciler.ts'

test('merges the authoritative snapshot with queued events without gaps or duplicates', async () => {
	let resolveSnapshot!: (snapshot: LiveLogSnapshot) => void
	const displayed: number[] = []
	const reconciler = createLiveLogReconciler(
		() =>
			new Promise((resolve) => {
				resolveSnapshot = resolve
			}),
		(snapshot) => {
			displayed.splice(
				0,
				displayed.length,
				...snapshot.lines.map((line) => line.sequence),
			)
		},
		(event) => displayed.push(event.last_sequence),
	)

	const syncing = reconciler.sync()
	reconciler.accept({ first_sequence: 3, last_sequence: 3 })
	resolveSnapshot({
		lines: [
			{ sequence: 1, message: 'one' },
			{ sequence: 2, message: 'two' },
		],
		last_sequence: 2,
	})
	await syncing
	assert.deepEqual(displayed, [1, 2, 3])

	await reconciler.accept({ first_sequence: 3, last_sequence: 3 })
	assert.deepEqual(displayed, [1, 2, 3])
})

test('resynchronizes when an event sequence reveals a missed batch', async () => {
	const displayed: number[] = []
	let loads = 0
	const reconciler = createLiveLogReconciler(
		async () => {
			loads++
			return {
				lines: [1, 2, 3, 4].map((sequence) => ({
					sequence,
					message: String(sequence),
				})),
				last_sequence: 4,
			}
		},
		(snapshot) => {
			displayed.splice(
				0,
				displayed.length,
				...snapshot.lines.map((line) => line.sequence),
			)
		},
		(event) => displayed.push(event.last_sequence),
	)

	await reconciler.accept({ first_sequence: 4, last_sequence: 4 })
	assert.equal(loads, 1)
	assert.deepEqual(displayed, [1, 2, 3, 4])
})

test('keeps an event delivered in the microtask immediately after snapshot replacement', async () => {
	const displayed: number[] = []
	const reconciler = createLiveLogReconciler(
		async () => ({ lines: [], last_sequence: 10 }),
		() => {
			queueMicrotask(() => reconciler.accept({ first_sequence: 11, last_sequence: 11 }))
		},
		(event) => displayed.push(event.last_sequence),
	)

	await reconciler.sync()
	assert.deepEqual(displayed, [11])
})

test('an explicit refresh queued behind a failed snapshot still runs', async () => {
	let loads = 0
	const displayed: number[] = []
	const reconciler = createLiveLogReconciler(
		async () => {
			if (++loads === 1) throw new Error('unavailable')
			return { lines: [], last_sequence: 5 }
		},
		(snapshot) => displayed.push(snapshot.last_sequence),
		() => assert.fail('unexpected event'),
	)
	const first = reconciler.sync()
	const refresh = reconciler.resync()
	await assert.rejects(first, /unavailable/)
	await refresh
	assert.deepEqual(displayed, [5])
})

test('disposing during a snapshot cancels pending refreshes and ignores later sync calls', async () => {
	let loads = 0
	const reconciler = createLiveLogReconciler(
		async () => {
			loads++
			return { lines: [], last_sequence: 0 }
		},
		() => assert.fail('disposed snapshot'),
		() => assert.fail('disposed event'),
	)
	const first = reconciler.sync()
	const refresh = reconciler.resync()
	reconciler.dispose()
	await Promise.all([first, refresh])
	await reconciler.sync()
	assert.equal(loads, 1)
})

test('recovers a queued event after a failed sync even if the missing batch arrives next', async () => {
	let loads = 0
	const displayed: number[] = []
	const reconciler = createLiveLogReconciler(
		async () => {
			if (++loads === 1) throw new Error('unavailable')
			return { lines: [{ sequence: 1, message: 'one' }], last_sequence: 1 }
		},
		(snapshot) => displayed.push(snapshot.last_sequence),
		(event) => displayed.push(event.last_sequence),
	)
	await assert.rejects(reconciler.accept({ first_sequence: 2, last_sequence: 2 })!, /unavailable/)
	await reconciler.accept({ first_sequence: 1, last_sequence: 1 })
	assert.deepEqual(displayed, [1, 2])
})
