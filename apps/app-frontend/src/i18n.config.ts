import {
	createMessageCompiler,
	type CrowdinMessages,
	LOCALES,
	transformCrowdinMessages,
	uiLocaleModules,
} from '@modrinth/ui'
import uiEnglish from '@modrinth/ui/src/locales/en-US/index.json'
import uiChinese from '@modrinth/ui/src/locales/zh-CN/index.json'
import { createI18n } from 'vue-i18n'

import { createLocaleSwitcher } from './helpers/launcher-locale'
import appEnglish from './locales/en-US/index.json'
import appChinese from './locales/zh-CN/index.json'

const localeModules = import.meta.glob<{ default: CrowdinMessages }>('./locales/*/index.json')

function mergeMessages(app: CrowdinMessages, ui: CrowdinMessages) {
	return Object.assign(transformCrowdinMessages(app), transformCrowdinMessages(ui))
}

// Keep the fallback and Simplified Chinese immediately usable, including offline.
const bundled = {
	'en-US': mergeMessages(appEnglish, uiEnglish),
	'zh-CN': mergeMessages(appChinese, uiChinese),
}
// Keep availableLocales complete for OS language matching before the first lazy import.
const messages: Record<string, Record<string, string>> = Object.fromEntries(
	LOCALES.map(({ code }) => [code, {}]),
)
Object.assign(messages, bundled)

const i18n = createI18n({
	legacy: false,
	locale: 'en-US',
	fallbackLocale: 'en-US',
	messageCompiler: createMessageCompiler(),
	missingWarn: false,
	fallbackWarn: false,
	messages,
})

export const setLocale = createLocaleSwitcher(
	i18n.global.locale,
	Object.keys(bundled),
	async (code) => {
		const path = `./locales/${code}/index.json`
		const app = localeModules[path]
		const ui = uiLocaleModules[path]
		if (!LOCALES.some((locale) => locale.code === code) || (!app && !ui)) {
			throw new Error(`Unsupported launcher locale: ${code}`)
		}

		const [appMessages, uiMessages] = await Promise.all([app?.(), ui?.()])
		i18n.global.setLocaleMessage(
			code,
			mergeMessages(appMessages?.default ?? {}, uiMessages?.default ?? {}),
		)
	},
)

export function resolveInitialLocale(preferredLocales: readonly string[]): string {
	const availableLocales = new Set(i18n.global.availableLocales)

	for (const preferredLocale of preferredLocales) {
		const normalizedLocale = preferredLocale.replace('_', '-')
		if (availableLocales.has(normalizedLocale)) return normalizedLocale

		const language = normalizedLocale.split('-')[0].toLowerCase()
		if (language === 'zh') {
			const traditionalChinese = /-(tw|hk|mo)|-hant/i.test(normalizedLocale)
			return traditionalChinese ? 'zh-TW' : 'zh-CN'
		}

		const languageMatch = i18n.global.availableLocales.find((locale) =>
			locale.toLowerCase().startsWith(`${language}-`),
		)
		if (languageMatch) return languageMatch
	}

	return 'en-US'
}

export default i18n
