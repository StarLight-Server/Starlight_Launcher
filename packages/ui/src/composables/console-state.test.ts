import assert from 'node:assert/strict'
import test from 'node:test'

import { createConsoleState } from './console-state.ts'

test('interleaved Log4j and plain text events stay in arrival order', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] })
	const state = createConsoleState()
	state.addLog4jEvent({ message: 'one', level: 'INFO', thread_name: 'main' })
	await state.addLegacyLog('two')
	state.addLog4jEvent({ message: 'three', level: 'WARN', thread_name: 'main' })
	t.mock.timers.tick(300)
	assert.deepEqual(
		state.output.value.map((line) => line.text),
		['[main/INFO]: one', 'two', '[main/WARN]: three'],
	)
})

test('the first large stack trace does not replace already buffered messages', (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] })
	const state = createConsoleState()
	state.addLog4jEvent({ message: 'first', level: 'INFO' })
	state.addLog4jEvent({ message: 'second', level: 'ERROR', throwable: 'frame\n'.repeat(260) })
	t.mock.timers.tick(300)
	assert.equal(state.output.value.length, 262)
	assert.equal(state.output.value[0]?.text, '[/INFO]: first')
	assert.equal(state.output.value[1]?.text, '[/ERROR]: second')
})

test('clearing a pending live batch never restores the cleared lines', async (t) => {
	t.mock.timers.enable({ apis: ['setTimeout'] })
	const state = createConsoleState()
	state.addLog4jEvent({ message: 'old' })
	state.clear()
	await state.addLegacyLog('new')
	t.mock.timers.tick(300)
	assert.deepEqual(
		state.output.value.map((line) => line.text),
		['new'],
	)
})

test('the line limit keeps the newest entries across large and small batches', async () => {
	const state = createConsoleState()
	const original = state.output.value
	await state.addLegacyLog(Array.from({ length: 25_000 }, (_, i) => String(i)).join('\n'))
	assert.equal(state.output.value, original)
	assert.equal(original.length, 20_000)
	assert.equal(original[0]?.text, '5000')
	await state.addLegacyLog('25000')
	assert.equal(original.length, 20_000)
	assert.equal(original[0]?.text, '5001')
	assert.equal(original[19_999]?.text, '25000')
})

test('eviction accounts for the text limit and resets after clearing', async () => {
	const state = createConsoleState()
	const line = 'x'.repeat(64 * 1024)
	await state.addLegacyLog(Array(65).fill(line).join('\n'))
	assert.equal(state.output.value.length, 64)
	await state.addLegacyLog('short')
	assert.equal(state.output.value.length, 64)
	assert.equal(state.output.value[63]?.text, 'short')
	state.clear()
	await state.addLegacyLog('fresh')
	assert.deepEqual(
		state.output.value.map((entry) => entry.text),
		['fresh'],
	)
})
