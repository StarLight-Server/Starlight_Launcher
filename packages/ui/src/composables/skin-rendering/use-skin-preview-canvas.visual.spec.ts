// SPDX-License-Identifier: GPL-3.0-only

import { mount } from '@vue/test-utils'
import * as THREE from 'three'
import { expect, it, vi } from 'vitest'
import { defineComponent, h, onUnmounted, ref, shallowRef } from 'vue'

import type { SkinPreviewTuple } from './types'
import { useSkinPreviewCanvas } from './use-skin-preview-canvas'

function mountPreview() {
	const update = vi.fn()
	let lookup: THREE.IUniform<THREE.Texture> | undefined
	const component = defineComponent({
		setup() {
			const canvas = ref<HTMLCanvasElement | null>(null)
			const material = new THREE.MeshStandardMaterial()
			material.onBeforeCompile = (shader) => {
				lookup = shader.uniforms.dfgLUT
			}
			const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material)
			const zero = ref<SkinPreviewTuple>([0, 0, 0])
			const unit = ref<SkinPreviewTuple>([1, 1, 1])
			useSkinPreviewCanvas({
				canvas,
				scene: shallowRef<THREE.Object3D | null>(mesh),
				cameraConfig: ref({
					fov: 40,
					position: [0, 0, 3] as SkinPreviewTuple,
					target: zero.value,
				}),
				spotlightShader: {},
				spotlightPosition: zero,
				spotlightScale: unit,
				modelOffset: zero,
				rotation: zero,
				position: zero,
				scale: unit,
				updateAnimation: update,
			})
			onUnmounted(() => {
				mesh.geometry.dispose()
				material.dispose()
			})
			return () => h('canvas', { ref: canvas, style: 'width: 96px; height: 96px' })
		},
	})
	const wrapper = mount(component, { attachTo: document.body })
	return { wrapper, update, lookup: () => lookup?.value }
}

it('releases the renderer-owned lighting texture on every preview unmount', async () => {
	// Three r185 otherwise registers every renderer on one permanent DFG LUT.
	for (let i = 0; i < 2; i++) {
		const { wrapper, lookup } = mountPreview()
		const released = vi.fn()
		try {
			await vi.waitFor(() => expect(lookup()?.isTexture).toBe(true), { timeout: 5000 })
			lookup()!.addEventListener('dispose', released)
		} finally {
			wrapper.unmount()
		}
		expect(released).toHaveBeenCalledOnce()
	}
})

it('pauses a hidden preview, resumes with a fresh clock and stops on unmount', async () => {
	const { wrapper, update } = mountPreview()
	try {
		await vi.waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 5000 })
		const canvas = wrapper.element as HTMLCanvasElement
		canvas.style.display = 'none'
		await new Promise((resolve) => setTimeout(resolve, 200))
		update.mockClear()
		await new Promise((resolve) => setTimeout(resolve, 150))
		expect(update).not.toHaveBeenCalled()
		canvas.style.display = 'block'
		await vi.waitFor(() => expect(update).toHaveBeenCalled(), { timeout: 5000 })
		expect(update.mock.calls[0][0]).toBe(0)
	} finally {
		wrapper.unmount()
	}
	update.mockClear()
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(update).not.toHaveBeenCalled()
})
