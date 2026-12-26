<script setup lang="ts">
import { SparklesIcon, SpinnerIcon } from '@modrinth/assets'
import { Avatar, Button, defineMessages, useVIntl } from '@modrinth/ui'
import { computed, onMounted, ref, watch } from 'vue'

import {
    requestSkinSiteLuck,
    skinSitePlayers,
    skinSitePlayersStatus,
    skinSiteStatus,
    skinSiteUser,
} from '@/composables/skin-site-session'

const { formatMessage } = useVIntl()

const messages = defineMessages({
    signedOutTitle: { id: 'app.skin-site.home.signed-out-title', defaultMessage: 'Not signed in' },
    signedOutBody: {
        id: 'app.skin-site.home.signed-out-body',
        defaultMessage: 'Sign in to the StarLight skin site to manage players and download packs.',
    },
    players: { id: 'app.skin-site.home.players', defaultMessage: 'Your players' },
    noPlayers: {
        id: 'app.skin-site.home.no-players',
        defaultMessage: 'No players yet. Add one on the skin site.',
    },
    luck: { id: 'app.skin-site.home.luck', defaultMessage: "Today's luck" },
    luckUnavailable: { id: 'app.skin-site.home.luck-unavailable', defaultMessage: 'Unavailable' },
    loading: { id: 'app.skin-site.home.loading', defaultMessage: 'Loading…' },
    error: { id: 'app.skin-site.home.error', defaultMessage: 'Could not load players.' },
    signIn: { id: 'app.skin-site.home.sign-in', defaultMessage: 'Sign in' },
    settings: { id: 'app.skin-site.home.settings', defaultMessage: 'Account' },
    admin: { id: 'app.skin-site.home.admin', defaultMessage: 'Admin' },
    myPlayers: { id: 'app.skin-site.home.my-players', defaultMessage: 'My players' },
})

const emit = defineEmits<{
    (e: 'sign-in' | 'open-settings' | 'open-players' | 'open-admin'): void
}>()

const luck = ref<number | null>(null)
const luckLoading = ref(false)

const signedIn = computed(() => skinSiteStatus.value === 'signed-in' && !!skinSiteUser.value)

const isAdmin = computed(() => {
    const permissions = skinSiteUser.value?.permissions ?? []
    return permissions.includes('WEB_ADMIN') || permissions.includes('SERVER_ADMIN')
})
const players = computed(() => skinSitePlayers.value)
const playersLoading = computed(
    () => skinSitePlayersStatus.value === 'checking' || skinSitePlayersStatus.value === 'idle',
)
const playersError = computed(() => skinSitePlayersStatus.value === 'error')

async function loadLuck() {
    if (!signedIn.value) {
        luck.value = null
        return
    }
    luckLoading.value = true
    try {
        luck.value = await requestSkinSiteLuck()
    } catch {
        luck.value = null
    } finally {
        luckLoading.value = false
    }
}

onMounted(loadLuck)
watch(signedIn, loadLuck)
</script>

<template>
    <div
        class="flex flex-col gap-4 rounded-2xl border border-solid border-surface-5 bg-bg-raised p-4"
    >
        <div v-if="!signedIn" class="flex flex-col items-start gap-2">
            <h3 class="m-0 text-base font-semibold text-[var(--color-text-primary)]">
                {{ formatMessage(messages.signedOutTitle) }}
            </h3>
            <p class="m-0 text-sm text-[var(--color-text-tertiary)]">
                {{ formatMessage(messages.signedOutBody) }}
            </p>
            <Button type="colored" color="brand" @click="emit('sign-in')">
                {{ formatMessage(messages.signIn) }}
            </Button>
        </div>

        <template v-else>
            <div class="flex items-center gap-3">
                <div
                    class="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-highlight text-lg font-bold text-[var(--color-text-primary)]"
                >
                    {{ skinSiteUser!.username.slice(0, 1).toUpperCase() }}
                </div>
                <div class="flex min-w-0 flex-col">
                    <span class="truncate font-semibold text-[var(--color-text-primary)]">{{
                        skinSiteUser!.username
                    }}</span>
                    <span class="truncate text-xs text-[var(--color-text-tertiary)]">{{
                        skinSiteUser!.uuid
                    }}</span>
                </div>
                <button
                    type="button"
                    class="shrink-0 rounded-full bg-surface-4 px-3 py-1 text-xs font-semibold text-[var(--color-text-primary)] hover:brightness-110"
                    @click="emit('open-settings')"
                >
                    {{ formatMessage(messages.settings) }}
                </button>
                <button
                    v-if="isAdmin"
                    type="button"
                    class="shrink-0 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-[var(--color-text-primary)] hover:brightness-110"
                    @click="emit('open-admin')"
                >
                    {{ formatMessage(messages.admin) }}
                </button>
                <div
                    class="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-surface-4 px-3 py-1 text-sm"
                    :title="formatMessage(messages.luck)"
                >
                    <SpinnerIcon v-if="luckLoading" class="size-4 animate-spin" />
                    <template v-else-if="luck !== null">
                        <SparklesIcon class="size-4 text-brand" />
                        <span class="font-semibold text-[var(--color-text-primary)]">{{
                            luck
                        }}</span>
                    </template>
                    <span v-else class="text-xs text-[var(--color-text-tertiary)]">{{
                        formatMessage(messages.luckUnavailable)
                    }}</span>
                </div>
            </div>

            <div class="flex flex-col gap-2">
                <span class="text-sm font-semibold text-[var(--color-text-primary)]">{{
                    formatMessage(messages.players)
                }}</span>

                <div
                    v-if="playersLoading"
                    class="flex items-center gap-2 text-sm text-[var(--color-text-tertiary)]"
                >
                    <SpinnerIcon class="size-4 animate-spin" />
                    {{ formatMessage(messages.loading) }}
                </div>
                <p v-else-if="playersError" class="m-0 text-sm text-red">
                    {{ formatMessage(messages.error) }}
                </p>
                <p
                    v-else-if="!players.length"
                    class="m-0 text-sm text-[var(--color-text-tertiary)]"
                >
                    {{ formatMessage(messages.noPlayers) }}
                </p>
                <div v-else class="flex flex-wrap gap-3">
                    <div
                        v-for="player in players"
                        :key="player.uuid"
                        class="flex items-center gap-2 rounded-xl bg-surface-4 px-2 py-1.5"
                    >
                        <Avatar
                            :src="player.headDataUrl"
                            :alt="player.name"
                            size="2rem"
                            pixelated
                            class="!rounded-md"
                        />
                        <div class="flex flex-col">
                            <span class="text-sm font-medium text-[var(--color-text-primary)]">{{
                                player.name
                            }}</span>
                            <span
                                v-if="player.isMojang"
                                class="text-[10px] uppercase text-[var(--color-text-tertiary)]"
                                >Mojang</span
                            >
                        </div>
                    </div>
                </div>
            </div>
        </template>
    </div>
</template>
