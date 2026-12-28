<!-- SPDX-FileCopyrightText: 2026 Axolotl Team -->
<!-- SPDX-License-Identifier: GPL-3.0-only -->

<script setup lang="ts">
import { NoSignalIcon, ServerIcon, SignalIcon } from '@modrinth/assets'
import { ButtonLink, defineMessages, injectNotificationManager, useVIntl } from '@modrinth/ui'
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

import type { HomeWidgetSize } from '@/components/home/home-dashboard'
import { useHomeDashboardRuntime } from '@/components/home/home-dashboard-runtime'
import { useHomeLaunchTarget } from '@/components/home/home-launch-context'
import { useHomeRowMenu } from '@/components/home/home-row-menu'
import {
    getHomeItemVariant,
    getHomeWorldRowState,
    getServerFill,
} from '@/components/home/home-utils'
import HomeFitList from '@/components/home/HomeFitList.vue'
import HomeItemRow from '@/components/home/HomeItemRow.vue'
import HomeRowMenu from '@/components/home/HomeRowMenu.vue'
import HomeWidgetFrame from '@/components/home/HomeWidgetFrame.vue'
import { useMinecraftLaunchError } from '@/composables/useMinecraftLaunchError'
import { trackEvent } from '@/helpers/analytics'
import { kill, run } from '@/helpers/instance'
import type { GameInstance } from '@/helpers/types'
import {
    getWorldIdentifier,
    hasServerQuickPlaySupport,
    type ServerWorld,
    start_join_server,
    type WorldWithInstance,
} from '@/helpers/worlds'
import { handleSevereError } from '@/store/error'

const props = defineProps<{
    instances: GameInstance[]
    dashboard?: boolean
    dashboardSize?: HomeWidgetSize | null
}>()

const { handleError } = injectNotificationManager()
const { formatMessage, locale } = useVIntl()
const handleMinecraftLaunchError = useMinecraftLaunchError()
const runtime = useHomeDashboardRuntime()
const { favoriteWorlds, favoritesLoaded, gameVersions, runningInstanceIds } = runtime
const { worldMenu } = useHomeRowMenu()

const messages = defineMessages({
    pinnedServers: {
        id: 'app.home.servers.pinned',
        defaultMessage: 'Pinned servers',
    },
    emptyServersTitle: {
        id: 'app.home.servers.empty-title',
        defaultMessage: 'No pinned servers',
    },
    emptyServers: {
        id: 'app.home.servers.empty',
        defaultMessage: 'Favorite a server and it will be pinned here.',
    },
    playersOnline: {
        id: 'app.home.servers.players-online',
        defaultMessage: '{online}/{max} online',
    },
    offline: {
        id: 'app.home.servers.offline',
        defaultMessage: 'Offline',
    },
    join: {
        id: 'app.home.servers.join',
        defaultMessage: 'Join server',
    },
    gameAlreadyOpen: {
        id: 'instance.worlds.game_already_open',
        defaultMessage: 'Instance is already open',
    },
    noServerQuickPlay: {
        id: 'instance.worlds.no_server_quick_play',
        defaultMessage: 'You can only jump straight into servers on Minecraft Alpha 1.0.5+',
    },
    stop: { id: 'app.servers.action.stop', defaultMessage: 'Stop' },
    addServer: { id: 'app.home.servers.add', defaultMessage: 'Add a server' },
})
const launchTarget = useHomeLaunchTarget(() => props.instances)
const variant = computed(() => getHomeItemVariant(props.dashboardSize))

/** How full the server is, for the bar under its status; null when it does not say. */
function serverFill(world: ServerWorld & WorldWithInstance) {
    const players = dataFor(world).status?.players
    return getServerFill(players?.online, players?.max)
}

function serverMeta(world: ServerWorld & WorldWithInstance): string {
    const data = dataFor(world)
    if (data.status) {
        // Compact counts ("18K/200K") keep big servers from cutting the line short.
        const count = new Intl.NumberFormat(locale.value, {
            notation: 'compact',
            maximumFractionDigits: 1,
        })
        return formatMessage(messages.playersOnline, {
            online: count.format(data.status.players?.online ?? 0),
            max: count.format(data.status.players?.max ?? 0),
        })
    }
    return data.refreshing ? world.address : formatMessage(messages.offline)
}

function serverStatus(world: ServerWorld & WorldWithInstance) {
    const data = dataFor(world)
    if (data.refreshing) return 'pending' as const
    return data.status ? ('online' as const) : ('offline' as const)
}

const startingServerKey = ref<string | null>(null)
/** The server the running game was joined through from this widget. */
const playingServerKey = ref<string | null>(null)

watch(runningInstanceIds, (instanceIds) => {
    if (playingServerKey.value && !instanceIds.includes(playingServerKey.value.split(':', 1)[0])) {
        playingServerKey.value = null
    }
})

function rowState(world: ServerWorld & WorldWithInstance, instance: GameInstance) {
    const key = serverKey(world)
    return getHomeWorldRowState({
        instanceRunning: runningInstanceIds.value.includes(instance.id),
        joinedHere: playingServerKey.value === key,
        starting: startingServerKey.value === key,
        supportsQuickPlay: hasServerQuickPlaySupport(gameVersions.value, instance.game_version),
    })
}

function playLabel(world: ServerWorld & WorldWithInstance, instance: GameInstance): string {
    switch (rowState(world, instance).reason) {
        case 'no-quick-play':
            return formatMessage(messages.noServerQuickPlay)
        case 'game-open':
            return formatMessage(messages.gameAlreadyOpen)
        default:
            return formatMessage(messages.join)
    }
}

const instanceById = computed(
    () => new Map(props.instances.map((instance) => [instance.id, instance])),
)
const servers = computed(() =>
    favoriteWorlds.value.flatMap((world) => {
        if (world.type !== 'server') return []
        const instance = instanceById.value.get(world.instance_id)
        return instance ? [{ instance, world: world as ServerWorld & WorldWithInstance }] : []
    }),
)

function serverMenuOptions(world: ServerWorld & WorldWithInstance, instance: GameInstance) {
    return worldMenu(world, instance, {
        instanceRunning: runningInstanceIds.value.includes(instance.id),
        playInstance: () => playInstance(instance),
        refreshServer: () => runtime.refreshServer(instance.id, world.address, true),
        pinChanged: () => Promise.all([runtime.refreshFavorites(), runtime.refreshRecentWorlds()]),
    })
}

async function playInstance(instance: GameInstance) {
    try {
        await run(instance.id)
        trackEvent('InstanceStart', {
            loader: instance.loader,
            game_version: instance.game_version,
            source: 'HomePinnedServer',
        })
    } catch (error) {
        const handled = await handleMinecraftLaunchError(error, {
            instance_id: instance.id,
            instance_name: instance.name,
        })
        if (!handled) handleSevereError(error, { instanceId: instance.id })
    }
}

function serverKey(world: ServerWorld & WorldWithInstance): string {
    return `${world.instance_id}:${world.index}:${world.address}`
}

function dataFor(world: ServerWorld & WorldWithInstance) {
    return runtime.getServerData(world.instance_id, world.address)
}

async function joinServer(world: ServerWorld & WorldWithInstance, instance: GameInstance) {
    const key = serverKey(world)
    startingServerKey.value = key

    try {
        await start_join_server(world.instance_id, world.address)
        playingServerKey.value = key
        trackEvent('InstanceStart', {
            loader: instance.loader,
            game_version: instance.game_version,
            source: 'HomePinnedServer',
        })
    } catch (error) {
        const handled = await handleMinecraftLaunchError(error, {
            instance_id: instance.id,
            instance_name: instance.name,
        })
        if (!handled) handleSevereError(error, { instanceId: instance.id })
    } finally {
        startingServerKey.value = null
    }
}

async function stopInstance(instance: GameInstance) {
    try {
        await kill(instance.id)
    } catch (error) {
        // The game is still running: keep this row's Stop button.
        handleError(error)
        return
    }
    playingServerKey.value = null
    trackEvent('InstanceStop', {
        loader: instance.loader,
        game_version: instance.game_version,
        source: 'HomePinnedServer',
    })
}
</script>

<template>
    <HomeWidgetFrame
        class="home-pinned-servers"
        :data-size="dashboardSize"
        :title="formatMessage(messages.pinnedServers)"
        :icon="ServerIcon"
        :badge="servers.length || null"
        :dense="dashboardSize?.endsWith('x1')"
        :loading="!favoritesLoaded"
        :skeleton-rows="dashboardSize === '1x1' ? 1 : 3"
        :empty-text="servers.length ? null : formatMessage(messages.emptyServersTitle)"
        :empty-hint="formatMessage(messages.emptyServers)"
        :empty-icon="ServerIcon"
    >
        <template #empty-action>
            <ButtonLink
                :as="RouterLink"
                :to="
                    launchTarget
                        ? `/instance/${encodeURIComponent(launchTarget.id)}/worlds`
                        : '/library'
                "
                size="sm"
                type="quiet"
                color="brand"
            >
                <ServerIcon aria-hidden="true" />
                {{ formatMessage(messages.addServer) }}
            </ButtonLink>
        </template>
        <HomeFitList
            v-slot="{ item: entry, variant: itemVariant }"
            :items="servers"
            :item-key="(entry) => serverKey(entry.world)"
            :variant="variant"
        >
            <HomeItemRow
                :title="entry.world.name"
                :to="`/instance/${encodeURIComponent(entry.instance.id)}/worlds?highlight=${encodeURIComponent(getWorldIdentifier(entry.world))}`"
                :image-src="dataFor(entry.world).status?.favicon ?? (entry.world.icon || null)"
                :image-tint="entry.world.address"
                :status="serverStatus(entry.world)"
                :dimmed="serverStatus(entry.world) === 'offline'"
                :variant="itemVariant"
                :running="rowState(entry.world, entry.instance).showStop"
                :starting="startingServerKey === serverKey(entry.world)"
                :play-disabled="rowState(entry.world, entry.instance).playDisabled"
                :play-label="playLabel(entry.world, entry.instance)"
                :stop-label="formatMessage(messages.stop)"
                @play="joinServer(entry.world, entry.instance)"
                @stop="stopInstance(entry.instance)"
            >
                <template #extra>
                    <span class="home-server-status">
                        <span class="home-server-state" :data-state="serverStatus(entry.world)">
                            <component
                                :is="dataFor(entry.world).status ? SignalIcon : NoSignalIcon"
                                aria-hidden="true"
                            />
                            <span class="truncate">{{ serverMeta(entry.world) }}</span>
                        </span>
                        <span
                            v-if="serverFill(entry.world) !== null"
                            class="home-server-meter"
                            role="presentation"
                        >
                            <span
                                :style="{
                                    width: `${Math.max(3, (serverFill(entry.world) ?? 0) * 100)}%`,
                                }"
                            />
                        </span>
                    </span>
                </template>
                <template #actions>
                    <HomeRowMenu
                        class="home-server-menu"
                        :options="serverMenuOptions(entry.world, entry.instance)"
                    />
                </template>
            </HomeItemRow>
        </HomeFitList>
    </HomeWidgetFrame>
</template>

<style scoped>
/*
 * A server's state is a solid badge with its player count, and a thin bar
 * under it shows how full it is. An offline server says so in red and its
 * picture goes grey, so the two read apart at a glance.
 */
.home-server-status {
    @apply mt-0.5 flex min-w-0 flex-col items-start gap-1;
}

.home-server-state {
    @apply inline-flex min-w-0 shrink items-center gap-1 rounded-full px-1.5 text-[0.6875rem] font-bold leading-[1.125rem];
    background: var(--home-widget-tint);
    color: var(--color-text-default);
}

.home-server-state svg {
    @apply size-3 shrink-0;
}

.home-server-state[data-state='online'] {
    background: color-mix(in srgb, var(--color-green) 14%, transparent);
    color: var(--home-status-green-text);
}

.home-server-state[data-state='offline'] {
    background: color-mix(in srgb, var(--color-red) 14%, transparent);
    color: var(--home-status-red-text);
}

.home-server-meter {
    @apply block h-1 w-full max-w-[9rem] overflow-hidden rounded-full;
    background: var(--home-widget-tint-strong);
}

.home-server-meter > span {
    @apply block h-full rounded-full bg-brand-green;
}

/* A tile has the width for a bar as long as the card. */
:deep(.home-item-row.is-tile) .home-server-status {
    @apply gap-1.5;
}

:deep(.home-item-row.is-tile) .home-server-meter {
    @apply max-w-none;
}
</style>
