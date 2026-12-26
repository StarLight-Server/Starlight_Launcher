// SPDX-FileCopyrightText: Rinth, Inc. and Modrinth contributors
// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { createConsoleState } from '@modrinth/ui'

import {
    clear_log_buffer,
    get_live_log_buffer,
    get_logs,
    get_output_by_filename,
    get_minecraft_latest_log_cursor,
} from '@/helpers/logs'

import { mergeLiveLogHistory } from './console-history'

type ConsoleState = ReturnType<typeof createConsoleState>

interface LogEntry {
    filename: string
    name?: string
    log_type: string
    output?: string | null
    age?: number
    live?: boolean
}

interface InstanceConsoleEntry {
    liveConsole: ConsoleState
    historicalConsole: ConsoleState
    listRevision: number
    selectionRevision: number
    logList: LogEntry[] | null
    liveHistoryRead: Promise<[string, string]> | null
}

const instances = new Map<string, InstanceConsoleEntry>()

function getOrCreate(instanceId: string): InstanceConsoleEntry {
    let entry = instances.get(instanceId)
    if (entry) return entry

    entry = {
        liveConsole: createConsoleState(),
        historicalConsole: createConsoleState(),
        listRevision: 0,
        selectionRevision: 0,
        logList: null,
        liveHistoryRead: null,
    }
    instances.set(instanceId, entry)
    return entry
}

async function hydrate(instanceId: string, isDisposed: () => boolean): Promise<void> {
    const entry = getOrCreate(instanceId)
    if (isDisposed() || entry.liveConsole.output.value.length > 0) return

    const read = (entry.liveHistoryRead ??= Promise.all([
        get_minecraft_latest_log_cursor(instanceId, 0)
            .then((result) => result.output)
            .catch(() => ''),
        get_live_log_buffer(instanceId),
    ]))

    try {
        const [latestLog, buffer] = await read
        if (
            isDisposed() ||
            instances.get(instanceId) !== entry ||
            entry.liveConsole.output.value.length > 0
        ) {
            return
        }
        const history = mergeLiveLogHistory(latestLog, buffer)
        if (history) {
            await entry.liveConsole.addLegacyLog(history)
        }
    } finally {
        if (entry.liveHistoryRead === read) {
            entry.liveHistoryRead = null
        }
    }
}

async function getHistoricalLogs(instanceId: string): Promise<LogEntry[] | null> {
    const entry = getOrCreate(instanceId)
    if (entry.logList) return entry.logList

    const revision = ++entry.listRevision
    try {
        const logs: LogEntry[] = await get_logs(instanceId, true)
        if (revision !== entry.listRevision) return null
        entry.logList = logs
        return logs
    } catch (error) {
        if (revision !== entry.listRevision) return null
        throw error
    }
}

async function selectHistoricalLog(
    instanceId: string,
    entry: InstanceConsoleEntry,
    log?: LogEntry,
) {
    const revision = ++entry.selectionRevision
    entry.historicalConsole.clear()
    if (!log || log.live) return

    try {
        const output =
            log.output ?? (await get_output_by_filename(instanceId, log.log_type, log.filename))
        if (revision !== entry.selectionRevision || !output) return
        await entry.historicalConsole.addLegacyLog(output)
    } catch (error) {
        if (revision === entry.selectionRevision) throw error
    }
}

function invalidate(instanceId: string): void {
    const entry = instances.get(instanceId)
    if (!entry) return
    entry.listRevision++
    entry.selectionRevision++
    entry.historicalConsole.clear()
    entry.logList = null
}

async function clearLive(instanceId: string): Promise<void> {
    const entry = getOrCreate(instanceId)
    entry.liveConsole.clear()
    await clear_log_buffer(instanceId).catch(() => {})
}

async function destroy(instanceId: string): Promise<void> {
    invalidate(instanceId)
    instances.delete(instanceId)
    await clear_log_buffer(instanceId).catch(() => {})
}

export function useInstanceConsole(instanceId: string) {
    const entry = getOrCreate(instanceId)
    return {
        liveConsole: entry.liveConsole,
        historicalConsole: entry.historicalConsole,
        hydrate: (isDisposed: () => boolean) => hydrate(instanceId, isDisposed),
        getHistoricalLogs: () => getHistoricalLogs(instanceId),
        selectHistoricalLog: (log?: LogEntry) => selectHistoricalLog(instanceId, entry, log),
        invalidate: () => invalidate(instanceId),
        clearLive: () => clearLive(instanceId),
        destroy: () => destroy(instanceId),
    }
}
