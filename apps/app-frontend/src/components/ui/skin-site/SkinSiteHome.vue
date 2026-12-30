<script setup lang="ts">
import { Button, defineMessages, useVIntl } from '@modrinth/ui'
import { computed, defineAsyncComponent, ref } from 'vue'

import { skinSiteUser } from '@/composables/skin-site-session'

import SkinSiteAnnouncements from './SkinSiteAnnouncements.vue'
import SkinSiteBugCreateModal from './SkinSiteBugCreateModal.vue'
import SkinSiteDonationCard from './SkinSiteDonationCard.vue'
import SkinSiteNavCards from './SkinSiteNavCards.vue'
import SkinSitePlayerPreview from './SkinSitePlayerPreview.vue'
import SkinSiteProfileModal from './SkinSiteProfileModal.vue'
import SkinSiteQuickJoin from './SkinSiteQuickJoin.vue'

const SkinSiteAdminView = defineAsyncComponent(() => import('./SkinSiteAdminView.vue'))
const SkinSiteBugDetailView = defineAsyncComponent(() => import('./SkinSiteBugDetailView.vue'))
const SkinSiteBugListView = defineAsyncComponent(() => import('./SkinSiteBugListView.vue'))
const SkinSiteBugNotificationsView = defineAsyncComponent(() => import('./SkinSiteBugNotificationsView.vue'))
const SkinSiteDownloadsView = defineAsyncComponent(() => import('./SkinSiteDownloadsView.vue'))
const SkinSiteMapView = defineAsyncComponent(() => import('./SkinSiteMapView.vue'))
const SkinSiteProfileView = defineAsyncComponent(() => import('./SkinSiteProfileView.vue'))
const SkinSiteReviewView = defineAsyncComponent(() => import('./SkinSiteReviewView.vue'))
const WikiView = defineAsyncComponent(() => import('./WikiView.vue'))

const { formatMessage } = useVIntl()
const messages = defineMessages({
    account: { id: 'app.skin-site.home.settings', defaultMessage: 'Account' },
    admin: { id: 'app.skin-site.home.admin', defaultMessage: 'Admin' },
})
const profileModal = ref<InstanceType<typeof SkinSiteProfileModal>>()
const isAdmin = computed(() =>
    skinSiteUser.value?.permissions.some(
        (permission) => permission === 'WEB_ADMIN' || permission === 'SERVER_ADMIN',
    ),
)

const view = ref<
    | 'home'
    | 'players'
    | 'downloads'
    | 'map'
    | 'review'
    | 'bugs'
    | 'bug-detail'
    | 'bug-notifications'
    | 'admin'
    | 'wiki'
>('home')
const selectedBugId = ref<number | null>(null)

function openBug(id: number) {
    selectedBugId.value = id
    view.value = 'bug-detail'
}

function backToBugList() {
    selectedBugId.value = null
    view.value = 'bugs'
}

const bugCreateModal = ref<InstanceType<typeof SkinSiteBugCreateModal>>()

function openBugNotifications() {
    view.value = 'bug-notifications'
}

function onBugCreated(id: number) {
    openBug(id)
}
</script>

<template>
    <div class="flex h-full min-h-0 w-full flex-col overflow-y-auto">
		<div
			class="skin-site-home mx-auto flex w-full max-w-6xl flex-col"
			:class="view === 'home' ? 'gap-3 p-4' : 'gap-6 p-6'"
		>
            <template v-if="view === 'players'">
                <div v-if="skinSiteUser" class="flex flex-wrap justify-end gap-2">
                    <Button @click="profileModal?.show()">
                        {{ formatMessage(messages.account) }}
                    </Button>
                    <Button v-if="isAdmin" @click="view = 'admin'">
                        {{ formatMessage(messages.admin) }}
                    </Button>
                </div>
                <SkinSiteProfileView @back="view = 'home'" />
            </template>
            <SkinSiteDownloadsView v-else-if="view === 'downloads'" @back="view = 'home'" />
            <SkinSiteMapView v-else-if="view === 'map'" @back="view = 'home'" />
            <SkinSiteReviewView v-else-if="view === 'review'" @back="view = 'home'" />
            <SkinSiteBugListView
                v-else-if="view === 'bugs'"
                @back="view = 'home'"
                @open="openBug"
                @create="bugCreateModal?.show()"
                @notifications="openBugNotifications"
            />
            <SkinSiteBugNotificationsView
                v-else-if="view === 'bug-notifications'"
                @back="view = 'bugs'"
                @open="openBug"
            />
            <SkinSiteAdminView v-else-if="view === 'admin'" @back="view = 'home'" />
            <WikiView v-else-if="view === 'wiki'" initial-title="The Land Of StarLight" />

            <SkinSiteBugDetailView
                v-else-if="view === 'bug-detail' && selectedBugId !== null"
                :issue-id="selectedBugId"
                @back="backToBugList"
            />

			<div v-else class="home-overview grow shrink-0">
				<SkinSitePlayerPreview />
				<div class="flex min-w-0 flex-col gap-3">
					<SkinSiteAnnouncements />
					<SkinSiteDonationCard />
					<SkinSiteQuickJoin />
				</div>
			</div>
			<div
				class="home-toolbar flex flex-wrap items-center gap-3"
				:class="{ 'pt-3': view !== 'home' }"
			>
				<div class="min-w-0 flex-[1_1_19rem]">
					<SkinSiteNavCards
						:active="view === 'bug-detail' || view === 'bug-notifications' ? 'bugs' : view"
						@navigate="(target) => (view = target === view ? 'home' : target)"
					/>
				</div>
				<slot />
			</div>
        </div>
		<SkinSiteBugCreateModal v-if="view === 'bugs'" ref="bugCreateModal" @created="onBugCreated" />
		<SkinSiteProfileModal v-if="view === 'players'" ref="profileModal" />
    </div>
</template>

<style scoped>
.skin-site-home {
    box-sizing: border-box;
    min-height: 100%;
    container-type: inline-size;
}
.home-overview {
    display: grid;
	grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
	gap: 1.25rem;
	align-items: center;
}
.home-toolbar {
    position: sticky;
    bottom: 0;
    z-index: 10;
    margin-top: auto;
    background: var(--color-bg);
}
@container (max-width: 36rem) {
    .home-overview {
        grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
    }
    /* Leave room for the fixed scroll-to-top button alongside the layout switch. */
    .home-toolbar :slotted(.home-floating-controls) {
        margin-inline-end: 4rem;
    }
}
</style>
