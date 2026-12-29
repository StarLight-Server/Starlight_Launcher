import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

import { wrappedLogRows } from '../composables/log-wrapping.ts'

const source = readFileSync(
	new URL('./LogViewport.vue', import.meta.url),
	'utf8',
)

test('the virtual log window wraps content inside its grid column', () => {
	assert.match(source, /grid-template-columns:\s*52px minmax\(0, 1fr\)/)
	assert.match(source, /\.log-line-content\s*\{[^}]*display:\s*block/s)
	assert.match(
		source,
		/\.log-viewport-wrap \.log-line\s*\{[^}]*white-space:\s*pre-wrap/s,
	)
	assert.match(source, /v-for="item in windowItems"/)
	assert.doesNotMatch(source, /content-visibility|contain-intrinsic-size/)
})

test('wrapped log rows preserve indentation, wide characters and physical line breaks', () => {
	assert.equal(wrappedLogRows('', 10), 1)
	assert.equal(wrappedLogRows('a'.repeat(10000), 100), 100)
	assert.equal(wrappedLogRows('a\tb', 4), 2)
	assert.equal(wrappedLogRows('中英混排ABC', 10), 2)
	assert.equal(wrappedLogRows('你好世界', 3), 4)
	assert.equal(wrappedLogRows('a\r\nb\n\nc', 10), 4)
})
