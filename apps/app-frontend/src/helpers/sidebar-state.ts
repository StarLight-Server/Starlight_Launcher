// SPDX-FileCopyrightText: 2026 Axolotl Team
// SPDX-License-Identifier: GPL-3.0-only

import { computed, type Ref, ref, watch } from 'vue'

const SIDEBAR_EXPANDED_STORAGE_KEY = 'axolotl-right-sidebar-expanded'

export function getSidebarExpanded(): boolean {
    const value = localStorage.getItem(SIDEBAR_EXPANDED_STORAGE_KEY)
    return value !== 'false'
}

export function setSidebarExpanded(expanded: boolean) {
    localStorage.setItem(SIDEBAR_EXPANDED_STORAGE_KEY, String(expanded))
}

// Opening the drawer in a narrow Home window must not overwrite the desktop preference.
export function useSidebarExpansion(drawerMode: Readonly<Ref<boolean>>) {
    const desktopExpanded = ref(getSidebarExpanded())
    const drawerOpen = ref(false)
    const expanded = computed(() => (drawerMode.value ? drawerOpen.value : desktopExpanded.value))

    function closeDrawer() {
        drawerOpen.value = false
    }
    watch(drawerMode, closeDrawer)

    function toggle() {
        if (drawerMode.value) {
            drawerOpen.value = !drawerOpen.value
            return
        }
        desktopExpanded.value = !desktopExpanded.value
        setSidebarExpanded(desktopExpanded.value)
    }

    return { expanded, drawerOpen, toggle, closeDrawer }
}
