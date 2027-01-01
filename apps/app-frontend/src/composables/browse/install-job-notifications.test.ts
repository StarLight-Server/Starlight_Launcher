// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { IntlMessageFormat } from 'intl-messageformat'
import { expect, it, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import type { Router } from 'vue-router'

import type { InstallJobSnapshot } from '@/helpers/install'
import { get_many } from '@/helpers/instance'
import zhMessages from '@/locales/zh-CN/index.json'
import type { DownloadManager } from '@/providers/download-manager'

import { useInstallJobNotifications } from './install-job-notifications'

vi.mock('@modrinth/ui', () => ({
    defineMessage: (message: unknown) => message,
    defineMessages: (messages: unknown) => messages,
    useVIntl: () => ({
        formatMessage: (
            descriptor: { id?: string; defaultMessage: string },
            values?: Record<string, string | number>,
        ) => {
            const entry = descriptor.id
                ? zhMessages[descriptor.id as keyof typeof zhMessages]
                : undefined
            const template = entry && 'message' in entry ? entry.message : descriptor.defaultMessage
            return new IntlMessageFormat(template, 'zh-CN').format(values)
        },
    }),
}))
vi.mock('@/helpers/install', () => ({
    installJobInstanceId: (job: InstallJobSnapshot) => job.instance_id ?? null,
    install_job_dismiss: vi.fn(),
    install_job_repair_cache_and_retry: vi.fn(),
    install_job_retry: vi.fn(),
    install_job_support_details: vi.fn(),
}))
vi.mock('@/helpers/instance', () => ({ get_many: vi.fn().mockResolvedValue([]) }))

it('keeps notification titles consistent and terminal notifications free of ongoing phase copy', async () => {
    const initial = {
        job_id: 'batch',
        kind: 'install_content',
        status: 'running',
        phase: 'finalizing',
        display: { title: 'Install resources' },
        resource_names: ['Sodium', 'Iris'],
        details: { type: 'empty' },
        created: '2026-11-01T00:00:00Z',
        progress: null,
        summary: { files_completed: 0, bytes_downloaded: 0 },
        items: [],
    } as unknown as InstallJobSnapshot
    const jobs = ref([initial])
    const handleError = vi.fn()
    const notifications = useInstallJobNotifications({
        manager: {
            notificationJobs: jobs,
            refresh: vi.fn().mockResolvedValue(undefined),
        } as unknown as DownloadManager,
        router: { push: vi.fn() } as unknown as Router,
        handleError,
        onChange: vi.fn(),
        onFinishedJobExpired: vi.fn(),
    })
    try {
        expect(notifications.progressItems.value[0].title).toBe('安装内容：Sodium 等 2 项')
        for (const status of ['succeeded', 'failed', 'interrupted', 'canceled'] as const) {
            jobs.value = [{ ...initial, status }]
            await nextTick()
            const item = notifications.progressItems.value[0]
            expect(item.title).toBe('安装内容：Sodium 等 2 项')
            expect(item.text).not.toContain('正在完成安装')
            expect(item.showProgress).toBe(false)
            if (status === 'succeeded') expect(item.text).toBe('已完成')
        }
        jobs.value = [{ ...initial, display: { title: 'Custom task' } }]
        await nextTick()
        expect(notifications.progressItems.value[0].title).toBe('Custom task')
        jobs.value = [
            {
                ...initial,
                kind: 'change_content',
                resource_names: undefined,
                display: { title: 'Change resources' },
                items: [{ name: 'my-renamed-Iris-1.7.2.jar' }] as InstallJobSnapshot['items'],
            },
        ]
        await nextTick()
        expect(notifications.progressItems.value[0].title).toBe(
            '变更内容：my-renamed-Iris-1.7.2.jar',
        )
        jobs.value = [
            {
                ...initial,
                status: 'failed',
                error: { code: 'cache_repair_required', message: 'Cache repair required' },
            },
        ]
        await nextTick()
        expect(notifications.progressItems.value[0].title).toBe(
            zhMessages['app.action-bar.install.cache-repair.title'].message,
        )
        expect(handleError).not.toHaveBeenCalled()
    } finally {
        notifications.dispose()
    }
})

function installJob(job_id: string, status: InstallJobSnapshot['status']) {
    return {
        job_id,
        kind: 'change_content',
        status,
        phase: 'finalizing',
        display: { title: job_id },
        details: { type: 'empty' },
        created: '2026-11-09T00:00:00Z',
        progress: null,
        summary: { files_completed: 0, bytes_downloaded: 0 },
        items: [],
    } as unknown as InstallJobSnapshot
}

function trackJobs(initial: InstallJobSnapshot[]) {
    const jobs = ref(initial)
    const initializationState = ref<'loading' | 'ready' | 'error'>('ready')
    const onFinishedJobExpired = vi.fn()
    const onChange = vi.fn()
    const resume = vi.fn().mockResolvedValue(undefined)
    const retry = vi.fn().mockResolvedValue(undefined)
    const push = vi.fn()
    const notifications = useInstallJobNotifications({
        manager: {
            notificationJobs: jobs,
            initializationState,
            resume,
            retry,
            refresh: vi.fn().mockResolvedValue(undefined),
        } as unknown as DownloadManager,
        router: { push } as unknown as Router,
        handleError: vi.fn(),
        onChange,
        onFinishedJobExpired,
    })
    const shownIds = () => notifications.progressItems.value.map((item) => item.id)
    return {
        jobs,
        initializationState,
        onChange,
        onFinishedJobExpired,
        notifications,
        shownIds,
        resume,
        retry,
        push,
    }
}

it('leaves failures from a delayed initial history load in the download center', async () => {
    const { jobs, initializationState, onChange, notifications, shownIds } = trackJobs([])
    try {
        initializationState.value = 'loading'
        const old = installJob('history', 'failed')
        jobs.value = [old, installJob('active', 'running')]
        await nextTick()
        expect(shownIds()).toEqual(['active'])
        expect(onChange).not.toHaveBeenCalledWith('attention')
        initializationState.value = 'ready'
        jobs.value = [old, installJob('active', 'failed')]
        await nextTick()
        expect(shownIds()).toEqual(['active'])
        expect(onChange).toHaveBeenCalledWith('attention')
    } finally {
        notifications.dispose()
    }
})

it('reports a failure while both initial and updated instance metadata are still loading', async () => {
    let finish!: (instances: []) => void
    const pending = new Promise<[]>((resolve) => {
        finish = resolve
    })
    vi.mocked(get_many).mockReturnValueOnce(pending).mockReturnValueOnce(pending)
    const initial = { ...installJob('mod', 'running'), instance_id: 'demo' }
    const { jobs, onChange, notifications } = trackJobs([initial])
    try {
        await nextTick()
        expect(get_many).toHaveBeenCalledWith(['demo'])
        jobs.value = [{ ...initial, status: 'failed' }]
        await nextTick()
        expect(onChange).toHaveBeenCalledWith('attention')
        expect(notifications.attentionJob.value?.job_id).toBe('mod')
        expect(notifications.progressItems.value[0].showProgress).toBe(false)
    } finally {
        notifications.dispose()
        finish([])
    }
    await nextTick()
    expect(onChange).toHaveBeenCalledTimes(1)
})

it.each(['failed', 'interrupted'] as const)(
    'reopens a collapsed notification once when a background download becomes %s',
    async (status) => {
        const old = installJob('old', 'failed')
        const { jobs, onChange, notifications, retry } = trackJobs([
            old,
            installJob('download', 'running'),
        ])
        try {
            const attention = () => onChange.mock.calls.filter(([reason]) => reason === 'attention')
            expect(attention()).toHaveLength(0)
            const failure = installJob('download', status)
            jobs.value = [old, failure]
            await nextTick()
            expect(attention()).toHaveLength(1)
            const item = notifications.progressItems.value[0]
            expect(item.id).toBe('download')
            expect(item.showProgress).toBe(false)
            jobs.value = [old, { ...failure }]
            await nextTick()
            expect(attention()).toHaveLength(1)
            await item.buttons?.[0].action()
            expect(retry).toHaveBeenCalledWith('download')
            jobs.value = [old, installJob('download', 'running')]
            await nextTick()
            jobs.value = [old, failure]
            await nextTick()
            expect(attention()).toHaveLength(2)
        } finally {
            notifications.dispose()
        }
    },
)

it('offers to resume a paused pack without creating another install or retrying manual files', async () => {
    vi.stubGlobal('window', { setTimeout, clearTimeout })
    const initial = { ...installJob('pack', 'running'), phase: 'downloading_content' as const }
    const { jobs, notifications, onChange, resume, retry, push } = trackJobs([initial])
    try {
        const paused = {
            ...initial,
            status: 'waiting_for_user' as const,
            pause_reason: {
                type: 'missing_required_content' as const,
                failed_files: 1,
                paths: ['a.jar'],
            },
            items: [{ id: 'a.jar', status: 'failed' }] as InstallJobSnapshot['items'],
        }
        jobs.value = [paused]
        await nextTick()
        expect(onChange).toHaveBeenCalledWith('attention')
        const item = notifications.progressItems.value[0]
        expect(item.text).toContain('下载失败')
        expect(item.showProgress).toBe(false)
        const retryMissing = zhMessages['app.downloads.missing-content.retry-all'].message
        await item.buttons?.find((button) => button.label === retryMissing)?.action()
        expect(resume).toHaveBeenCalledWith('pack')
        expect(retry).not.toHaveBeenCalled()

        jobs.value = [
            {
                ...paused,
                provider: 'curse_forge',
                items: [
                    { id: 'a.jar', status: 'skipped', manual_url: 'https://example.com' },
                ] as InstallJobSnapshot['items'],
            },
        ]
        await nextTick()
        const manual = notifications.progressItems.value[0]
        expect(manual.text).toContain('需要操作')
        const complete = zhMessages['app.downloads.complete-missing-files'].message
        await manual.buttons?.find((button) => button.label === complete)?.action()
        expect(push).toHaveBeenCalledWith({ path: '/downloads', query: { job: 'pack' } })
        expect(resume).toHaveBeenCalledTimes(1)
    } finally {
        notifications.dispose()
        vi.unstubAllGlobals()
    }
})

it('describes a rolled-back import failure by the phase that failed', async () => {
    const { jobs, notifications, shownIds } = trackJobs([
        installJob('previous-failure', 'failed'),
        installJob('old-instance', 'running'),
    ])
    expect(shownIds()).toEqual(['old-instance'])
    jobs.value = [
        {
            ...installJob('old-instance', 'failed'),
            kind: 'import_instance',
            error: {
                code: 'instance_error',
                phase: 'preparing_instance',
                message:
                    'Invalid input: Wait for the active instance task before unlinking the pack',
            },
        },
    ]
    await nextTick()
    try {
        expect(notifications.progressItems.value[0].text).toBe('无法准备实例')
    } finally {
        notifications.dispose()
    }
})

it('removes finished jobs from the popup shortly after they end, but keeps failures', async () => {
    vi.useFakeTimers()
    const { jobs, onFinishedJobExpired, notifications, shownIds } = trackJobs([
        installJob('done', 'running'),
        installJob('broken', 'running'),
    ])
    try {
        jobs.value = [installJob('done', 'succeeded'), installJob('broken', 'failed')]
        await nextTick()
        expect(shownIds().sort()).toEqual(['broken', 'done'])

        await vi.advanceTimersByTimeAsync(10_000)

        expect(shownIds()).toEqual(['broken'])
        expect(onFinishedJobExpired).toHaveBeenCalledOnce()
    } finally {
        notifications.dispose()
        vi.useRealTimers()
    }
})

it('keeps cleared jobs away when a later job starts', async () => {
    vi.useFakeTimers()
    const { jobs, notifications, shownIds } = trackJobs([
        installJob('done', 'running'),
        installJob('broken', 'failed'),
    ])
    try {
        jobs.value = [installJob('done', 'succeeded'), installJob('broken', 'failed')]
        await nextTick()

        notifications.clearFinishedJobs()
        expect(shownIds()).toEqual([])

        jobs.value = [
            installJob('done', 'succeeded'),
            installJob('broken', 'failed'),
            installJob('next', 'running'),
        ]
        await nextTick()
        expect(shownIds()).toEqual(['next'])

        jobs.value = [installJob('broken', 'running'), installJob('next', 'running')]
        await nextTick()
        expect(shownIds().sort()).toEqual(['broken', 'next'])
    } finally {
        notifications.dispose()
        vi.useRealTimers()
    }
})

it('shows loader installation as a percentage while preserving byte downloads and file counts', async () => {
    vi.stubGlobal('window', { setTimeout, clearTimeout })
    const initial = {
        job_id: 'loader',
        kind: 'create_instance',
        status: 'running',
        phase: 'running_loader_processors',
        details: { type: 'empty' },
        created: '2026-11-06T00:00:00Z',
        progress: { current: 7, total: 10 },
        summary: { files_completed: 0, bytes_downloaded: 0 },
        items: [],
    } as unknown as InstallJobSnapshot
    const jobs = ref([initial])
    const notifications = useInstallJobNotifications({
        manager: {
            notificationJobs: jobs,
            refresh: vi.fn().mockResolvedValue(undefined),
        } as unknown as DownloadManager,
        router: { push: vi.fn() } as unknown as Router,
        handleError: vi.fn(),
        onChange: vi.fn(),
        onFinishedJobExpired: vi.fn(),
    })
    try {
        const loader = notifications.progressItems.value[0]
        expect(loader.progressType).toBe('percentage')
        expect(loader.progress).toBe(0.7)
        expect(loader.progressCurrent).toBe(7)
        expect(loader.progressTotal).toBe(10)

        for (const [phase, expectedType] of [
            ['downloading_minecraft', 'bytes'],
            ['downloading_pack_file', 'bytes'],
            ['downloading_content', 'count'],
        ] as const) {
            jobs.value = [{ ...initial, phase }]
            await nextTick()
            expect(notifications.progressItems.value[0].progressType).toBe(expectedType)
        }

        jobs.value = [{ ...initial, progress: { current: 0, total: 0 } }]
        await nextTick()
        expect(notifications.progressItems.value[0].waiting).toBe(true)
        expect(notifications.progressItems.value[0].progressType).toBeUndefined()
    } finally {
        notifications.dispose()
        vi.unstubAllGlobals()
    }
})
