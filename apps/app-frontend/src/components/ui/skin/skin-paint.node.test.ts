// SPDX-License-Identifier: GPL-3.0-only

import assert from 'node:assert/strict'
import test from 'node:test'

import { paintLine, sameSkin, type SkinDraft } from './skin-paint.ts'

test('single clicks and fast drags paint every pixel along the stroke', () => {
    for (const [x, y] of [
        [0, 0],
        [63, 1],
        [4, 63],
        [31, 31],
        [63, 63],
    ]) {
        const points: number[][] = []
        paintLine({ x, y }, { x: 0, y: 0 }, (u, v) => points.push([u, v]))
        assert.equal(points.length, Math.max(x, y) + 1)
        assert.deepEqual(points[0], [x, y])
        assert.deepEqual(points.at(-1), [0, 0])
        points.slice(1).forEach(([u, v], i) => {
            assert.ok(Math.abs(points[i][0] - u) <= 1 && Math.abs(points[i][1] - v) <= 1)
        })
    }
})

test('draft comparison detects model-only changes and erased pixels', () => {
    const draft = (alpha: number): SkinDraft => ({
        pixels: { data: new Uint8ClampedArray([10, 20, 30, alpha]) } as ImageData,
        model: 'default',
    })
    assert.equal(sameSkin(draft(255), draft(255)), true)
    assert.equal(sameSkin(draft(255), draft(0)), false)
    assert.equal(sameSkin(draft(255), { ...draft(255), model: 'slim' }), false)
})
