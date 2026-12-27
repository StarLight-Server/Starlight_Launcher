// SPDX-License-Identifier: GPL-3.0-only

// tauri-action invokes its CLI with "build". Package the binary compiled in
// the preceding step so retries only repeat bundling and signing.
import fs from 'node:fs'
import path from 'node:path'

import { runWithBuildJobs } from './build-jobs.mjs'
import { app, requireFile, requireProfile, root } from './desktop-build-utils.mjs'

const [command, ...args] = process.argv.slice(2)
if (command !== 'build' || !['linux', 'win32'].includes(process.platform)) {
    throw new Error('Expected a native Linux or Windows tauri-action build')
}
requireProfile('release')
const { mainBinaryName } = JSON.parse(fs.readFileSync(path.join(app, 'tauri.conf.json'), 'utf8'))
const binary = mainBinaryName + (process.platform === 'win32' ? '.exe' : '')
requireFile(path.join(root, 'target', 'release', binary))

runWithBuildJobs('pnpm', ['exec', 'tauri', 'bundle', ...args], { cwd: app })
