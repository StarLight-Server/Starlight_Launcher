// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import type { SkinModel } from './skins'

export type MinecraftCredential = {
    credential_persistence?: 'keyring' | 'session_only' | 'requires_login' | 'not_required' | null
    account_id: string
    /** Set only on the sidebar choices derived from the active skin-site session. */
    skin_site_user?: string
    head?: string
    account_type: 'microsoft' | 'offline' | 'yggdrasil'
    profile: {
        id: string
        name: string
        capes?: Array<{ id: string; state: string; url: string; alias?: string }>
        skins?: Array<{
            state: string
            url: string
            variant: SkinModel
            textureKey?: string
        }>
    }
    yggdrasil?: {
        api_root: string
        server_name: string
        login: string
    }
}
