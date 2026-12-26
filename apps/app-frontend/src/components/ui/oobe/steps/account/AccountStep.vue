<!-- SPDX-FileCopyrightText: 2026 Axolotl Team -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

<script setup lang="ts">
import { CheckIcon, ChevronRightIcon, GlobeIcon, LogInIcon, SpinnerIcon } from '@modrinth/assets'
import { Avatar, Button, defineMessages, injectNotificationManager, useVIntl } from '@modrinth/ui'
import { ref, watch } from 'vue'

import {
    isOfflineAccountRestrictedError,
    useAntiPiracyStatus,
} from '@/composables/useAntiPiracyStatus'
import { useNetworkStatus } from '@/composables/useNetworkStatus'
import SkinSiteLoginModal from '@/components/ui/skin-site/SkinSiteLoginModal.vue'
import {
    requestSkinSitePlayers,
    selectSkinSitePlayer,
    skinSitePlayers,
    skinSitePlayersStatus,
    skinSiteStatus,
    skinSiteUser,
} from '@/composables/skin-site-session'
import { authenticateInstancePlayer } from '@/helpers/instance-player'
import { login as loginToMinecraft, set_default_user } from '@/helpers/auth'
import { handleSevereError, useError } from '@/store/error.js'

import { useOobeStep } from '../../context'
import OobeChoice from '../../parts/OobeChoice.vue'
import { type OobeAccount, pickSaved, showPicked, useOobeAccounts } from './accounts'

type Account = OobeAccount

type Method = 'microsoft' | 'starlight'

const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const { offline } = useNetworkStatus()
const { status: antiPiracy, refresh: refreshAntiPiracy } = useAntiPiracyStatus()
const errorStore = useError()
const step = useOobeStep()

const messages = defineMessages({
    added: { id: 'app.oobe.account.added', defaultMessage: 'On this device' },
    addTitle: { id: 'app.oobe.account.add-title', defaultMessage: 'Add an account' },
    addAnother: { id: 'app.oobe.account.add-another', defaultMessage: 'Add another account' },
    microsoft: { id: 'app.oobe.account.microsoft', defaultMessage: 'Microsoft account' },
    microsoftDetail: {
        id: 'app.oobe.account.microsoft-detail',
        defaultMessage: 'Sign in with the account that owns Minecraft: Java Edition.',
    },
    recommended: { id: 'app.oobe.account.recommended', defaultMessage: 'Recommended' },
    skinSite: { id: 'app.oobe.account.starlight', defaultMessage: 'StarLight account' },
    skinSiteDetail: {
        id: 'app.oobe.account.starlight-detail',
        defaultMessage: 'Sign in to the StarLight skin site and choose a player.',
    },
    choosePlayer: {
        id: 'app.oobe.account.starlight-player',
        defaultMessage: 'Choose a StarLight player',
    },
    noPlayers: {
        id: 'app.oobe.account.starlight-empty',
        defaultMessage:
            'No players yet. You can create one on the StarLight home page after setup.',
    },
    retry: { id: 'app.oobe.account.starlight-retry', defaultMessage: 'Reload StarLight players' },
    networkOffline: {
        id: 'app.oobe.account.starlight-offline',
        defaultMessage: 'Connect to the internet to add an account. You can also skip this step.',
    },
    loginTrouble: { id: 'minecraft-login.trouble', defaultMessage: 'Having trouble?' },
    loginBrowser: { id: 'minecraft-login.browser', defaultMessage: 'Use browser login' },
    loginDeviceCode: { id: 'minecraft-login.device-code', defaultMessage: 'Use device code' },
    officialBadge: { id: 'minecraft-account.official-badge', defaultMessage: 'Official' },
    offlineBadge: { id: 'minecraft-account.offline-badge', defaultMessage: 'Offline' },
    thirdPartyBadge: { id: 'minecraft-account.third-party-badge', defaultMessage: 'Third-party' },
})

const { accounts, defaultAccount, selected, refresh, headOf } = useOobeAccounts()
// A pick left over from an earlier visit is stale; show what the launcher holds.
showPicked(undefined)
const working = ref<Method | null>(null)

const loginModal = ref<InstanceType<typeof SkinSiteLoginModal>>()

async function loadPlayers() {
    if (working.value || offline.value) return
    working.value = 'starlight'
    try {
        await requestSkinSitePlayers()
        step.markChanged()
    } catch (error) {
        handleError(error as Error)
    } finally {
        working.value = null
    }
}

async function signInPlayer(id: string, name: string) {
    if (working.value || offline.value || !skinSiteUser.value) return
    working.value = 'starlight'
    try {
        const account = await authenticateInstancePlayer({
            id,
            name,
            account_type: 'yggdrasil',
            skin_site_user: skinSiteUser.value.uuid,
        })
        if (!account) return
        selectSkinSitePlayer(id)
        await adopt(account)
    } catch (error) {
        handleError(error as Error)
    } finally {
        working.value = null
    }
}

watch(
    () => accounts.value.length > 0,
    (ready) => step.setReady(ready),
    { immediate: true },
)
watch(working, (method) => step.setBusy(method !== null))

function badgeOf(account: Account) {
    if (account.account_type === 'offline') return formatMessage(messages.offlineBadge)
    if (account.account_type === 'yggdrasil')
        return account.yggdrasil?.server_name || formatMessage(messages.thirdPartyBadge)
    return formatMessage(messages.officialBadge)
}

let defaultUserWrites: Promise<void> = Promise.resolve()
/** Moves with every pick, so only the latest one sets the checkmark. */
let selection = 0

async function makeDefault(account: Account) {
    if (account.account_type === 'offline' && antiPiracy.value.restricted) {
        errorStore.showAntiPiracyNotice()
        return
    }
    const mine = ++selection
    showPicked(account.account_id)
    const changed = defaultAccount.value !== account.account_id
    // Writes run one at a time, as in the accounts menu, so the backend ends on the last pick.
    const write = defaultUserWrites.then(() => set_default_user(account.account_id))
    defaultUserWrites = write.then(
        () => {},
        () => {},
    )
    try {
        await write
        if (changed) step.markChanged()
        if (mine === selection) pickSaved(account.account_id)
    } catch (error) {
        if (isOfflineAccountRestrictedError(error)) errorStore.showAntiPiracyNotice()
        else handleError(error as Error)
        // An earlier pick may have been stored meanwhile; show what the backend now holds.
        if (mine === selection) {
            showPicked(undefined)
            await refresh()
        }
    }
}

async function adopt(account: Account) {
    step.markChanged()
    await makeDefault(account)
    await refresh()
}

async function signInMicrosoft() {
    if (offline.value || working.value) return
    working.value = 'microsoft'
    try {
        const account = (await loginToMinecraft({
            trouble: formatMessage(messages.loginTrouble),
            browserLogin: formatMessage(messages.loginBrowser),
            deviceCode: formatMessage(messages.loginDeviceCode),
        })) as Account | null
        if (account) {
            await refreshAntiPiracy()
            await adopt(account)
        }
    } catch (error) {
        handleSevereError(error)
    } finally {
        working.value = null
    }
}
</script>

<template>
    <div class="flex flex-col gap-6">
        <section v-if="accounts.length > 0" class="flex flex-col gap-3">
            <h2 class="m-0 text-base font-semibold text-[var(--color-text-primary)]">
                {{ formatMessage(messages.added) }}
            </h2>
            <div
                role="radiogroup"
                :aria-label="formatMessage(messages.added)"
                class="flex flex-col gap-1.5"
            >
                <OobeChoice
                    v-for="account in accounts"
                    :key="account.account_id"
                    role="radio"
                    :selected="account.account_id === selected"
                    :class="{
                        'opacity-60': account.account_type === 'offline' && antiPiracy.restricted,
                    }"
                    @select="makeDefault(account)"
                >
                    <template #leading>
                        <Avatar :src="headOf(account)" size="36px" pixelated />
                    </template>
                    <span class="truncate font-semibold text-[var(--color-text-primary)]">
                        {{ account.profile.name }}
                    </span>
                    <span class="truncate text-sm text-[var(--color-text-tertiary)]">
                        {{ badgeOf(account) }}
                    </span>
                    <template #trailing>
                        <CheckIcon
                            v-if="account.account_id === selected"
                            class="size-5 shrink-0 text-brand"
                        />
                    </template>
                </OobeChoice>
            </div>
        </section>

        <section class="flex flex-col gap-3">
            <h2 class="m-0 text-base font-semibold text-[var(--color-text-primary)]">
                {{ formatMessage(accounts.length > 0 ? messages.addAnother : messages.addTitle) }}
            </h2>
            <p
                v-if="offline"
                class="m-0 rounded-[var(--radius-lg)] border border-solid border-orange bg-highlight-orange px-4 py-3 text-sm text-[var(--color-text-primary)]"
            >
                {{ formatMessage(messages.networkOffline) }}
            </p>

            <OobeChoice :disabled="offline || working !== null" @select="signInMicrosoft">
                <template #leading>
                    <span
                        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-[var(--color-accent-contrast)]"
                    >
                        <LogInIcon class="size-4" />
                    </span>
                </template>
                <span
                    class="flex items-center gap-2 font-semibold text-[var(--color-text-primary)]"
                >
                    {{ formatMessage(messages.microsoft) }}
                    <span
                        class="rounded-full bg-brand-highlight px-2 py-0.5 text-xs font-semibold text-brand"
                    >
                        {{ formatMessage(messages.recommended) }}
                    </span>
                </span>
                <span class="text-sm text-[var(--color-text-tertiary)]">
                    {{ formatMessage(messages.microsoftDetail) }}
                </span>
                <template #trailing>
                    <SpinnerIcon
                        v-if="working === 'microsoft'"
                        class="size-5 shrink-0 animate-spin"
                    />
                    <ChevronRightIcon
                        v-else
                        class="size-5 shrink-0 text-[var(--color-text-tertiary)]"
                    />
                </template>
            </OobeChoice>

            <OobeChoice
                v-if="!skinSiteUser"
                :disabled="offline || !!working || skinSiteStatus === 'checking'"
                @select="loginModal?.show()"
            >
                <template #leading>
                    <span
                        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-4"
                    >
                        <GlobeIcon class="size-4" />
                    </span>
                </template>
                <span class="font-semibold text-[var(--color-text-primary)]">{{
                    formatMessage(messages.skinSite)
                }}</span>
                <span class="text-sm text-[var(--color-text-tertiary)]">{{
                    formatMessage(messages.skinSiteDetail)
                }}</span>
                <template #trailing><ChevronRightIcon class="size-5 shrink-0" /></template>
            </OobeChoice>
            <template v-else>
                <p class="m-0 text-sm">{{ formatMessage(messages.choosePlayer) }}</p>
                <OobeChoice
                    v-for="player in skinSitePlayers"
                    :key="player.uuid"
                    :disabled="offline || !!working"
                    @select="signInPlayer(player.uuid, player.name)"
                >
                    <template #leading
                        ><Avatar :src="player.headDataUrl" size="36px" pixelated
                    /></template>
                    <span class="truncate font-semibold">{{ player.name }}</span>
                    <span class="truncate text-sm">{{ skinSiteUser.username }}</span>
                </OobeChoice>
                <SpinnerIcon
                    v-if="skinSitePlayersStatus === 'checking'"
                    class="size-5 animate-spin"
                />
                <Button
                    v-else-if="skinSitePlayersStatus === 'error'"
                    :disabled="offline || !!working"
                    @click="loadPlayers"
                    >{{ formatMessage(messages.retry) }}</Button
                >
                <p v-else-if="!skinSitePlayers.length" class="m-0 text-sm">
                    {{ formatMessage(messages.noPlayers) }}
                </p>
            </template>
        </section>
        <SkinSiteLoginModal ref="loginModal" @signed-in="loadPlayers" />
    </div>
</template>
