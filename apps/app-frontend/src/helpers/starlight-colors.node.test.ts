import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import loadConfig from 'tailwindcss/loadConfig.js'

test('skin site and hosted instance controls resolve their colors against the active theme', async () => {
    const config = loadConfig(fileURLToPath(new URL('../../tailwind.config.ts', import.meta.url)))
    const expected = new Map([
        ['.text-\\[var\\(--color-text-primary\\)\\]', 'var(--color-text-primary)'],
        ['.text-\\[var\\(--color-text-tertiary\\)\\]', 'var(--color-text-tertiary)'],
        ['.bg-surface-4', 'var(--surface-4)'],
        ['.bg-yellow\\/20', 'color-mix(in srgb, var(--color-yellow) 20%, transparent)'],
        ['.border-brand\\/40', 'color-mix(in srgb, var(--color-brand) 40%, transparent)'],
    ])
    const raw = [
        '../components/instance/InstanceModeOptions.vue',
        '../components/ui/skin-site/WikiView.vue',
        '../components/ui/skin-site/wiki/WikiNotice.vue',
    ]
        .map((file) => readFileSync(new URL(file, import.meta.url), 'utf8'))
        .join('\n')
    const result = await postcss([
        tailwindcss({ ...config, content: [{ raw, extension: 'vue' }] }),
    ]).process('@tailwind utilities;', { from: undefined })
    const generated = new Map<string, string>()
    result.root.walkRules((rule) => {
        rule.walkDecls((declaration) => {
            generated.set(rule.selector, declaration.value)
        })
    })
    for (const [selector, value] of expected) {
        assert.equal(generated.get(selector), value, selector)
    }
})
