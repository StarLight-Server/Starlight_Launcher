// SPDX-FileCopyrightText: Rinth, Inc. and Modrinth contributors
// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import preset from '@modrinth/tooling-config/tailwind/tailwind-preset.ts'
import type { Config } from 'tailwindcss'

import { DEFAULT_MONO_FONT_STACK, DEFAULT_UI_FONT_STACK } from './src/helpers/font-family.ts'

// Tailwind 3 cannot apply slash opacity directly to a CSS variable. Keep
// StarLight's translucent badges responsive to the active launcher theme.
function tints(name: string, token: string, percentages: number[]) {
    return Object.fromEntries(
        percentages.map((amount) => [
            `${name}/${amount}`,
            `color-mix(in srgb, var(${token}) ${amount}%, transparent)`,
        ]),
    )
}

const config: Config = {
    content: [
        './src/components/**/*.{js,vue,ts}',
        './src/features/**/*.{js,vue,ts}',
        './src/layouts/**/*.vue',
        './src/pages/**/*.vue',
        './src/plugins/**/*.{js,ts}',
        './src/App.vue',
        './src/error.vue',
        // monorepo - TODO: migrate this to its own package
        '../../packages/**/*.{js,vue,ts}',
        '!../../packages/**/node_modules/**',
    ],
    presets: [preset],
    theme: {
        extend: {
            colors: {
                ...tints('brand', '--color-brand', [5, 10, 15, 20, 40, 60]),
                ...tints('green', '--color-green', [10, 15, 20, 40]),
                ...tints('red', '--color-red', [10, 15, 20, 40]),
                ...tints('yellow', '--color-yellow', [10, 20, 25, 40]),
                ...tints('surface-1', '--surface-1', [60]),
                ...tints('surface-2', '--surface-2', [80]),
            },
            // Both utilities follow the tokens the appearance settings override, so
            // every `font-mono` / `font-sans` surface (logs, file editor, JSON views)
            // tracks the user's font choice.
            fontFamily: {
                mono: `var(--mono-font, ${DEFAULT_MONO_FONT_STACK})`,
                sans: `var(--font-standard, ${DEFAULT_UI_FONT_STACK})`,
            },
        },
    },
}

export default config
