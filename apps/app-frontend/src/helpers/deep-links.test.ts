// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { expect, it } from 'vitest'

import { getVisibleSettingsCategoryDefinitions } from '@/components/ui/settings/settings-category-definitions'

import { resolveOpenRoute, resolveSettingsRoute } from './deep-links'

it('rejects retired room and hosting links while keeping server projects available', () => {
    for (const path of [
        '/multiplayer',
        '/multiplayer/rooms',
        '/multiplayer/servers',
        '/multiplayer/servers/test',
    ]) {
        expect(resolveOpenRoute(path)).toBeNull()
    }
    expect(resolveOpenRoute('/library/servers')?.path).toBe('/library/servers')
})

it('opens the third-party account screen when handling an OAuth settings callback', () => {
    expect(resolveSettingsRoute('third-party-accounts')).toEqual({
        path: '/settings',
        hash: '#third-party-accounts',
        entry: undefined,
    })
})

it('allows every public settings category from the navigation registry', () => {
    for (const category of getVisibleSettingsCategoryDefinitions(false)) {
        expect(resolveSettingsRoute(category.id).hash).toBe(`#${category.id}`)
    }
})

it('keeps unknown and developer-only settings links on the default screen', () => {
    expect(resolveSettingsRoute('unknown').hash).toBe('#interface')
    expect(resolveSettingsRoute('feature-flags').hash).toBe('#interface')
})
