<script setup lang="ts">
import {
    Button,
    commonMessages,
    defineMessages,
    injectNotificationManager,
    NewModal,
    useVIntl,
} from '@modrinth/ui'
import { ref } from 'vue'
import { useRouter } from 'vue-router'

import { useStarLightQuickJoin } from '@/composables/useStarLightQuickJoin'

const { formatMessage } = useVIntl()
const { handleError } = injectNotificationManager()
const { checking, join } = useStarLightQuickJoin(useRouter())
const modal = ref<InstanceType<typeof NewModal>>()
const messages = defineMessages({
    join: { id: 'app.skin-site.quick-join.button', defaultMessage: 'Join the StarLight server' },
    install: {
        id: 'app.skin-site.quick-join.install',
        defaultMessage:
            'The StarLight client will be downloaded and started automatically. Continue?',
    },
    continue: { id: 'app.skin-site.quick-join.continue', defaultMessage: 'Continue' },
    downloadOnly: {
        id: 'app.skin-site.quick-join.download-only',
        defaultMessage: 'Continue without starting the game',
    },
})

async function openJoin() {
    try {
        if ((await join('check')) === 'confirm-install') modal.value?.show()
    } catch (error) {
        handleError(error)
    }
}

async function proceed(launch: boolean) {
    modal.value?.hide()
    await join(launch ? 'launch' : 'download')
}
</script>

<template>
    <Button
        type="colored"
        color="brand"
        size="lg"
        class="w-full justify-center"
        :disabled="checking"
        @click="openJoin"
    >
        <svg viewBox="22 22 84 84" fill="none" aria-hidden="true">
            <path
                d="M64 27c3.5 25.3 11.7 33.5 37 37-25.3 3.5-33.5 11.7-37 37-3.5-25.3-11.7-33.5-37-37C52.3 60.5 60.5 52.3 64 27Z"
                stroke="currentColor"
                stroke-width="5"
                stroke-linejoin="round"
            />
        </svg>
        {{ formatMessage(messages.join) }}
    </Button>
    <NewModal ref="modal" :header="formatMessage(messages.join)">
        <p class="m-0 text-[var(--color-text-tertiary)]">
            {{ formatMessage(messages.install) }}
        </p>
        <template #actions>
            <div class="flex flex-wrap justify-end gap-2">
                <Button type="outlined" @click="modal?.hide()">
                    {{ formatMessage(commonMessages.cancelButton) }}
                </Button>
                <Button @click="proceed(false)">
                    {{ formatMessage(messages.downloadOnly) }}
                </Button>
                <Button type="colored" color="brand" @click="proceed(true)">
                    {{ formatMessage(messages.continue) }}
                </Button>
            </div>
        </template>
    </NewModal>
</template>
