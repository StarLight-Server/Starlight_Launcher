<script setup lang="ts">
import { useVIntl } from '@modrinth/ui'
import { computed } from 'vue'

import { get } from '@/helpers/settings.ts'

import { navigationMessages as messages, orderedNavigationItems } from './navigation'
import SkinSiteSelectionRail from './SkinSiteSelectionRail.vue'

defineProps<{ active: string }>()

const { formatMessage } = useVIntl()

const emit = defineEmits<{
    (e: 'navigate', view: 'downloads' | 'review' | 'bugs' | 'map' | 'wiki' | 'players'): void
}>()

const settings = await get()
const items = computed(() =>
    orderedNavigationItems(settings.skin_site_nav_order).map(
        ({ id, icon, label, description }) => ({
            id,
            icon,
            label: formatMessage(label),
            description: formatMessage(description),
        }),
    ),
)

function navigate(id: string) {
    const destination = items.value.find((item) => item.id === id)
    if (destination) emit('navigate', destination.id)
}
</script>

<template>
    <SkinSiteSelectionRail
        :items="items"
        :selected="active"
        :label="formatMessage(messages.title)"
        @select="navigate"
    />
</template>
