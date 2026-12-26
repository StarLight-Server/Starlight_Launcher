import assert from 'node:assert/strict'
import test from 'node:test'

import latest from '../../netlify/functions/releases-latest.mjs'
import catalog from '../../netlify/functions/releases-catalog.mjs'

const repository = 'StarLight-Server/Starlight_Launcher'
const release = { tag_name: 'v1.0.6', assets: ['installer.exe', 'launcher_amd64.deb'] }
const debUrl = 'https://skin.starlight.cool/starlight/launcher/files/1.0.6/files/launcher_amd64.deb'
const request = (channel) =>
    new Request('https://example.test/api/releases/latest?channel=' + channel)

test('Starlight website pairs matching Debian assets with the updater and keeps installer names', async (t) => {
    t.mock.method(globalThis, 'fetch', async (url) => {
        if (url === 'https://skin.starlight.cool/starlight/launcher/latest?channel=release') {
            return Response.json({
                version: '1.0.6',
                apt: {
                    linux: { url: debUrl },
                    missing: { url: debUrl.replace('amd64', 'arm64') },
                },
            })
        }
        assert.equal(
            url,
            'https://raw.githubusercontent.com/' +
                repository +
                '/main/apps/website/releases/latest.json',
        )
        return Response.json(release)
    })
    const result = await latest(request('release'))
    assert.deepEqual(await result.json(), { ...release, hosted: { 'launcher_amd64.deb': debUrl } })
})

test('beta skips drafts and never reuses a different release’s update files', async (t) => {
    t.mock.method(globalThis, 'fetch', async (url) => {
        if (url === 'https://skin.starlight.cool/starlight/launcher/latest?channel=beta') {
            return Response.json({ version: '1.0.6', apt: { linux: { url: debUrl } } })
        }
        assert.equal(url, 'https://api.github.com/repos/' + repository + '/releases?per_page=50')
        return Response.json([
            { draft: true, prerelease: true },
            { draft: false, prerelease: false },
            {
                draft: false,
                prerelease: true,
                tag_name: 'v1.0.7-beta1',
                assets: [{ name: 'launcher_amd64.deb' }],
            },
        ])
    })
    const result = await latest(request('beta'))
    assert.deepEqual(await result.json(), {
        tag_name: 'v1.0.7-beta1',
        assets: ['launcher_amd64.deb'],
        hosted: {},
    })
})

test('release downloads survive an unavailable updater and the catalog belongs to Starlight', async (t) => {
    t.mock.method(globalThis, 'fetch', async (url) => {
        if (url.startsWith('https://skin.starlight.cool/')) throw new Error('offline')
        if (url.endsWith('/latest.json')) return Response.json(release)
        assert.equal(
            url,
            'https://raw.githubusercontent.com/' +
                repository +
                '/main/apps/website/releases/catalog.json',
        )
        return Response.json({ announcements: [] })
    })
    assert.deepEqual(await (await latest(request('release'))).json(), { ...release, hosted: {} })
    assert.deepEqual(await (await catalog()).json(), { announcements: [] })
    assert.equal((await latest(request('other'))).status, 400)
})
