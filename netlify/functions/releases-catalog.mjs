const CATALOG_URL =
    'https://raw.githubusercontent.com/StarLight-Server/Starlight_Launcher/main/apps/website/releases/catalog.json'

export default async () => {
    try {
        const response = await fetch(CATALOG_URL, {
            headers: { 'User-Agent': 'Starlight-Website' },
            signal: AbortSignal.timeout(8000),
        })
        if (!response.ok) {
            return new Response(`Catalog source returned ${response.status}`, { status: 502 })
        }
        return new Response(await response.text(), {
            headers: {
                'Content-Type': 'application/json',
                // 浏览器不缓存（每次访问实时请求），Netlify CDN 边缘缓存 5 分钟
                // 以节省 Function 调用额度；错误响应不缓存。
                'Cache-Control': 'public, max-age=0, s-maxage=300',
            },
        })
    } catch (error) {
        return new Response(`Failed to fetch release catalog: ${error.message}`, { status: 502 })
    }
}
