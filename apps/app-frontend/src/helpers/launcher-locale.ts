// Vite caches imported modules, but merging and installing their messages also needs to run once.
export function createLocaleSwitcher(
	active: { value: string },
	bundled: string[],
	install: (locale: string) => Promise<void>,
) {
	const loads = new Map(bundled.map((code) => [code, Promise.resolve()]))
	let latest = 0

	return async (locale: string, save?: () => Promise<void>) => {
		const request = ++latest
		let loading = loads.get(locale)
		if (!loading) {
			loading = install(locale).catch((error) => {
				loads.delete(locale)
				throw error
			})
			loads.set(locale, loading)
		}

		await loading
		if (request !== latest) return
		if (save) await save()
		if (request === latest) active.value = locale
	}
}
