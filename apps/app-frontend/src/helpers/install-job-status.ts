// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import type { InstallJobSnapshot } from './install.ts'

export type InstallJobStatus =
    | 'queued'
    | 'running'
    | 'canceling'
    | 'waiting_for_user'
    | 'succeeded'
    | 'failed'
    | 'interrupted'
    | 'canceled'

export const ACTIVE_INSTALL_JOB_STATUSES: ReadonlySet<InstallJobStatus> = new Set([
    'queued',
    'running',
    'canceling',
    'waiting_for_user',
])

export function isActiveInstallJobStatus(status: InstallJobStatus): boolean {
    return ACTIVE_INSTALL_JOB_STATUSES.has(status)
}

/** A manual-only CurseForge import also pauses, but cannot be fixed by another HTTP request. */
export function canRetryMissingFiles(job: InstallJobSnapshot): boolean {
    return (
        job.status === 'waiting_for_user' &&
        job.pause_reason?.type === 'missing_required_content' &&
        job.items.some((item) => item.status === 'failed')
    )
}
