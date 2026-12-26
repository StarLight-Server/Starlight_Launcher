import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

import { deferred } from '../test/deferred.ts'

type Result = { instance_id: string; combined_log: string }
const requests: ReturnType<typeof deferred<Result>>[] = []
const testGlobal = globalThis as unknown as { analyzeTestCrash: () => Promise<Result> }
testGlobal.analyzeTestCrash = () => {
	const request = deferred<Result>()
	requests.push(request)
	return request.promise
}
const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === '@/helpers/logs') {
			return {
				url: 'data:text/javascript,export const analyze_crash=()=>globalThis.analyzeTestCrash()',
				shortCircuit: true,
			}
		}
		return nextResolve(specifier, context)
	},
})
const { useCrashAnalysis } = await import('./useCrashAnalysis.ts')
hooks.deregister()
test.beforeEach(() => {
	requests.length = 0
})

test('launching again invalidates a pending crash analysis', async () => {
	const view = useCrashAnalysis('game')
	const old = view.refresh()
	view.clear()
	requests[0].resolve({ instance_id: 'game', combined_log: 'previous run' })
	assert.equal(await old, null)
	assert.equal(view.analysis.value, null)
	assert.equal(view.loading.value, false)
})

test('a previous failure cannot clear the next run or surface a stale error', async () => {
	const view = useCrashAnalysis('restarted')
	const old = view.refresh()
	view.clear()
	const current = view.refresh()
	assert.equal(requests.length, 2)
	requests[0].reject(new Error('previous error'))
	assert.equal(await old, null)
	assert.equal(view.loading.value, true)
	assert.equal(view.error.value, null)
	const shared = view.refresh()
	assert.equal(requests.length, 2)
	requests[1].resolve({ instance_id: 'restarted', combined_log: 'new run' })
	await Promise.all([current, shared])
	assert.equal(view.analysis.value?.combined_log, 'new run')
	assert.equal(view.loading.value, false)
})

test('clearing one instance leaves another instance and current failures intact', async () => {
	const first = useCrashAnalysis('first')
	const second = useCrashAnalysis('second')
	const old = first.refresh()
	const current = second.refresh()
	first.clear()
	assert.equal(first.loading.value, false)
	assert.equal(second.loading.value, true)
	requests[0].resolve({ instance_id: 'first', combined_log: 'old' })
	await old
	const failure = new Error('current error')
	requests[1].reject(failure)
	await assert.rejects(current, /current error/)
	assert.equal(second.error.value, failure)
	assert.equal(second.loading.value, false)
})
