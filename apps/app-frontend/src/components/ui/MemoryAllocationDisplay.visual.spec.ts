// SPDX-License-Identifier: GPL-3.0-only

import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'

import MemoryAllocationDisplay from './MemoryAllocationDisplay.vue'

const { readMemory } = vi.hoisted(() => ({ readMemory: vi.fn() }))
vi.mock('@/helpers/jre.js', () => ({ get_memory_status: readMemory, optimize_memory: vi.fn() }))
vi.mock('@modrinth/ui', () => ({
	Button: {},
	defineMessages: (messages: unknown) => messages,
	injectNotificationManager: () => ({}),
	useVIntl: () => ({
		formatMessage: (message: { defaultMessage: string }) => message.defaultMessage,
	}),
}))

it('coalesces slow memory queries and suspends polling when the window is hidden', async () => {
	vi.useFakeTimers()
	let hidden = false
	const visibility = vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
	let finish!: () => void
	readMemory.mockImplementationOnce(() => new Promise<void>((resolve) => { finish = resolve }))
	const wrapper = mount(MemoryAllocationDisplay, {
		props: { memory: { maximum: 2048, automatic: true } },
	})
	try {
		await vi.advanceTimersByTimeAsync(3000)
		expect(readMemory).toHaveBeenCalledTimes(1)
		await wrapper.setProps({ memory: { maximum: 4096, automatic: false } })
		await wrapper.setProps({ memory: { maximum: 6144, automatic: false } })
		expect(readMemory).toHaveBeenCalledTimes(1)
		finish()
		await vi.advanceTimersByTimeAsync(1)
		expect(readMemory).toHaveBeenCalledTimes(2)
		expect(readMemory).toHaveBeenLastCalledWith(null, 6144, false)
		hidden = true
		document.dispatchEvent(new Event('visibilitychange'))
		await vi.advanceTimersByTimeAsync(5000)
		expect(readMemory).toHaveBeenCalledTimes(2)
		hidden = false
		document.dispatchEvent(new Event('visibilitychange'))
		expect(readMemory).toHaveBeenCalledTimes(3)
	} finally {
		wrapper.unmount()
		visibility.mockRestore()
		vi.useRealTimers()
	}
})
