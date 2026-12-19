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
	assert.deepEqual(state.output.value.map((line) => line.text), ['new'])
})
