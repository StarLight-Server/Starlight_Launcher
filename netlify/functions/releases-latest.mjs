// Starlight's update manifest contains updater archives and Debian packages.
// Resolve the complete installer names from this fork's own release catalog.
const repository = 'StarLight-Server/Starlight_Launcher'

async function load(url) {
    const response = await fetch(url, {
        headers: { 'User-Agent': 'Starlight-Website' },
        signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error('Release source returned ' + response.status)
    return response.json()
}

async function assets(channel) {
    if (channel === 'release') {
        return load(
            'https://raw.githubusercontent.com/' +
                repository +
                '/main/apps/website/releases/latest.json',
        )
    }
    const releases = await load(
        'https://api.github.com/repos/' + repository + '/releases?per_page=50',
    )
    const beta = releases.find((release) => !release.draft && release.prerelease)
    if (!beta) throw new Error('No published prerelease')
    return { tag_name: beta.tag_name, assets: beta.assets.map((asset) => asset.name) }
}

export default async (request) => {
    const channel = new URL(request.url).searchParams.get('channel') ?? 'release'
    if (!['release', 'beta'].includes(channel))
        return new Response('Unknown channel', { status: 400 })
    try {
        const [release, manifest] = await Promise.all([
            assets(channel),
            load('https://skin.starlight.cool/starlight/launcher/latest?channel=' + channel).catch(
                () => null,
            ),
        ])
        const { tag_name, assets: names } = release
        if (!/^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(tag_name) || !Array.isArray(names)) {
            throw new Error('Invalid release metadata')
        }
        const hosted = {}
        if (tag_name === 'v' + manifest?.version) {
            const prefix =
                'https://skin.starlight.cool/starlight/launcher/files/' + manifest.version + '/'
            for (const { url } of Object.values(manifest.apt ?? {})) {
                if (typeof url !== 'string' || !url.startsWith(prefix)) continue
                const name = decodeURIComponent(url.split('/').at(-1))
                if (name.endsWith('.deb') && names.includes(name)) hosted[name] = url
            }
        }
        return Response.json(
            { tag_name, assets: names, hosted },
            {
                headers: { 'Cache-Control': 'public, max-age=0, s-maxage=300' },
            },
        )
    } catch {
        return new Response('Release metadata unavailable', { status: 502 })
    }
}
