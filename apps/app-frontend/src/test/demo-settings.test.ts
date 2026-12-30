// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

// @vitest-environment happy-dom
import { expect, it } from 'vitest'
import { reactive } from 'vue'

import { settingsHandlers } from '../../demo/backend/settings'
import { createDefaultHomeDashboard } from '../components/home/home-dashboard'
import { createHomeWidget } from '../components/home/home-widget-catalog'
import type { AppSettings } from '../helpers/settings'

const read = () => settingsHandlers['plugin:settings|settings_get']({}) as AppSettings

it.each(['settings_set', 'settings_patch'])(
    '%s saves an independent snapshot of a reactive dashboard shortcut',
    (command) => {
        const previous = read()
        const target = reactive({ instanceId: 'create', fallbackLabel: 'Create' })
        const dashboard = createDefaultHomeDashboard()
        dashboard.widgets.push(createHomeWidget('instance', '2x1', target))
        try {
            if (command === 'settings_set') {
                settingsHandlers['plugin:settings|settings_set']({
                    settings: { ...previous, home_widgets: dashboard },
                })
            } else {
                settingsHandlers['plugin:settings|settings_patch']({
                    patch: { home_widgets: dashboard },
                })
            }

            target.instanceId = 'changed'
            dashboard.widgets.pop()
            expect(read().home_widgets?.widgets.at(-1)).toMatchObject({
                kind: 'instance',
                size: '2x1',
                target: { instanceId: 'create', fallbackLabel: 'Create' },
            })
        } finally {
            settingsHandlers['plugin:settings|settings_set']({ settings: previous })
        }
    },
)
