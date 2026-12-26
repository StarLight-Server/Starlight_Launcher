import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'

import { deferred } from '../test/deferred.ts'

type LogEntry = { log_type: string; filename: string; output?: string }
const testGlobal = globalThis as unknown as {
	listTestLogs: () => Promise<LogEntry[]>
	readTestLog: (id: string, type: string, file: string) => Promise<string>
}
const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === '@modrinth/ui') {
			const state = new URL(
				'../../../../packages/ui/src/composables/console-state.ts',
				import.meta.url,
			)
			return nextResolve(state.href, context)
		}
		if (specifier === '@/helpers/logs') {
			const source = `
				export const get_logs = () => globalThis.listTestLogs()
				export const get_output_by_filename = (...args) => globalThis.readTestLog(...args)
				export const get_live_log_buffer = async () => ''
export const get_minecraft_latest_log_cursor = async () => ({ output: '' })
				export const clear_log_buffer = async () => {}
			`
			return { url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true }
		}
		if (specifier === './console-history') return nextResolve(specifier + '.ts', context)
		return nextResolve(specifier, context)
	},
})
const { useInstanceConsole } = await import('./useInstanceConsole.ts')
hooks.deregister()

const first = { log_type: 'InfoLog', filename: 'same.log' }
const second = { log_type: 'CrashReport', filename: 'same.log' }

test('a list from before invalidation cannot replace the new list', async (t) => {
	const view = useInstanceConsole('test')
	t.after(view.destroy)
	const old = deferred<LogEntry[]>()
	testGlobal.listTestLogs = () => old.promise
	const pending = view.getHistoricalLogs()
	view.invalidate()
	testGlobal.listTestLogs = async () => [second]
	assert.deepEqual(await view.getHistoricalLogs(), [second])
	old.resolve([first])
	assert.equal(await pending, null)
	assert.deepEqual(await view.getHistoricalLogs(), [second])
})

test('late reads do not overwrite the selected log, even with the same filename', async (t) => {
	const view = useInstanceConsole('test')
	t.after(view.destroy)
	const old = deferred<string>()
	testGlobal.readTestLog = async (_, type) => (type === first.log_type ? old.promise : 'second')
	const pending = view.selectHistoricalLog(first)
	await view.selectHistoricalLog(second)
	old.resolve('first')
	await pending
	assert.deepEqual(
		view.historicalConsole.output.value.map((line) => line.text),
		['second'],
	)
})

test('empty, loading and failed reads clear the previous output', async (t) => {
	const view = useInstanceConsole('test')
	t.after(view.destroy)
	await view.selectHistoricalLog({ ...first, output: 'previous' })
	await view.selectHistoricalLog({ ...second, output: '' })
	assert.deepEqual(view.historicalConsole.output.value, [])
	await view.selectHistoricalLog({ ...first, output: 'previous' })
	const failed = deferred<string>()
	testGlobal.readTestLog = () => failed.promise
	const pending = view.selectHistoricalLog(second)
	assert.deepEqual(view.historicalConsole.output.value, [])
	failed.reject(new Error('file removed'))
	await assert.rejects(pending, /file removed/)
	assert.deepEqual(view.historicalConsole.output.value, [])
})

test('returning to live output or leaving the page discards outstanding reads', async (t) => {
	const view = useInstanceConsole('test')
	t.after(view.destroy)
	const old = deferred<string>()
	testGlobal.readTestLog = () => old.promise
	const pending = view.selectHistoricalLog(first)
	await view.selectHistoricalLog(undefined)
	old.reject(new Error('old selection'))
	await pending
	const last = deferred<string>()
	testGlobal.readTestLog = () => last.promise
	const loaded = view.selectHistoricalLog(second)
	view.invalidate()
	last.resolve('late')
	await loaded
	assert.deepEqual(view.historicalConsole.output.value, [])
})
