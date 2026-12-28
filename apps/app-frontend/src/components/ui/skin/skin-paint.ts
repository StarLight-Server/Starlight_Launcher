// SPDX-License-Identifier: GPL-3.0-only

export type SkinDraft = { pixels: ImageData; model: 'default' | 'slim' }
export type Point = { x: number; y: number }

// Interpolate in texture coordinates so fast drags leave a continuous one-pixel stroke.
export function paintLine(from: Point, to: Point, paint: (x: number, y: number) => void) {
    const dx = to.x - from.x
    const dy = to.y - from.y
    const steps = Math.max(Math.abs(dx), Math.abs(dy))
    paint(from.x, from.y)
    for (let i = 1; i <= steps; ++i) {
        paint(Math.round(from.x + (i * dx) / steps), Math.round(from.y + (i * dy) / steps))
    }
}

export function sameSkin(a: SkinDraft, b: SkinDraft) {
    return a.model === b.model && a.pixels.data.every((v, i) => v === b.pixels.data[i])
}
