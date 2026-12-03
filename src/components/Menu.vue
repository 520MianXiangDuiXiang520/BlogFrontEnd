<script setup>
import { useDark } from '@vueuse/core'
import { useRouter, useRoute } from 'vue-router'
import { storage } from '@/utils/storage'

const router = useRouter()
const route = useRoute()
const isDark = useDark()

function toggleTheme() {
    isDark.value = !isDark.value
}

function goHome() {
    storage.remove('cur_page')
    storage.remove('page_size')
    if (route.path === '/') {
        window.location.reload()
    } else {
        router.push('/')
    }
}
</script>

<template>
    <nav class="menu" :class="{ 'is-dark': isDark }" aria-label="主导航">
        <button type="button" class="menu-logo-btn" aria-label="JuneBlog 首页" @click="goHome()">
            <!-- 3x3 康威生命游戏滑翔机内联 SVG（替代 6.5KB/14KB PNG，零额外请求） -->
            <svg
                class="menu-logo"
                viewBox="0 0 32 32"
                fill="currentColor"
                aria-hidden="true"
            >
                <rect x="2" y="2" width="8.5" height="8.5" rx="0.6" />
                <rect x="11.75" y="11.75" width="8.5" height="8.5" rx="0.6" />
                <rect x="21.5" y="11.75" width="8.5" height="8.5" rx="0.6" />
                <rect x="2" y="21.5" width="8.5" height="8.5" rx="0.6" />
                <rect x="11.75" y="21.5" width="8.5" height="8.5" rx="0.6" />
            </svg>
        </button>

        <div class="menu-right">
            <RouterLink to="/tag" class="menu-link">Tags</RouterLink>
            <RouterLink to="/tools" class="menu-link">Tools</RouterLink>
            <RouterLink to="/about" class="menu-link">About</RouterLink>

            <button
                type="button"
                role="switch"
                class="theme-switch"
                :class="{ 'is-dark': isDark }"
                :aria-checked="isDark"
                :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
                @click="toggleTheme"
            >
                <svg class="theme-icon theme-icon-sun" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
                <span class="theme-switch-track">
                    <span class="theme-switch-thumb"></span>
                </span>
                <svg class="theme-icon theme-icon-moon" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
            </button>
        </div>
    </nav>
</template>

<style scoped>
.menu {
    width: 100%;
    height: 60px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 20px;
    border-bottom: 1px solid var(--menuBorderColor);
    background-color: rgba(25, 25, 25, 0);
    background-image: radial-gradient(transparent 1px, var(--bPageBgColor) 1px);
    background-size: 4px 4px;
    backdrop-filter: saturate(50%) blur(7px);
}

.menu-logo-btn {
    border: none;
    background: transparent;
    padding: 6px;
    margin-left: -6px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: var(--titleColor);
    transition: opacity 0.2s ease, transform 0.2s ease;
}

.menu-logo-btn:hover {
    opacity: 0.85;
    transform: scale(1.04);
}

.menu.is-dark .menu-logo-btn {
    color: #ffffff;
}

.menu-logo {
    width: 34px;
    height: 34px;
    display: block;
}

.menu-right {
    display: flex;
    align-items: center;
    gap: 24px;
}

.menu-link {
    display: inline-flex;
    align-items: center;
    height: 60px;
    padding: 0 4px;
    font-size: 14.5px;
    color: var(--bTextColor);
    text-decoration: none;
    border-bottom: 2px solid transparent;
    transition: color 0.2s ease, border-color 0.2s ease;
}

.menu-link:hover,
.menu-link.router-link-active {
    color: var(--titleColor);
}

.menu-link.router-link-active {
    border-bottom-color: var(--titleColor);
}

.theme-switch {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px;
    border: none;
    background: transparent;
    color: var(--bTextColor);
    cursor: pointer;
}

.theme-icon {
    opacity: 0.55;
    transition: opacity 0.2s ease, color 0.2s ease;
    flex-shrink: 0;
}

.theme-switch:not(.is-dark) .theme-icon-sun {
    opacity: 1;
    color: var(--titleColor);
}

.theme-switch.is-dark .theme-icon-moon {
    opacity: 1;
    color: #84a2d4;
}

.theme-switch-track {
    position: relative;
    width: 36px;
    height: 20px;
    border-radius: 999px;
    background-color: var(--menuBorderColor);
    transition: background-color 0.25s ease;
    display: inline-flex;
    align-items: center;
}

.theme-switch.is-dark .theme-switch-track {
    background-color: #409eff;
}

.theme-switch-thumb {
    position: absolute;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background-color: #ffffff;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
    transition: transform 0.25s ease;
}

.theme-switch.is-dark .theme-switch-thumb {
    transform: translateX(16px);
}

@media (max-width: 768px) {
    .menu {
        height: 54px;
        padding: 0 12px;
    }

    .menu-logo {
        width: 28px;
        height: 28px;
    }

    .menu-right {
        gap: 14px;
    }

    .menu-link {
        height: 54px;
        font-size: 14px;
    }
}

@media (max-width: 380px) {
    .menu-right {
        gap: 10px;
    }

    .menu-link {
        font-size: 13px;
    }
}
</style>
