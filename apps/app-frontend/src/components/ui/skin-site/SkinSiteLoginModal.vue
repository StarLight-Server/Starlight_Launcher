<script setup lang="ts">
import {
	commonMessages,
	defineMessages,
	injectNotificationManager,
	NewModal,
	StyledInput,
	useVIntl,
} from '@modrinth/ui'
import { computed, ref, useId } from 'vue'

import { signInSkinSite } from '@/composables/skin-site-session'

import SkinSiteCaptchaModal from './SkinSiteCaptchaModal.vue'
import SkinSitePasswordResetModal from './SkinSitePasswordResetModal.vue'
import SkinSiteRegisterModal from './SkinSiteRegisterModal.vue'

const { formatMessage } = useVIntl()
const { handleError, addNotification } = injectNotificationManager()

const messages = defineMessages({
	title: { id: 'app.skin-site.login.title', defaultMessage: 'Sign in to StarLight' },
	username: { id: 'app.skin-site.login.username', defaultMessage: 'Username or email' },
	password: { id: 'app.skin-site.login.password', defaultMessage: 'Password' },
	signIn: { id: 'app.skin-site.login.sign-in', defaultMessage: 'Sign in' },
	signingIn: { id: 'app.skin-site.login.signing-in', defaultMessage: 'Signing in…' },
	register: { id: 'app.skin-site.login.register', defaultMessage: 'Create account' },
	forgotPassword: { id: 'app.skin-site.login.forgot', defaultMessage: 'Forgot password?' },
	usernameHint: {
		id: 'app.skin-site.login.username-hint',
		defaultMessage: '3–16 characters, or a registered email address.',
	},
	passwordHint: {
		id: 'app.skin-site.login.password-hint',
		defaultMessage: '6–50 characters with upper case, lower case and a digit.',
	},
	success: { id: 'app.skin-site.login.success', defaultMessage: 'Signed in to StarLight.' },
})

const PASSWORD_RE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z]).{6,50}$/

const formId = useId()
let composing = false
const modal = ref<InstanceType<typeof NewModal>>()
const captchaModal = ref<InstanceType<typeof SkinSiteCaptchaModal>>()
const registerModal = ref<InstanceType<typeof SkinSiteRegisterModal>>()
const passwordResetModal = ref<InstanceType<typeof SkinSitePasswordResetModal>>()

function openRegister() {
	modal.value?.hide()
	registerModal.value?.show()
}

function openPasswordReset() {
	modal.value?.hide()
	passwordResetModal.value?.show()
}
const username = ref('')
const password = ref('')
const working = ref(false)

const emit = defineEmits<{ (e: 'signed-in' | 'cancel'): void }>()

const usernameValid = computed(() => {
	const value = username.value.trim()
	if (!value) return false
	if (value.includes('@')) return value.length < 64
	return value.length >= 3 && value.length <= 16
})

const passwordValid = computed(() => PASSWORD_RE.test(password.value))
const canSubmit = computed(() => usernameValid.value && passwordValid.value && !working.value)

function reset() {
	composing = false
	username.value = ''
	password.value = ''
	working.value = false
}

function show() {
	reset()
	modal.value?.show()
}

function beginSignIn() {
	if (composing || !canSubmit.value) return
	captchaModal.value?.show()
}

async function onCaptchaVerified(clientId: string) {
	working.value = true
	try {
		const result = await signInSkinSite({
			username: username.value.trim(),
			password: password.value,
			clientId,
		})
		if (!result.success) {
			if (result.errorType !== 'Superseded') handleError(new Error(result.errorMessage))
			return
		}
		addNotification({ type: 'success', title: formatMessage(messages.success) })
		modal.value?.hide()
		reset()
		emit('signed-in')
	} catch (error) {
		handleError(error)
	} finally {
		working.value = false
	}
}

function cancel() {
	modal.value?.hide()
	emit('cancel')
}

function onRegisterSignedIn() {
	emit('signed-in')
}

defineExpose({ show })
</script>

<template>
	<NewModal ref="modal" :header="formatMessage(messages.title)" @hide="reset">
		<form
			:id="formId"
			class="flex flex-col gap-4"
			@compositionstart="composing = true"
			@compositionend="composing = false"
			@submit.prevent="beginSignIn"
		>
			<label class="flex flex-col gap-1">
				<span class="font-semibold text-[var(--color-text-primary)]">{{ formatMessage(messages.username) }}</span>
				<StyledInput v-model="username" type="text" autocomplete="username" />
				<span class="text-xs text-[var(--color-text-tertiary)]">{{ formatMessage(messages.usernameHint) }}</span>
			</label>

			<label class="flex flex-col gap-1">
				<span class="font-semibold text-[var(--color-text-primary)]">{{ formatMessage(messages.password) }}</span>
				<StyledInput v-model="password" type="password" autocomplete="current-password" />
				<span class="text-xs text-[var(--color-text-tertiary)]">{{ formatMessage(messages.passwordHint) }}</span>
			</label>
			<div class="flex justify-between text-sm">
				<button type="button" class="text-brand hover:underline" @click="openRegister">
					{{ formatMessage(messages.register) }}
				</button>
				<button type="button" class="text-brand hover:underline" @click="openPasswordReset">
					{{ formatMessage(messages.forgotPassword) }}
				</button>
			</div>
		</form>

		<template #actions>
			<div class="flex justify-end gap-2">
				<button
					type="button"
					class="rounded-full px-4 py-2 text-[var(--color-text-tertiary)] hover:bg-surface-4"
					@click="cancel"
				>
					{{ formatMessage(commonMessages.cancelButton) }}
				</button>
				<button
					type="submit"
					:form="formId"
					class="rounded-full bg-brand px-4 py-2 font-semibold text-[var(--color-text-primary)] disabled:opacity-50"
					:disabled="!canSubmit"
				>
					{{ formatMessage(working ? messages.signingIn : messages.signIn) }}
				</button>
			</div>
		</template>
	</NewModal>

	<SkinSiteRegisterModal
		ref="registerModal"
		@signed-in="onRegisterSignedIn"
		@cancel="modal?.show()"
	/>
	<SkinSitePasswordResetModal
		ref="passwordResetModal"
		@done="modal?.show()"
		@cancel="modal?.show()"
	/>

	<SkinSiteCaptchaModal
		ref="captchaModal"
		@verified="onCaptchaVerified"
		@cancel="working = false"
	/>
</template>
