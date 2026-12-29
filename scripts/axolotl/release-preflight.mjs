// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [tag, option, ...extra] = process.argv.slice(2)
if (
    !/^v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(tag ?? '') ||
    (option !== undefined && option !== '--create-tag') ||
    extra.length
) {
    throw new Error('Usage: node scripts/axolotl/release-preflight.mjs <vX.Y.Z> [--create-tag]')
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const run = (command, ...args) => execFileSync(command, args, { stdio: 'inherit' })
const commit = git('rev-parse', 'HEAD')

function verifyCheckout() {
    if (
        git('rev-parse', 'HEAD') !== commit ||
        git('status', '--porcelain', '--untracked-files=no')
    ) {
        throw new Error(
            'Commit tracked changes and run preflight again on the intended release commit.',
        )
    }
}

verifyCheckout()
git('check-ref-format', `refs/tags/${tag}`)
for (const baseline of ['v1.0.2-beta17', 'v1.0.2-beta18', 'v1.0.3-beta1']) {
    run('git', 'merge-base', '--is-ancestor', `refs/tags/${baseline}`, commit)
}

process.env.GITHUB_REF_NAME = tag
process.env.SQLX_OFFLINE = 'true'
run(process.execPath, 'scripts/axolotl/check-migrations.mjs', '--release', '--current', commit)
run(process.execPath, 'scripts/axolotl/brand-guard.mjs')
run(process.execPath, 'scripts/axolotl/i18n-check.mjs')
run(process.execPath, '--test', 'scripts/axolotl/publish-skin-site.test.mjs')
run('cargo', 'fmt', '--all', '--check')

const output = process.env.RUNNER_TEMP || 'target'
mkdirSync(output, { recursive: true })
run(
    process.execPath,
    'scripts/axolotl/create-release-notes.mjs',
    tag,
    join(output, 'axolotl-release-notes.md'),
)
verifyCheckout()
console.log(`Release preflight passed for ${tag} at ${commit}.`)

if (option === '--create-tag') {
    run('git', 'tag', '-a', tag, commit, '-m', `Starlight Launcher ${tag.slice(1)}`)
}
