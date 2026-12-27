// SPDX-License-Identifier: GPL-3.0-only

// Non-publishing comparison for the isolated ThinLTO branch.
import { spawn } from 'node:child_process'
import { appendFileSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { freemem, totalmem } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'

const {
    CARGO_PROFILE_RELEASE_LTO: mode,
    GITHUB_REF,
    GITHUB_STEP_SUMMARY,
    GITHUB_OUTPUT,
} = process.env
const windows = process.platform === 'win32'
const stage = process.argv[2]
const mib = (bytes) => Math.round(bytes / 1048576)

if (
    GITHUB_REF !== 'refs/heads/codex/test-thinlto-1.1.0-beta1' ||
    !['linux', 'win32'].includes(process.platform) ||
    !['true', 'thin'].includes(mode) ||
    !['build', 'bundle'].includes(stage)
) {
    throw new Error('This comparison only runs on the isolated test branch')
}

const config = (suffix) =>
    JSON.parse(readFileSync('apps/app/tauri' + suffix + '.conf.json', 'utf8'))
const release = config('-release')
if (
    !release.build.features.includes('updater') ||
    release.bundle.createUpdaterArtifacts !== false
) {
    throw new Error('Expected the updater feature and unsigned bundles')
}

const started = Date.now()
const seconds = () => Math.round((Date.now() - started) / 1000)
let peakRss = 0
let peakSingle = 0
let peakBacking = 0
let samples = 0
let nextReport = 0
let timer, monitor

function record(rss, single, backing) {
    peakRss = Math.max(peakRss, rss)
    peakSingle = Math.max(peakSingle, single)
    peakBacking = Math.max(peakBacking, backing)
    samples++
    if (seconds() >= nextReport) {
        console.log(
            '[memory]',
            seconds() + 's',
            'rustc total RSS',
            mib(rss),
            'MiB, peak',
            mib(peakRss),
            'MiB, host free',
            mib(freemem()),
            'MiB',
        )
        nextReport = seconds() + 45
    }
}

function sampleLinux() {
    let rss = 0,
        single = 0,
        swap = 0
    for (const pid of readdirSync('/proc')) {
        if (!/^\d+$/.test(pid)) continue
        try {
            const status = readFileSync('/proc/' + pid + '/status', 'utf8')
            if (!/^Name:\s+rustc\s*$/m.test(status)) continue
            const kb = (key) =>
                Number(status.match(new RegExp('^' + key + ':\\s+(\\d+)', 'm'))?.[1] ?? 0)
            rss += kb('VmRSS') * 1024
            single = Math.max(single, kb('VmHWM') * 1024)
            swap += kb('VmSwap') * 1024
        } catch (error) {
            if (!['ENOENT', 'ESRCH', 'EACCES'].includes(error.code)) throw error
        }
    }
    record(rss, single, swap)
}

if (stage === 'build') {
    console.log('Host', process.platform, process.arch, mib(totalmem()), 'MiB, LTO', mode)
    if (windows) {
        monitor = spawn(
            'pwsh',
            [
                '-NoLogo',
                '-NonInteractive',
                '-NoProfile',
                '-Command',
                `while ($true) {
                $rss = 0L
                $peak = 0L
                $privateBytes = 0L
                foreach ($item in @(Get-Process -Name rustc -ErrorAction SilentlyContinue)) {
                    $rss += $item.WorkingSet64
                    $peak = [Math]::Max($peak, $item.PeakWorkingSet64)
                    $privateBytes += $item.PrivateMemorySize64
                }
                [Console]::Out.WriteLine("$rss $peak $privateBytes")
                Start-Sleep -Seconds 2
            }`,
            ],
            { windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'] },
        )
        createInterface({ input: monitor.stdout }).on('line', (line) => {
            if (/^\d+ \d+ \d+$/.test(line)) record(...line.split(' ').map(Number))
        })
    } else {
        sampleLinux()
        timer = setInterval(sampleLinux, 2000)
    }
}

const args = ['scripts/axolotl/tauri.mjs', stage, '--config', 'tauri-release.conf.json']
if (windows) args.push('--config', 'tauri-modern.conf.json')
if (stage === 'build') args.push('--no-bundle')
let ok
try {
    const child = spawn(process.execPath, args, { stdio: 'inherit', windowsHide: true })
    const code = await new Promise((resolve, reject) => {
        child.on('error', reject)
        child.on('exit', resolve)
    })
    ok = code === 0
} finally {
    clearInterval(timer)
    if (monitor) monitor.kill()
}

const messages = [stage, mode === 'true' ? 'fat' : 'thin', ok ? 'OK' : 'FAILED', seconds() + 's']
if (stage === 'build') {
    messages.push(
        'rustc RSS sum peak ' + mib(peakRss) + ' MiB',
        'single ' + mib(peakSingle) + ' MiB',
    )
    messages.push((windows ? 'private ' : 'swap ') + mib(peakBacking) + ' MiB')
    console.log('rustc samples every 2 s:', samples)
    if (ok) {
        const exe = join('target/release', config('').mainBinaryName + (windows ? '.exe' : ''))
        messages.push('binary ' + statSync(exe).size + ' bytes')
    }
} else if (ok) {
    const dir = 'target/release/bundle'
    const files = readdirSync(dir, { recursive: true })
    const expected = windows ? ['-setup.exe'] : ['.deb', '.rpm', '.AppImage']
    for (const ext of expected) {
        const matches = files.filter((f) => f.endsWith(ext))
        if (matches.length !== 1) throw new Error('Expected one bundle ending in ' + ext)
        messages.push(ext + ' ' + statSync(join(dir, matches[0])).size + ' bytes')
    }
}

const report = messages.join(', ')
console.log('::notice title=LTO trial::' + report)
appendFileSync(GITHUB_STEP_SUMMARY, '- ' + report + '\n')
appendFileSync(GITHUB_OUTPUT, 'report=' + report + '\n')
if (!ok) process.exitCode = 1
if (stage === 'build' && ok && !peakRss) throw new Error('No compiler samples captured')
