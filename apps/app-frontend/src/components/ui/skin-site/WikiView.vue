<script setup lang="ts">
import { SpinnerIcon } from '@modrinth/assets'
import { defineMessages, injectNotificationManager, useVIntl } from '@modrinth/ui'
import { computed, onMounted, ref } from 'vue'

import {
    skinSiteWikiDiff,
    type SkinSiteWikiDiffLine,
    skinSiteWikiHistory,
    skinSiteWikiMove,
    skinSiteWikiWatch,
    type SkinSiteWikiNode,
    skinSiteWikiPage,
    type SkinSiteWikiPageDetail,
    skinSiteWikiRevert,
    skinSiteWikiRevision,
    type SkinSiteWikiRevisionInfo,
} from '@/helpers/skin-site-api'

import WikiBrowser from './wiki/WikiBrowser.vue'
import WikiNodeRenderer from './wiki/WikiNodeRenderer.vue'

const { formatMessage } = useVIntl()
const { handleError, addNotification } = injectNotificationManager()

const props = withDefaults(defineProps<{ initialTitle?: string }>(), {
    initialTitle: '',
})

const messages = defineMessages({
    watch: { id: 'app.skin-site.wiki.watch', defaultMessage: 'Watch' },
    unwatch: { id: 'app.skin-site.wiki.unwatch', defaultMessage: 'Unwatch' },
    move: { id: 'app.skin-site.wiki.move', defaultMessage: 'Move' },
    moveTarget: { id: 'app.skin-site.wiki.move-target', defaultMessage: 'New page title' },
    moveConfirm: { id: 'app.skin-site.wiki.move-confirm', defaultMessage: 'Confirm move' },
    title: { id: 'app.skin-site.wiki.title', defaultMessage: 'StarLight Wiki' },
    searchPlaceholder: {
        id: 'app.skin-site.wiki.search-placeholder',
        defaultMessage: 'Enter a page title',
    },
    open: { id: 'app.skin-site.wiki.open', defaultMessage: 'Open' },
    loading: { id: 'app.skin-site.wiki.loading', defaultMessage: 'Loading…' },
    notFound: {
        id: 'app.skin-site.wiki.not-found',
        defaultMessage: 'Page not found.',
    },
    empty: {
        id: 'app.skin-site.wiki.empty',
        defaultMessage: 'Enter a page title above to start reading.',
    },
    updatedAt: {
        id: 'app.skin-site.wiki.updated-at',
        defaultMessage: 'Last edited {date} by {author}',
    },
    revision: { id: 'app.skin-site.wiki.revision', defaultMessage: 'Revision #{id}' },
    categories: { id: 'app.skin-site.wiki.categories', defaultMessage: 'Categories' },
    back: { id: 'app.skin-site.wiki.back', defaultMessage: 'Back' },
    history: { id: 'app.skin-site.wiki.history', defaultMessage: 'History' },
    read: { id: 'app.skin-site.wiki.read', defaultMessage: 'Read' },
    historyEmpty: {
        id: 'app.skin-site.wiki.history-empty',
        defaultMessage: 'No revisions yet.',
    },
    noSummary: {
        id: 'app.skin-site.wiki.no-summary',
        defaultMessage: 'No edit summary',
    },
    minor: { id: 'app.skin-site.wiki.minor', defaultMessage: 'Minor' },
    viewRevision: { id: 'app.skin-site.wiki.view-revision', defaultMessage: 'View' },
    revertTo: {
        id: 'app.skin-site.wiki.revert-to',
        defaultMessage: 'Revert to this',
    },
    confirmRevert: {
        id: 'app.skin-site.wiki.confirm-revert',
        defaultMessage: 'Confirm revert',
    },
    revertDone: {
        id: 'app.skin-site.wiki.revert-done',
        defaultMessage: 'Page reverted to the selected revision.',
    },
    revisionPreview: {
        id: 'app.skin-site.wiki.revision-preview',
        defaultMessage: 'Preview of revision #{id}',
    },
    closePreview: {
        id: 'app.skin-site.wiki.close-preview',
        defaultMessage: 'Close preview',
    },
    diffTitle: {
        id: 'app.skin-site.wiki.diff-title',
        defaultMessage: 'Line diff against the current revision',
    },
    cancel: { id: 'app.skin-site.wiki.cancel', defaultMessage: 'Cancel' },
})

const titleInput = ref(props.initialTitle)
const page = ref<SkinSiteWikiPageDetail | null>(null)
const loading = ref(false)
const notFound = ref(false)
const navStack = ref<string[]>([])

const currentTitle = computed(() => page.value?.title ?? '')

const watching = computed(() => page.value?.watched ?? false)
const watchBusy = ref(false)
const moving = ref(false)
const moveBusy = ref(false)
const moveTarget = ref('')
let pageRequest = 0

async function toggleWatch() {
    const current = page.value
    if (!current || watchBusy.value || moveBusy.value) return
    watchBusy.value = true
    try {
        const res = await skinSiteWikiWatch(current.title, !current.watched)
        if (!res.success) throw new Error(res.errorMessage)
        if (page.value === current) current.watched = res.payload
    } catch (error) {
        handleError(error)
    } finally {
        watchBusy.value = false
    }
}

function openMove() {
    if (!page.value?.canEdit || moveBusy.value) return
    moveTarget.value = page.value.title
    moving.value = true
}

async function confirmMove() {
    const current = page.value
    const targetTitle = moveTarget.value.trim()
    if (
        !current?.canEdit ||
        !moving.value ||
        moveBusy.value ||
        watchBusy.value ||
        !targetTitle ||
        targetTitle === current.title
    )
        return
    moveBusy.value = true
    try {
        const res = await skinSiteWikiMove({
            title: current.title,
            targetTitle,
            leaveRedirect: true,
        })
        if (!res.success) throw new Error(res.errorMessage)
        if (page.value !== current) return
        page.value = res.payload
        titleInput.value = res.payload.title
        moving.value = false
        backToRead()
    } catch (error) {
        handleError(error)
    } finally {
        moveBusy.value = false
    }
}

async function openPage(title: string, remember = true) {
    const trimmed = title.trim()
    if (!trimmed) return
    const request = ++pageRequest
    const previous = currentTitle.value
    titleInput.value = trimmed
    loading.value = true
    notFound.value = false
    moving.value = false
    backToRead()
    try {
        const res = await skinSiteWikiPage(trimmed)
        if (request !== pageRequest) return
        if (remember && previous && previous !== trimmed) navStack.value.push(previous)
        if (!res.success) {
            notFound.value = true
            page.value = null
            return
        }
        page.value = res.payload
        titleInput.value = res.payload.title
    } catch (error) {
        if (request !== pageRequest) return
        handleError(error)
        notFound.value = true
        page.value = null
    } finally {
        if (request === pageRequest) loading.value = false
    }
}

function goBack() {
    const prev = navStack.value.pop()
    if (prev) void openPage(prev, false)
}

function formatDate(ts: number): string {
    try {
        return new Date(ts).toLocaleString()
    } catch {
        return '—'
    }
}

const mode = ref<'read' | 'history'>('read')
const history = ref<SkinSiteWikiRevisionInfo[]>([])
const historyLoading = ref(false)

const selectedRevisionId = ref<number | null>(null)
const selectedRevisionNodes = ref<SkinSiteWikiNode[] | null>(null)
const diffLines = ref<SkinSiteWikiDiffLine[]>([])
const pendingRevertId = ref<number | null>(null)
const reverting = ref(false)

async function showHistory() {
    if (!page.value) return
    mode.value = 'history'
    historyLoading.value = true
    try {
        const res = await skinSiteWikiHistory(page.value.title)
        if (!res.success) throw new Error(res.errorMessage)
        history.value = res.payload.items ?? []
    } catch (error) {
        handleError(error)
        history.value = []
    } finally {
        historyLoading.value = false
    }
}

function closeRevisionPreview() {
    selectedRevisionId.value = null
    selectedRevisionNodes.value = null
    diffLines.value = []
}

function backToRead() {
    mode.value = 'read'
    closeRevisionPreview()
    pendingRevertId.value = null
}

async function viewRevision(revisionId: number) {
    if (!page.value) return
    try {
        const res = await skinSiteWikiRevision(page.value.title, revisionId)
        if (!res.success) throw new Error(res.errorMessage)
        selectedRevisionId.value = revisionId
        selectedRevisionNodes.value = res.payload.nodes ?? []
        diffLines.value = []
        if (revisionId !== page.value.revisionId) {
            const diff = await skinSiteWikiDiff(page.value.title, revisionId, page.value.revisionId)
            if (diff.success) diffLines.value = diff.payload ?? []
        }
    } catch (error) {
        handleError(error)
    }
}

async function revertToRevision(revisionId: number) {
    if (!page.value || reverting.value) return
    reverting.value = true
    try {
        const res = await skinSiteWikiRevert({
            title: page.value.title,
            revisionId,
            baseRevisionId: page.value.revisionId,
        })
        if (!res.success) throw new Error(res.errorMessage)
        page.value = res.payload
        pendingRevertId.value = null
        backToRead()
        addNotification({ type: 'success', title: formatMessage(messages.revertDone) })
    } catch (error) {
        handleError(error)
    } finally {
        reverting.value = false
    }
}

function onNavigate(title: string) {
    if (title) void openPage(title)
}

onMounted(() => {
    if (props.initialTitle) void openPage(props.initialTitle)
})
</script>

<template>
    <div class="flex w-full flex-col gap-4">
        <div class="flex flex-wrap items-center gap-2">
            <button
                v-if="navStack.length"
                type="button"
                class="rounded-lg bg-surface-4 px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:brightness-110"
                @click="goBack"
            >
                ← {{ formatMessage(messages.back) }}
            </button>
            <h2 class="m-0 text-lg font-bold text-[var(--color-text-primary)]">
                {{ formatMessage(messages.title) }}
            </h2>
            <input
                v-model="titleInput"
                type="text"
                :placeholder="formatMessage(messages.searchPlaceholder)"
                class="min-w-0 flex-1 rounded-lg border border-solid border-surface-5 bg-bg-raised px-3 py-1.5 text-xs text-[var(--color-text-primary)] outline-none focus:border-brand"
                @keyup.enter="openPage(titleInput)"
            />
            <button
                type="button"
                class="rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-[var(--color-text-primary)] hover:brightness-110"
                @click="openPage(titleInput)"
            >
                {{ formatMessage(messages.open) }}
            </button>
            <template v-if="page">
                <button
                    type="button"
                    class="rounded-lg px-3 py-1.5 text-xs font-semibold"
                    :class="
                        mode === 'read'
                            ? 'bg-brand text-[var(--color-text-primary)]'
                            : 'bg-surface-4 text-[var(--color-text-tertiary)]'
                    "
                    @click="backToRead"
                >
                    {{ formatMessage(messages.read) }}
                </button>
                <button
                    type="button"
                    class="rounded-lg px-3 py-1.5 text-xs font-semibold"
                    :class="
                        mode === 'history'
                            ? 'bg-brand text-[var(--color-text-primary)]'
                            : 'bg-surface-4 text-[var(--color-text-tertiary)]'
                    "
                    @click="showHistory"
                >
                    {{ formatMessage(messages.history) }}
                </button>
            </template>
        </div>

        <WikiBrowser @navigate="onNavigate" />

        <div
            v-if="loading"
            class="flex min-h-48 items-center justify-center gap-2 text-sm text-[var(--color-text-tertiary)]"
        >
            <SpinnerIcon class="size-4 animate-spin" />
            {{ formatMessage(messages.loading) }}
        </div>
        <p
            v-else-if="notFound"
            class="m-0 rounded-lg border border-solid border-surface-5 bg-bg-raised p-4 text-sm text-[var(--color-text-tertiary)]"
        >
            {{ formatMessage(messages.notFound) }}
        </p>
        <p
            v-else-if="!page"
            class="m-0 rounded-lg border border-solid border-surface-5 bg-bg-raised p-4 text-sm text-[var(--color-text-tertiary)]"
        >
            {{ formatMessage(messages.empty) }}
        </p>
        <template v-else-if="mode === 'read'">
            <div
                class="flex flex-wrap items-baseline justify-between gap-2 border-b border-solid border-surface-5 pb-2"
            >
                <h1 class="m-0 text-2xl font-bold text-[var(--color-text-primary)]">
                    {{ page.title }}
                </h1>
                <div class="flex flex-wrap items-center gap-1.5">
                    <span class="text-[11px] text-[var(--color-text-tertiary)]">
                        {{ formatMessage(messages.revision, { id: page.revisionId }) }}
                    </span>
                    <button
                        type="button"
                        class="rounded-lg px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                        :class="
                            watching
                                ? 'bg-brand text-[var(--color-text-primary)]'
                                : 'bg-surface-4 text-[var(--color-text-tertiary)]'
                        "
                        :disabled="watchBusy || moveBusy"
                        @click="toggleWatch"
                    >
                        {{ formatMessage(watching ? messages.unwatch : messages.watch) }}
                    </button>
                    <button
                        v-if="page.canEdit"
                        type="button"
                        class="rounded-lg bg-surface-4 px-2.5 py-1 text-xs font-semibold text-[var(--color-text-tertiary)] hover:brightness-110"
                        @click="openMove"
                    >
                        {{ formatMessage(messages.move) }}
                    </button>
                </div>
            </div>

            <div
                v-if="moving"
                class="flex flex-wrap items-center gap-2 rounded-lg border border-solid border-surface-5 bg-bg-raised p-2"
            >
                <input
                    v-model="moveTarget"
                    type="text"
                    :placeholder="formatMessage(messages.moveTarget)"
                    class="min-w-0 flex-1 rounded-lg border border-solid border-surface-5 bg-bg px-2 py-1 text-xs text-[var(--color-text-primary)] outline-none focus:border-brand"
                    @keyup.enter="confirmMove"
                />
                <button
                    type="button"
                    class="rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-[var(--color-text-primary)] disabled:opacity-50"
                    :disabled="
                        moveBusy ||
                        watchBusy ||
                        !moveTarget.trim() ||
                        moveTarget.trim() === page.title
                    "
                    @click="confirmMove"
                >
                    {{ formatMessage(messages.moveConfirm) }}
                </button>
                <button
                    type="button"
                    class="rounded-lg bg-surface-4 px-2.5 py-1 text-xs font-semibold text-[var(--color-text-tertiary)]"
                    @click="moving = false"
                >
                    {{ formatMessage(messages.cancel) }}
                </button>
            </div>

            <p class="m-0 text-[11px] text-[var(--color-text-tertiary)]">
                {{
                    formatMessage(messages.updatedAt, {
                        date: formatDate(page.updatedAt),
                        author: page.authorName,
                    })
                }}
            </p>

            <div
                v-if="page.redirectTarget"
                class="rounded-lg border border-solid border-yellow/40 bg-yellow/10 p-3 text-xs text-[var(--color-yellow)]"
            >
                重定向到
                <button
                    type="button"
                    class="font-semibold underline underline-offset-2"
                    @click="openPage(page.redirectTarget ?? '')"
                >
                    {{ page.redirectTarget }}
                </button>
            </div>

            <article class="min-w-0 text-sm leading-7 text-[var(--color-text-primary)]">
                <WikiNodeRenderer :nodes="page.nodes" @navigate="onNavigate" />
            </article>

            <div v-if="page.categories.length" class="flex flex-wrap items-center gap-2 pt-2">
                <span class="text-[11px] text-[var(--color-text-tertiary)]"
                    >{{ formatMessage(messages.categories) }}:</span
                >
                <span
                    v-for="category in page.categories"
                    :key="category"
                    class="rounded bg-bg-raised px-2 py-0.5 text-[11px] text-[var(--color-text-tertiary)]"
                >
                    {{ category }}
                </span>
            </div>
        </template>

        <template v-else>
            <div
                v-if="historyLoading"
                class="flex min-h-32 items-center justify-center gap-2 text-sm text-[var(--color-text-tertiary)]"
            >
                <SpinnerIcon class="size-4 animate-spin" />
                {{ formatMessage(messages.loading) }}
            </div>
            <template v-else>
                <div
                    v-if="selectedRevisionNodes"
                    class="flex flex-col gap-3 rounded-xl border border-solid border-surface-5 bg-bg-raised p-4"
                >
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-sm font-semibold text-[var(--color-text-primary)]">
                            {{
                                formatMessage(messages.revisionPreview, { id: selectedRevisionId })
                            }}
                        </span>
                        <button
                            type="button"
                            class="rounded-lg bg-surface-4 px-3 py-1 text-xs font-semibold text-[var(--color-text-tertiary)] hover:brightness-110"
                            @click="closeRevisionPreview"
                        >
                            {{ formatMessage(messages.closePreview) }}
                        </button>
                    </div>
                    <article class="min-w-0 text-sm leading-7 text-[var(--color-text-primary)]">
                        <WikiNodeRenderer :nodes="selectedRevisionNodes" @navigate="onNavigate" />
                    </article>
                    <details
                        v-if="diffLines.length"
                        class="rounded-lg border border-solid border-surface-5 p-3"
                    >
                        <summary
                            class="cursor-pointer text-xs font-semibold text-[var(--color-text-primary)]"
                        >
                            {{ formatMessage(messages.diffTitle) }}
                        </summary>
                        <div class="mt-2 max-h-96 overflow-auto font-mono text-[11px]">
                            <div
                                v-for="(line, idx) in diffLines"
                                :key="idx"
                                class="px-2 py-0.5 whitespace-pre-wrap"
                                :class="
                                    line.type === 'ADDED'
                                        ? 'bg-green/15 text-green'
                                        : line.type === 'REMOVED'
                                          ? 'bg-red/15 text-red'
                                          : 'text-[var(--color-text-tertiary)]'
                                "
                            >
                                {{
                                    line.type === 'ADDED'
                                        ? '+'
                                        : line.type === 'REMOVED'
                                          ? '-'
                                          : ' '
                                }}{{ line.text }}
                            </div>
                        </div>
                    </details>
                </div>

                <p
                    v-if="!history.length"
                    class="m-0 rounded-lg border border-solid border-surface-5 bg-bg-raised p-4 text-sm text-[var(--color-text-tertiary)]"
                >
                    {{ formatMessage(messages.historyEmpty) }}
                </p>
                <div v-else class="flex flex-col divide-y divide-surface-5">
                    <div
                        v-for="revision in history"
                        :key="revision.id"
                        class="flex flex-wrap items-start justify-between gap-3 py-3"
                    >
                        <div class="min-w-0 flex-1">
                            <div class="flex flex-wrap items-center gap-2">
                                <span
                                    class="text-sm font-semibold text-[var(--color-text-primary)]"
                                    >{{ revision.authorName }}</span
                                >
                                <span
                                    v-if="revision.minor"
                                    class="rounded bg-surface-4 px-2 py-0.5 text-[10px] text-[var(--color-text-tertiary)]"
                                >
                                    {{ formatMessage(messages.minor) }}
                                </span>
                                <span class="text-[10px] text-[var(--color-text-tertiary)]"
                                    >#{{ revision.id }}</span
                                >
                            </div>
                            <p class="m-0 mt-1 text-xs text-[var(--color-text-tertiary)]">
                                {{ revision.summary || formatMessage(messages.noSummary) }}
                            </p>
                            <p class="m-0 mt-0.5 text-[10px] text-[var(--color-text-tertiary)]">
                                {{ formatDate(revision.createdAt) }}
                            </p>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                            <button
                                type="button"
                                class="rounded-lg bg-surface-4 px-3 py-1 text-xs font-semibold text-[var(--color-text-primary)] hover:brightness-110"
                                @click="viewRevision(revision.id)"
                            >
                                {{ formatMessage(messages.viewRevision) }}
                            </button>
                            <template v-if="page && revision.id !== page.revisionId">
                                <button
                                    v-if="pendingRevertId !== revision.id"
                                    type="button"
                                    class="rounded-lg bg-yellow/20 px-3 py-1 text-xs font-semibold text-[var(--color-yellow)] hover:brightness-110 disabled:opacity-50"
                                    :disabled="reverting"
                                    @click="pendingRevertId = revision.id"
                                >
                                    {{ formatMessage(messages.revertTo) }}
                                </button>
                                <template v-else>
                                    <button
                                        type="button"
                                        class="rounded-lg bg-[var(--color-yellow)] px-3 py-1 text-xs font-semibold text-[var(--color-text-primary)] hover:brightness-110 disabled:opacity-50"
                                        :disabled="reverting"
                                        @click="revertToRevision(revision.id)"
                                    >
                                        {{ formatMessage(messages.confirmRevert) }}
                                    </button>
                                    <button
                                        type="button"
                                        class="rounded-lg bg-surface-4 px-3 py-1 text-xs font-semibold text-[var(--color-text-tertiary)]"
                                        @click="pendingRevertId = null"
                                    >
                                        {{ formatMessage(messages.cancel) }}
                                    </button>
                                </template>
                            </template>
                        </div>
                    </div>
                </div>
            </template>
        </template>
    </div>
</template>
