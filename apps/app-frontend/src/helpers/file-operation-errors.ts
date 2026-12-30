// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { defineMessage, type useVIntl } from '@modrinth/ui'

import { errorMessage } from './error-text'

const fileInUseMessage = defineMessage({
    id: 'app.files.error.in-use',
    defaultMessage:
        'This file is in use. Close the game or any other program using it, then try again.',
})

const readOnlyRecovery = defineMessage({
	id: 'app.files.error.read-only-recovery',
	defaultMessage:
		'The game library is in read-only recovery mode. You can browse or launch existing instances. Check that the data folder is accessible, then restart the launcher to make changes.',
})

export function fileOperationError(
    error: unknown,
    os: string,
    formatMessage: ReturnType<typeof useVIntl>['formatMessage'],
): string | null {
    const message = typeof error === 'string' ? error : errorMessage(error)
    if (message === null) return null
	if (message.includes('Instance database is unavailable; recovery copies allow browsing and launching only')) {
		return formatMessage(readOnlyRecovery)
	}

    const hasLockDetails = /\bFile locked by:\s*\n\s*PID \d+ - /i.test(message)
    const hasWindowsLockCode =
        os === 'windows' &&
        /\bI\/O(?: \(std\))? error:|, path:/i.test(message) &&
        /\(os error (32|33)\)/.test(message)

    return hasLockDetails || hasWindowsLockCode ? formatMessage(fileInUseMessage) : null
}
