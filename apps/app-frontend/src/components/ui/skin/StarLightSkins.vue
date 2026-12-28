<!-- SPDX-License-Identifier: GPL-3.0-only -->
<script setup lang="ts">
import { CheckIcon, EditIcon, TrashIcon, UploadIcon } from '@modrinth/assets'
import {
    Button,
    commonMessages,
    ConfirmModal,
    defineMessages,
    injectNotificationManager,
    SkinPreviewRenderer,
    useVIntl,
} from '@modrinth/ui'
import { arrayBufferToBase64 } from '@modrinth/utils'
import { save } from '@tauri-apps/plugin-dialog'
import { writeFile } from '@tauri-apps/plugin-fs'
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'

import {
    reloadSkinSitePlayers,
    requestSkinSiteSkinUpdate,
    type SkinSitePlayer,
    skinSiteUser,
} from '@/composables/skin-site-session'
import {
    skinSiteDeleteTexture,
    skinSiteUploadTexture,
    type SkinTextureType,
} from '@/helpers/skin-site-api'
import { fetchImageAsDataUrl } from '@/helpers/skin-site-render'
import { skinExportFilename } from '@/helpers/skins'

import type { SkinDraft } from './skin-paint'
import { useSkinPaint } from './useSkinPaint'

const props = defineProps<{
    player: SkinSitePlayer
    drafts: Map<string, SkinDraft>
    readOnly: boolean
    nametag?: string
    nametagFontFamily?: string
}>()
const { formatMessage: t } = useVIntl()
const { handleError, addNotification } = injectNotificationManager()
const messages = defineMessages({
    title: { id: 'app.skins.starlight.title', defaultMessage: 'StarLight skins' },
    paint: { id: 'app.skins.starlight.paint', defaultMessage: 'Paint skin' },
    manage: { id: 'app.skins.starlight.manage', defaultMessage: 'Textures' },
    brush: { id: 'app.skins.starlight.brush', defaultMessage: 'Brush' },
    erase: { id: 'app.skins.starlight.erase', defaultMessage: 'Eraser' },
    pick: { id: 'app.skins.starlight.pick', defaultMessage: 'Pick color' },
    color: { id: 'app.skins.starlight.color', defaultMessage: 'Brush color' },
    undo: { id: 'app.skins.starlight.undo', defaultMessage: 'Undo' },
    redo: { id: 'app.skins.starlight.redo', defaultMessage: 'Redo' },
    classic: { id: 'app.skins.starlight.classic', defaultMessage: 'Classic' },
    slim: { id: 'app.skins.starlight.slim', defaultMessage: 'Slim' },
    apply: { id: 'app.skins.starlight.apply', defaultMessage: 'Apply to {player}' },
    reset: { id: 'app.skins.starlight.reset', defaultMessage: 'Reset' },
    equipped: { id: 'app.skins.starlight.equipped', defaultMessage: 'Equipped' },
    empty: { id: 'app.skins.starlight.empty', defaultMessage: 'Not equipped' },
    template: {
        id: 'app.skins.starlight.template',
        defaultMessage: 'No skin set. Previewing a starter skin.',
    },
    preview: { id: 'app.skins.starlight.preview', defaultMessage: 'Preview · Not applied' },
    removeConfirm: {
        id: 'app.skins.starlight.remove-confirm',
        defaultMessage: 'Remove {texture} from {player}?',
    },
    failed: { id: 'app.skins.starlight.failed', defaultMessage: 'Could not load this skin.' },
    again: { id: 'app.skins.starlight.again', defaultMessage: 'Retry' },
    exportPng: { id: 'app.skins.starlight.export-png', defaultMessage: 'Save PNG' },
    hint: {
        id: 'app.skins.starlight.hint',
        defaultMessage: 'Draw on the texture and rotate the model to check your work.',
    },
    readOnly: { id: 'app.skins.starlight.read-only', defaultMessage: 'This player is read-only.' },
    importPng: { id: 'app.skins.starlight.import-png', defaultMessage: 'Import PNG' },
    SKIN: { id: 'app.skin-site.profile-view.skin', defaultMessage: 'Skin' },
    CAPE: { id: 'app.skin-site.profile-view.cape', defaultMessage: 'Cape' },
    ELYTRA: { id: 'app.skin-site.profile-view.elytra', defaultMessage: 'Elytra' },
    upload: { id: 'app.skin-site.profile-view.upload', defaultMessage: 'Upload' },
    remove: { id: 'app.skin-site.profile-view.remove', defaultMessage: 'Remove' },
    uploaded: { id: 'app.skin-site.profile-view.uploaded', defaultMessage: 'Texture updated.' },
    removed: { id: 'app.skin-site.profile-view.removed', defaultMessage: 'Texture removed.' },
})

const playerId = props.player.uuid
const draftKey = skinSiteUser.value?.uuid + ':' + playerId
const {
    canvas,
    model,
    color,
    tool,
    revision,
    ready,
    dirty,
    load,
    start,
    draw,
    finish,
    move,
    canRedo,
    canUndo,
    markApplied,
    reset,
    commit,
} = useSkinPaint((draft) => {
    if (draft) props.drafts.set(draftKey, draft)
    else props.drafts.delete(draftKey)
})
const editing = ref(props.drafts.has(draftKey))
const busy = ref(false)
const blocked = computed(() => props.readOnly || busy.value)
const failed = ref(false)
const cape = ref<string>()
const input = useTemplateRef<HTMLInputElement>('input')
const confirmRemove = useTemplateRef('confirmRemove')
const target = ref<SkinTextureType>('SKIN')
const tools = ['brush', 'erase', 'pick'] as const
const types = ['SKIN', 'CAPE', 'ELYTRA'] as const
const textures = computed(() => ({
    SKIN: props.player.skinDataUrl,
    CAPE: props.player.capeUrl,
    ELYTRA: props.player.elytraUrl,
}))
let unmounted = false
onBeforeUnmount(() => {
    unmounted = true
})

watch(
    () => props.player.capeUrl,
    async (url, _, onCleanup) => {
        cape.value = undefined
        if (!url) return
        let stale = false
        onCleanup(() => {
            stale = true
        })
        try {
            const data = await fetchImageAsDataUrl(url)
            if (!stale) cape.value = data
        } catch (error) {
            if (!stale) handleError(error)
        }
    },
    { immediate: true },
)

async function initialize(retry = false) {
    busy.value = true
    failed.value = false
    try {
        if (retry) await reloadSkinSitePlayers()
        if (unmounted) return
        if (props.player.skinState === 'error') {
            failed.value = true
            return
        }
        await load(
            props.player.skinDataUrl,
            props.player.model ?? 'default',
            props.drafts.get(draftKey),
        )
    } catch (error) {
        failed.value = true
        handleError(error)
    } finally {
        busy.value = false
    }
}
onMounted(() => initialize())

async function importSkin(bytes: Uint8Array | ArrayBuffer) {
    if (unmounted || blocked.value || !ready.value) return
    busy.value = true
    try {
        await load('data:image/png;base64,' + arrayBufferToBase64(bytes))
    } catch (error) {
        handleError(error)
    } finally {
        busy.value = false
    }
}
defineExpose({ importSkin })

function choose(type: SkinTextureType) {
    target.value = type
    input.value?.click()
}

function askRemove(type: SkinTextureType) {
    target.value = type
    confirmRemove.value?.show()
}

function setModel(variant: SkinDraft['model']) {
    model.value = variant
    commit()
}

async function onFile(event: Event) {
    const el = event.target as HTMLInputElement
    const file = el.files?.[0]
    el.value = ''
    if (!file || blocked.value || unmounted) return
    if (target.value === 'SKIN') {
        try {
            await importSkin(await file.arrayBuffer())
        } catch (error) {
            handleError(error)
        }
    } else await saveTexture(target.value, file)
}

async function saveTexture(type: SkinTextureType, file?: File) {
    if (blocked.value || unmounted) return
    busy.value = true
    try {
        const result = file
            ? await skinSiteUploadTexture(playerId, file, type)
            : await skinSiteDeleteTexture(playerId, type)
        if (!result.success) throw new Error(result.errorMessage)
        addNotification({ type: 'success', title: t(file ? messages.uploaded : messages.removed) })
        if (unmounted) return
        await reloadSkinSitePlayers()
        if (type === 'SKIN' && !unmounted) {
            ready.value = false
            await initialize()
        }
    } catch (error) {
        handleError(error)
    } finally {
        busy.value = false
    }
}
async function apply() {
    if (blocked.value || !dirty.value || !canvas.value) return
    busy.value = true
    try {
        await requestSkinSiteSkinUpdate(playerId, canvas.value.toDataURL(), model.value)
        if (unmounted) return
        markApplied()
        addNotification({ type: 'success', title: t(messages.uploaded) })
    } catch (error) {
        handleError(error)
    } finally {
        busy.value = false
    }
}
async function exportPng() {
    if (!canvas.value) return
    try {
        const image = canvas.value.toDataURL()
        const path = await save({
            defaultPath: skinExportFilename({ name: props.player.name, texture_key: playerId }),
            filters: [{ name: 'PNG', extensions: ['png'] }],
        })
        if (path) await writeFile(path, new Uint8Array(await (await fetch(image)).arrayBuffer()))
    } catch (error) {
        handleError(error)
    }
}
</script>
<template>
    <section class="starlight-skins" data-onboarding-id="skins-page">
        <header class="flex flex-wrap items-center justify-between gap-3">
            <h1 class="m-0 text-2xl font-bold">{{ t(messages.title) }}</h1>
            <Button v-if="ready && !readOnly" @click="editing = !editing">
                <EditIcon />{{ t(editing ? messages.manage : messages.paint) }}
            </Button>
        </header>
        <div class="workspace">
            <div class="stage">
                <SkinPreviewRenderer
                    v-if="canvas && ready"
                    :texture-src="canvas"
                    :texture-revision="revision"
                    :cape-src="cape"
                    :variant="model === 'slim' ? 'SLIM' : 'CLASSIC'"
                    :nametag="nametag"
                    :nametag-font-family="nametagFontFamily"
                    :initial-rotation="Math.PI / 8"
                />
                <div v-else-if="failed" class="flex flex-col items-center gap-3">
                    {{ t(messages.failed) }}
                    <Button @click="initialize(true)">{{ t(messages.again) }}</Button>
                </div>
                <span v-else>{{ t(commonMessages.loadingLabel) }}</span>
            </div>
            <div class="flex min-w-0 flex-col gap-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <h2 class="m-0 text-xl font-semibold">{{ player.name }}</h2>
                    <span v-if="dirty" class="text-sm font-semibold text-brand">{{
                        t(messages.preview)
                    }}</span>
                </div>
                <p v-if="readOnly" class="m-0">{{ t(messages.readOnly) }}</p>
                <p v-else-if="ready && !dirty && !player.skinDataUrl" class="m-0">
                    {{ t(messages.template) }}
                </p>
                <div v-if="!editing || readOnly" class="flex flex-col gap-2">
                    <div v-for="kind in types" :key="kind" class="texture-row">
                        <div class="mr-auto">
                            <strong>{{ t(messages[kind]) }}</strong>
                            <div class="text-sm text-[var(--color-text-tertiary)]">
                                {{ t(textures[kind] ? messages.equipped : messages.empty) }}
                            </div>
                        </div>
                        <template v-if="!readOnly">
                            <Button :disabled="blocked || !ready" @click="choose(kind)">
                                <UploadIcon />{{
                                    t(kind === 'SKIN' ? messages.importPng : messages.upload)
                                }}
                            </Button>
                            <Button
                                v-if="textures[kind]"
                                :disabled="blocked || (kind === 'SKIN' && dirty)"
                                :aria-label="t(messages.remove) + ' ' + t(messages[kind])"
                                @click="askRemove(kind)"
                                ><TrashIcon class="text-red"
                            /></Button>
                        </template>
                    </div>
                </div>
                <div v-show="editing && !readOnly && ready" class="flex flex-col gap-3">
                    <div class="flex flex-wrap items-center gap-2">
                        <input
                            v-model="color"
                            class="swatch"
                            type="color"
                            :aria-label="t(messages.color)"
                            @input="tool = 'brush'"
                        />
                        <Button
                            v-for="item in tools"
                            :key="item"
                            :type="tool === item ? 'colored' : 'base'"
                            :color="tool === item ? 'brand' : undefined"
                            :aria-pressed="tool === item"
                            @click="tool = item"
                        >
                            {{ t(messages[item]) }}
                        </Button>
                        <Button :disabled="busy || !canUndo" @click="move(-1)">{{
                            t(messages.undo)
                        }}</Button>
                        <Button :disabled="busy || !canRedo" @click="move(1)">{{
                            t(messages.redo)
                        }}</Button>
                    </div>
                    <div class="sheet">
                        <canvas
                            ref="canvas"
                            width="64"
                            height="64"
                            :aria-label="t(messages.paint)"
                            :class="{ blocked }"
                            @pointerdown.prevent="!blocked && start($event)"
                            @pointermove="draw"
                            @pointerup="finish"
                            @pointercancel="finish"
                            @lostpointercapture="finish"
                        />
                    </div>
                    <div class="text-sm text-[var(--color-text-tertiary)]">
                        {{ t(messages.hint) }}
                    </div>
                </div>
                <div v-if="ready && !readOnly" class="flex flex-wrap items-center gap-2">
                    <Button
                        v-for="variant in ['default', 'slim'] as const"
                        :key="variant"
                        :disabled="blocked"
                        :aria-pressed="model === variant"
                        @click="setModel(variant)"
                    >
                        <CheckIcon v-if="model === variant" />{{
                            t(variant === 'slim' ? messages.slim : messages.classic)
                        }}
                    </Button>
                    <Button @click="exportPng">{{ t(messages.exportPng) }}</Button>
                </div>
                <div
                    v-if="ready && !readOnly && (dirty || !player.skinDataUrl)"
                    class="flex flex-wrap gap-2"
                >
                    <Button v-if="dirty" :disabled="blocked" @click="reset">{{
                        t(messages.reset)
                    }}</Button>
                    <Button
                        type="colored"
                        color="brand"
                        :disabled="blocked || !dirty"
                        @click="apply"
                    >
                        <CheckIcon />{{ t(messages.apply, { player: player.name }) }}
                    </Button>
                </div>
            </div>
        </div>
        <input ref="input" hidden type="file" accept="image/png" @change="onFile" />
        <ConfirmModal
            ref="confirmRemove"
            :title="t(messages.remove)"
            :description="
                t(messages.removeConfirm, { player: player.name, texture: t(messages[target]) })
            "
            :proceed-label="t(commonMessages.deleteLabel)"
            @proceed="saveTexture(target)"
        />
    </section>
</template>

<style scoped>
.starlight-skins {
    container-type: inline-size;
    padding: 1.5rem;
    max-width: 80rem;
    margin: auto;
}
.workspace {
    margin-top: 1.5rem;
    display: grid;
    grid-template-columns: minmax(0, 2fr) minmax(21rem, 3fr);
    gap: 2rem;
}
.stage {
    display: flex;
    align-items: center;
    justify-content: center;
    position: sticky;
    top: 2rem;
    height: clamp(20rem, calc(100dvh - 13rem), 42rem);
    border-radius: 1.25rem;
    background: radial-gradient(ellipse at center, var(--color-surface-4), transparent 72%);
}
.texture-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
    background: var(--color-surface-3);
    padding: 1rem;
    border-radius: 1rem;
}
.swatch {
    cursor: pointer;
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    border: none;
    background: transparent;
}
.sheet {
    position: relative;
    width: min(100%, 32rem, max(17rem, 100dvh - 24rem));
    aspect-ratio: 1;
    background: repeating-conic-gradient(#7c8290 0 25%, #989eab 0 50%) 0 0 / 6.25% 6.25%;
    border-radius: 0.5rem;
    overflow: hidden;
}
.sheet::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background:
        linear-gradient(#0002 1px, transparent 1px),
        linear-gradient(90deg, #0002 1px, transparent 1px);
    background-size: calc(100% / 64) calc(100% / 64);
}
canvas {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    image-rendering: pixelated;
    cursor: crosshair;
}
.blocked {
    pointer-events: none;
}
@container (max-width: 36rem) {
    .workspace {
        grid-template-columns: 1fr;
        gap: 1rem;
    }
    .stage {
        position: relative;
        top: auto;
        height: 18rem;
    }
}
</style>
