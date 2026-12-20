import { ref } from 'vue'
import type { LocationQueryRaw, Router } from 'vue-router'

import { findQuickJoinInstance } from '../helpers/hosted-packs.ts'
import { reportHostedInstallFailure } from './hosted-install-errors.ts'
import { useHostedCreation } from './useHostedCreation.ts'

export function useStarLightQuickJoin(router: Pick<Router, 'push'>) {
	const { installing, createdInstance, acknowledge, beginQuickJoin } = useHostedCreation()
	const checking = ref(false)

	async function openInstance(id: string, query: LocationQueryRaw) {
		const failure = await router.push({
			path: `/instance/${encodeURIComponent(id)}/`,
			query,
		})
		if (!failure) acknowledge(id)
	}

	async function join(action: 'check' | 'download' | 'launch'): Promise<'confirm-install' | void> {
		if (checking.value) return
		checking.value = true
		try {
			const id = await findQuickJoinInstance()
			if (installing.value && (!id || id === createdInstance.value)) {
				await router.push('/downloads')
				return
			}
			const existingQuery = action === 'download' ? {} : { quickConfirm: '1' }
			if (id) {
				await openInstance(id, existingQuery)
				return
			}
			if (action === 'check') return 'confirm-install'

			const target = await beginQuickJoin()
			if (!target) {
				await router.push('/downloads')
			} else if (!target.download) {
				await openInstance(target.instanceId, existingQuery)
			} else {
				await router.push('/downloads')
				const installed = await target.download
				if (installed)
					await openInstance(installed, action === 'launch' ? { quickLaunch: '1' } : {})
			}
		} catch (error) {
			if (action === 'check') throw error
			reportHostedInstallFailure(error, { retry: () => join('download') })
		} finally {
			checking.value = false
		}
	}

	return { checking, join }
}
