// SPDX-License-Identifier: GPL-3.0-only

import { arrayBufferToBase64 } from '@modrinth/utils'
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'

import { determineModelType, get_default_skins, normalize_skin_texture } from '@/helpers/skins'

import { paintLine, type Point, sameSkin, type SkinDraft } from './skin-paint'

export function useSkinPaint(onChange: (draft?: SkinDraft) => void) {
    const canvas = shallowRef<HTMLCanvasElement>()
    const model = ref<SkinDraft['model']>('default')
    const revision = ref(0)
    const color = ref('#ed649d')
    const tool = ref<'brush' | 'erase' | 'pick'>('brush')
    const ready = ref(false)
    const dirty = ref(false)
    const history = shallowRef<SkinDraft[]>([])
    const index = ref(0)
    const canUndo = computed(() => index.value > 0)
    const canRedo = computed(() => index.value < history.value.length - 1)
    let original: SkinDraft
    let stroke: { pointer: number; point: Point } | undefined
    let frame = 0

    function context() {
        return canvas.value!.getContext('2d', { willReadFrequently: true })!
    }

    function snapshot(): SkinDraft {
        return { pixels: context().getImageData(0, 0, 64, 64), model: model.value }
    }

    function changed(draft: SkinDraft) {
        dirty.value = !sameSkin(original, draft)
        onChange(dirty.value ? draft : undefined)
        revision.value++
    }

    function restore(draft: SkinDraft) {
        context().putImageData(draft.pixels, 0, 0)
        model.value = draft.model
        changed(draft)
    }

    function commit() {
        const draft = snapshot()
        if (sameSkin(draft, history.value[index.value])) return
        history.value = [...history.value.slice(0, index.value + 1), draft].slice(-64)
        index.value = history.value.length - 1
        changed(draft)
    }

    function move(offset: number) {
        const draft = history.value[index.value + offset]
        if (!draft || stroke) return
        index.value += offset
        restore(draft)
    }

    function markApplied() {
        original = snapshot()
        history.value = [original]
        index.value = 0
        changed(original)
        ready.value = true
    }

    async function load(source?: string, variant?: SkinDraft['model'], draft?: SkinDraft) {
        if (!source) {
            const skins = await get_default_skins()
            source = skins.find((s) => s.name === 'Steve' && s.variant === 'CLASSIC')?.texture
            variant = 'default'
        }
        if (!source) throw new Error('Missing skin template')
        const data = await normalize_skin_texture(source, true)
        const url = 'data:image/png;base64,' + arrayBufferToBase64(data)
        const image = new Image()
        image.src = url
        await image.decode()
        const nextModel =
            variant ?? ((await determineModelType(url)) === 'SLIM' ? 'slim' : 'default')
        if (!canvas.value) return
        const ctx = context()
        ctx.clearRect(0, 0, 64, 64)
        ctx.drawImage(image, 0, 0)
        model.value = nextModel
        if (!ready.value) {
            markApplied()
            if (draft) {
                restore(draft)
                commit()
            }
        } else commit()
    }

    function point(event: PointerEvent) {
        const area = canvas.value!.getBoundingClientRect()
        const pixel = (v: number) => Math.max(0, Math.min(63, Math.floor(v * 64)))
        return {
            x: pixel((event.clientX - area.left) / area.width),
            y: pixel((event.clientY - area.top) / area.height),
        }
    }

    function draw(event: PointerEvent) {
        if (!stroke || stroke.pointer !== event.pointerId) return
        const end = point(event)
        const ctx = context()
        ctx.fillStyle = color.value
        paintLine(stroke.point, end, (x, y) => {
            if (tool.value === 'erase') ctx.clearRect(x, y, 1, 1)
            else ctx.fillRect(x, y, 1, 1)
        })
        stroke.point = end
        if (!frame)
            frame = requestAnimationFrame(() => {
                frame = 0
                revision.value++
            })
    }

    function start(event: PointerEvent) {
        if (stroke || event.button !== 0 || !ready.value) return
        const p = point(event)
        if (tool.value === 'pick' || event.altKey) {
            const rgba = context().getImageData(p.x, p.y, 1, 1).data
            if (rgba[3]) {
                color.value =
                    '#' +
                    Array.from(rgba.slice(0, 3), (v) => v.toString(16).padStart(2, '0')).join('')
                tool.value = 'brush'
            }
            return
        }
        canvas.value!.setPointerCapture(event.pointerId)
        stroke = { pointer: event.pointerId, point: p }
        draw(event)
    }

    function finish(event?: PointerEvent) {
        if (!stroke || (event && stroke.pointer !== event.pointerId)) return
        stroke = undefined
        commit()
    }

    function reset() {
        restore(original)
        commit()
    }

    onBeforeUnmount(() => {
        finish()
        cancelAnimationFrame(frame)
    })

    return {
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
    }
}
