// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { type Ref, shallowRef, watch } from 'vue'

import type { InstallJobSnapshot } from '@/helpers/install'

type DownloadTelemetry = Pick<
    InstallJobSnapshot['summary'],
    'speed_bytes_per_second' | 'eta_seconds'
>

type TelemetryJob = Pick<InstallJobSnapshot, 'job_id' | 'status'> & {
    summary: DownloadTelemetry
}

/** Samples display metrics without throttling download progress or scheduling. */
export function useDownloadTelemetry(jobs: Readonly<Ref<TelemetryJob[]>>) {
    function sample() {
        return new Map<string, DownloadTelemetry>(
            jobs.value
                .filter((job) => job.status === 'running')
                .map((job) => [
                    job.job_id,
                    {
                        speed_bytes_per_second: job.summary.speed_bytes_per_second,
                        eta_seconds: job.summary.eta_seconds,
                    },
                ]),
        )
    }

    const telemetry = shallowRef(new Map<string, DownloadTelemetry>())
    watch(
        () => jobs.value.some((job) => job.status === 'running'),
        (running, _, onCleanup) => {
            telemetry.value = sample()
            if (!running) return
            const timer = setInterval(() => {
                telemetry.value = sample()
            }, 1000)
            onCleanup(() => clearInterval(timer))
        },
        { immediate: true },
    )

    return (job?: TelemetryJob): DownloadTelemetry | undefined => {
        if (!job || job.status !== 'running') return undefined
        const sampled = telemetry.value.get(job.job_id)
        if (!sampled) return undefined
        return {
            speed_bytes_per_second:
                job.summary.speed_bytes_per_second == null ? null : sampled.speed_bytes_per_second,
            eta_seconds: job.summary.eta_seconds == null ? null : sampled.eta_seconds,
        }
    }
}
