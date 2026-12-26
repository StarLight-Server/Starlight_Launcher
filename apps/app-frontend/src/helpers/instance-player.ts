import { invoke } from '@tauri-apps/api/core'

import type { MinecraftCredential } from './auth-types'

import {
    requestSkinSiteDownloadToken,
    skinSiteStatus,
    skinSiteUser,
    waitForSkinSiteSession,
} from '../composables/skin-site-session.ts'
import { isOfflineMode } from '../composables/useNetworkStatus.ts'
export { waitForSkinSiteSession } from '../composables/skin-site-session.ts'

export type InstancePlayer = {
    id: string
    name: string
    account_type: 'microsoft' | 'yggdrasil' | 'offline'
    skin_site_user?: string | null
}
export type PlayerChoice = InstancePlayer & { head?: string }

/**
 * Thrown when the player picker is dismissed because the user navigated to the
 * skin-site login page. Callers should treat this as a silent launch abort
 * (the user will pick a player next time), not as a real failure.
 */
export class PlayerSelectionNavigatedAwayError extends Error {
    constructor() {
        super('已跳转至皮肤站登录，请登录后重新启动。')
        this.name = 'PlayerSelectionNavigatedAwayError'
    }
}
type Picker = (instanceId: string, locked: InstancePlayer | null) => Promise<InstancePlayer>
let picker: Picker | undefined
let preparing: Promise<void> | undefined
const listeners = new Set<(instanceId: string, player: InstancePlayer) => void>()

export function onInstancePlayerChanged(
    listener: (instanceId: string, player: InstancePlayer) => void,
) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

export function registerInstancePlayerPicker(value: Picker) {
    picker = value
    return () => {
        if (picker === value) picker = undefined
    }
}
export const getInstancePlayer = (instanceId: string) =>
    invoke<InstancePlayer | null>('plugin:auth|get_instance_player', { instanceId })

export async function authenticateInstancePlayer(player: InstancePlayer) {
    if (!player.skin_site_user) return
    if (
        skinSiteStatus.value !== 'signed-in' ||
        skinSiteUser.value?.uuid !== player.skin_site_user
    ) {
        throw new Error(`请登录实例玩家 ${player.name} 所属的皮肤站账号。`)
    }
    const token = await requestSkinSiteDownloadToken()
    const credential = await invoke<MinecraftCredential>('plugin:auth|login_skin_site_player', {
        token,
        playerId: player.id,
        userId: player.skin_site_user,
    })
    if (
        skinSiteUser.value?.uuid !== player.skin_site_user ||
        skinSiteStatus.value !== 'signed-in'
    ) {
        throw new Error('皮肤站账号已变化，请重试。')
    }
    return credential
}

export async function saveInstancePlayer(instanceId: string, player: InstancePlayer) {
    await authenticateInstancePlayer(player)
    await invoke('plugin:auth|set_instance_player', { instanceId, player })
    for (const listener of listeners) listener(instanceId, player)
}

export async function chooseInstancePlayer(
    instanceId: string,
    locked: InstancePlayer | null = null,
) {
    if (!picker) throw new Error('玩家选择界面尚未就绪，请稍后重试。')
    return picker(instanceId, locked)
}

export function prepareInstancePlayer(_instanceId: string): Promise<void> {
    if (isOfflineMode()) return Promise.resolve()
    // All instances launch with the sidebar account. Concurrent launches must
    // share its renewal so they don't issue competing game tokens.
    preparing ??= renewSelectedPlayer().finally(() => {
        preparing = undefined
    })
    return preparing
}

async function renewSelectedPlayer() {
    const player = await invoke<InstancePlayer | null>('plugin:auth|skin_site_player_for_relogin')
    if (!player?.skin_site_user) return
    if (skinSiteStatus.value !== 'signed-in') await waitForSkinSiteSession()
    // Without a matching site session, leave normal Yggdrasil refresh to the launcher.
    if (
        skinSiteStatus.value === 'signed-in' &&
        skinSiteUser.value?.uuid === player.skin_site_user
    ) {
        await authenticateInstancePlayer(player)
    }
}
