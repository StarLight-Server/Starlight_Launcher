import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire, registerHooks, stripTypeScriptTypes } from 'node:module'
import test from 'node:test'

import { createRenderer } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

const require = createRequire(import.meta.url)
const { parse, compileScript } = require('vue/compiler-sfc')
const componentUrl = new URL('./NavTabs.vue', import.meta.url).href
const hooks = registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier.startsWith('../../utils/')) return nextResolve(`${specifier}.ts`, context)
		return nextResolve(specifier, context)
	},
	load(url, context, nextLoad) {
		if (url !== componentUrl) return nextLoad(url, context)
		const { descriptor } = parse(readFileSync(new URL(url), 'utf8'))
		return {
			format: 'module',
			source: stripTypeScriptTypes(compileScript(descriptor, { id: 'nav-tabs-test' }).content),
			shortCircuit: true,
		}
	},
})
const { default: Tabs } = await import(componentUrl)
hooks.deregister()
Tabs.render = () => null
type Node = Record<string, unknown>
const renderer = createRenderer<Node, Node>({
	createElement: () => ({}),
	createText: () => ({}),
	createComment: () => ({}),
	insert() {},
	remove() {},
	setText() {},
	setElementText() {},
	patchProp() {},
	parentNode: () => null,
	nextSibling: () => null,
})
async function active(path: string) {
	const router = createRouter({
		history: createMemoryHistory(),
		routes: [{ path: '/:pathMatch(.*)*', component: Tabs }],
	})
	await router.push(path)
	const app = renderer.createApp(Tabs, {
		links: [
			{ label: 'Files', href: '/instance/demo/files' },
			{ label: 'Logs', href: '/instance/demo/logs' },
			{ label: 'Content', href: '/instance/demo' },
		],
	})
	app.use(router)
	const vm = app.mount({})
	try {
		const { currentActiveIndex, subpageSelected } = (
			vm.$ as unknown as { setupState: { currentActiveIndex: number; subpageSelected: boolean } }
		).setupState
		return { index: currentActiveIndex, isSubpage: subpageSelected }
	} finally {
		app.unmount()
	}
}
test('an exact page stays selected when its parent tab is moved after it', async () => {
	assert.deepEqual(await active('/instance/demo/files'), { index: 0, isSubpage: false })
})
test('a nested page selects the most specific parent regardless of tab order', async () => {
	assert.deepEqual(await active('/instance/demo/files/editor'), { index: 0, isSubpage: true })
})
test('a different instance does not match a tab through a partial path prefix', async () => {
	assert.deepEqual(await active('/instance/demo-other/files'), { index: -1, isSubpage: false })
})
