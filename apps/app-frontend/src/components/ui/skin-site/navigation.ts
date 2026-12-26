import {
    BookIcon,
    BugIcon,
    DownloadIcon,
    MapIcon,
    ShieldCheckIcon,
    UserIcon,
} from '@modrinth/assets'
import { defineMessages } from '@modrinth/ui'

export const navigationMessages = defineMessages({
    title: { id: 'app.skin-site.home.nav.title', defaultMessage: 'Skin site' },
    download: { id: 'app.skin-site.home.nav.download', defaultMessage: 'Downloads' },
    downloadDesc: {
        id: 'app.skin-site.home.nav.download-desc',
        defaultMessage: 'Browse files shared by the server.',
    },
    review: { id: 'app.skin-site.home.nav.review', defaultMessage: 'Player review' },
    reviewDesc: {
        id: 'app.skin-site.home.nav.review-desc',
        defaultMessage: 'Submit and review player applications.',
    },
    wiki: { id: 'app.skin-site.home.nav.wiki', defaultMessage: 'Server wiki' },
    wikiDesc: {
        id: 'app.skin-site.home.nav.wiki-desc',
        defaultMessage: 'Guides and documentation for the server.',
    },
    bugs: { id: 'app.skin-site.home.nav.bugs', defaultMessage: 'Bug tracker' },
    bugsDesc: {
        id: 'app.skin-site.home.nav.bugs-desc',
        defaultMessage: 'Report issues and follow their progress.',
    },
    map: { id: 'app.skin-site.home.nav.map', defaultMessage: 'Server map' },
    mapDesc: {
        id: 'app.skin-site.home.nav.map-desc',
        defaultMessage: 'Explore the live world map.',
    },
    profile: { id: 'app.skin-site.home.nav.profile', defaultMessage: 'Profile' },
    profileDesc: {
        id: 'app.skin-site.home.nav.profile-desc',
        defaultMessage: 'Manage your account and textures.',
    },
})

export const navigationItems = [
    {
        id: 'downloads',
        icon: DownloadIcon,
        label: navigationMessages.download,
        description: navigationMessages.downloadDesc,
    },
    {
        id: 'review',
        icon: ShieldCheckIcon,
        label: navigationMessages.review,
        description: navigationMessages.reviewDesc,
    },
    {
        id: 'wiki',
        icon: BookIcon,
        label: navigationMessages.wiki,
        description: navigationMessages.wikiDesc,
    },
    {
        id: 'bugs',
        icon: BugIcon,
        label: navigationMessages.bugs,
        description: navigationMessages.bugsDesc,
    },
    {
        id: 'map',
        icon: MapIcon,
        label: navigationMessages.map,
        description: navigationMessages.mapDesc,
    },
    {
        id: 'players',
        icon: UserIcon,
        label: navigationMessages.profile,
        description: navigationMessages.profileDesc,
    },
] as const

export function orderedNavigationItems(order: string[]) {
    const ids = new Set([...order, ...navigationItems.map((item) => item.id)])
    return Array.from(ids).flatMap((id) => navigationItems.filter((item) => item.id === id))
}
