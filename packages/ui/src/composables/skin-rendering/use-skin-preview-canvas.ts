// SPDX-License-Identifier: GPL-3.0-only

import * as THREE from 'three'
import { onBeforeUnmount, onMounted, type Ref, watch } from 'vue'

import type { SkinPreviewTuple } from './types'

type PreviewCamera = { fov: number; position: SkinPreviewTuple; target: SkinPreviewTuple }

// Own one renderer and one frame loop per preview. A nested Tres app would also
// register its scene with Vue devtools, keeping the whole canvas alive on exit.
export function useSkinPreviewCanvas(options: {
	canvas: Readonly<Ref<HTMLCanvasElement | null>>
	scene: Ref<THREE.Object3D | null>
	cameraConfig: Ref<PreviewCamera>
	spotlightShader: THREE.ShaderMaterialParameters
	spotlightPosition: Ref<SkinPreviewTuple>
	spotlightScale: Ref<SkinPreviewTuple>
	modelOffset: Ref<SkinPreviewTuple>
	rotation: Ref<SkinPreviewTuple>
	position: Ref<SkinPreviewTuple>
	scale: Ref<SkinPreviewTuple>
	updateAnimation: (delta: number) => void
}) {
	let dispose: (() => void) | undefined
	let interactiveUntil = 0

	function requestSmoothMotion() {
		interactiveUntil = performance.now() + 650
	}

	onMounted(() => {
		const canvas = options.canvas.value
		if (!canvas) return
		const renderer = new THREE.WebGLRenderer({
			canvas,
			alpha: true,
			antialias: true,
			premultipliedAlpha: false,
		})
		renderer.toneMapping = THREE.ACESFilmicToneMapping
		const stage = new THREE.Scene()
		const camera = new THREE.PerspectiveCamera()
		const pivot = new THREE.Group()
		const model = new THREE.Group()
		pivot.add(model)
		const spotlight = new THREE.Mesh(
			new THREE.CircleGeometry(1, 128),
			new THREE.ShaderMaterial(options.spotlightShader),
		)
		spotlight.rotation.x = -Math.PI / 2
		const light = new THREE.DirectionalLight(0xffffff, 1.2)
		light.position.set(-3, 4, -2)
		stage.add(pivot, spotlight, new THREE.AmbientLight(0xffffff, 2), light)

		let frame: number | undefined
		let previous = 0
		let next = 0
		let visible = false
		let disposed = false

		watch(
			options.scene,
			(scene) => {
				model.clear()
				if (scene) model.add(scene)
				updateVisibility()
			},
			{ immediate: true },
		)
		watch(
			options.cameraConfig,
			({ position, target, fov }) => {
				camera.position.set(...position)
				camera.lookAt(...target)
				camera.fov = fov
				camera.updateProjectionMatrix()
			},
			{ immediate: true },
		)

		function draw(now: number) {
			frame = requestAnimationFrame(draw)
			if (now + 1 < next) return
			// Keep input responsive while halving idle work on a 60 Hz display.
			const interval = 1000 / (now < interactiveUntil ? 60 : 30)
			next = Math.max(next, now - interval / 2) + interval
			options.updateAnimation(previous ? Math.min((now - previous) / 1000, 0.1) : 0)
			previous = now
			pivot.rotation.set(...options.rotation.value)
			pivot.position.set(...options.position.value)
			pivot.scale.set(...options.scale.value)
			model.position.set(...options.modelOffset.value)
			spotlight.position.set(...options.spotlightPosition.value)
			spotlight.scale.set(...options.spotlightScale.value)
			renderer.render(stage, camera)
		}
		function updateVisibility() {
			if (disposed || document.hidden || !visible || !options.scene.value) {
				if (frame !== undefined) cancelAnimationFrame(frame)
				frame = undefined
				previous = 0
				next = 0
			} else if (frame === undefined) {
				frame = requestAnimationFrame(draw)
			}
		}
		const resize = () => {
			const { clientWidth: width, clientHeight: height } = canvas
			if (!width || !height) return
			renderer.setDrawingBufferSize(width, height, Math.min(window.devicePixelRatio || 1, 2))
			camera.aspect = width / height
			camera.updateProjectionMatrix()
		}
		const sizeObserver = new ResizeObserver(resize)
		const visibilityObserver = new IntersectionObserver(([entry]) => {
			visible = entry.isIntersecting
			updateVisibility()
		})
		sizeObserver.observe(canvas)
		visibilityObserver.observe(canvas)
		document.addEventListener('visibilitychange', updateVisibility)
		window.addEventListener('resize', resize)
		resize()

		dispose = () => {
			disposed = true
			visibilityObserver.disconnect()
			sizeObserver.disconnect()
			document.removeEventListener('visibilitychange', updateVisibility)
			window.removeEventListener('resize', resize)
			if (frame !== undefined) cancelAnimationFrame(frame)
			model.clear()
			spotlight.geometry.dispose()
			spotlight.material.dispose()
			renderer.dispose()
			renderer.forceContextLoss()
		}
	})

	onBeforeUnmount(() => dispose?.())
	return { requestSmoothMotion }
}
