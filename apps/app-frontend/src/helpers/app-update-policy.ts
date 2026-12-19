import { Resource } from '@tauri-apps/api/core'

export function shouldDelayAppUpdate(
	update: { publishedAt?: string; forceUpdate?: boolean; rollback?: boolean },
	channel: string,
	immediateUpdateFetch: boolean,
	now = Date.now(),
): boolean {
	if (channel !== 'release' || immediateUpdateFetch || update.forceUpdate || update.rollback)
		return false
	const publishedAt = Date.parse(update.publishedAt ?? '')
	return !Number.isFinite(publishedAt) || now < publishedAt + 24 * 60 * 60 * 1000
}

// Every successful check creates a separate Tauri resource, even for the same version.
export async function releaseUnusedUpdate(
	update: { rid: number } | null,
	active: { rid: number } | null = null,
): Promise<void> {
	if (!update || update.rid === active?.rid) return

	try {
		await new Resource(update.rid).close()
	} catch (error) {
		// Losing the webview during cleanup must not turn a successful check into a failure.
		console.warn('Failed to release the launcher update resource', error)
	}
}

// Schedule only after the previous probe settles. A transient settings or
// network error must not permanently stop automatic update checks.
export function startAppUpdatePolling(check: () => Promise<boolean>) {
	let stopped = false
	let timer: ReturnType<typeof setTimeout> | undefined

	async function poll() {
		try {
			if (!(await check())) return
		} catch (error) {
			console.warn('Failed to check for launcher updates', error)
		}
		if (!stopped) timer = setTimeout(poll, 5 * 60 * 1000)
	}

	void poll()
	return () => {
		stopped = true
		clearTimeout(timer)
	}
}
