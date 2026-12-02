<script setup>
import { useDark } from '@vueuse/core'
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { storage } from '@/utils/storage'
import { loadIcons } from '@/utils/icons'

const router = useRouter()
const isDark = useDark()

// 图标组件
const Sunny = ref(null)
const Moon = ref(null)

// 加载图标
onMounted(async () => {
  const icons = await loadIcons(['Sunny', 'Moon'])
  Sunny.value = icons.Sunny
  Moon.value = icons.Moon
})

function goHome() {
    router.push('/');
    router.afterEach((to, from, failure) => {
        if (to.path == '/' && from.path == '/') {
            window.location.reload();
        }
    })
    storage.remove('cur_page');
    storage.remove('page_size');
}

</script>

<template>
    <el-menu mode="horizontal" :ellipsis="false" class="menu" style=" border-bottom-color: var(--menuBorderColor)">
        <el-menu-item index="1" class="menu-logo-item">
            <img v-if="isDark" class="menu-logo" src="@/assets/sun-logo.png" alt="JuneBlog logo" @click="goHome()" />
            <img v-else class="menu-logo" src="@/assets/dark-logo.png" alt="JuneBlog logo" @click="goHome()" />
        </el-menu-item>
        <el-menu-item index="2">
            <RouterLink to="/tag">Tags</RouterLink>
        </el-menu-item>
        <el-menu-item index="3">
            <RouterLink to="/tools">Tools</RouterLink>
        </el-menu-item>
        <el-menu-item index="4">
            <RouterLink to="/about">About</RouterLink>
        </el-menu-item>

        <div class="el-menu-item theme-switch-item">
            <el-switch v-model="isDark" :active-icon="Moon" :inactive-icon="Sunny" v-if="Moon && Sunny">
            </el-switch>
        </div>

    </el-menu>

</template>

<script lang="ts" setup>

</script>

<style>
.menu-logo {
    width: 40px;
    height: auto;
    display: block;
}

.el-menu--horizontal>.el-menu-item:nth-child(1) {
    margin-right: auto;
}

.el-menu--horizontal>.el-menu-item:nth-child(1) img {
    cursor: pointer;
}

.menu {
    background-color: rgba(25, 25, 25, 0);
    background-image: radial-gradient(transparent 1px, var(--bPageBgColor) 1px);
    background-size: 4px 4px;
    backdrop-filter: saturate(50%) blur(7px);
}

.menu .el-menu-item a {
    display: inline-flex;
    align-items: center;
    height: 100%;
}

a {
    text-decoration: none;
}

@media (max-width: 768px) {
    .menu.el-menu--horizontal {
        height: 54px;
    }

    .menu .el-menu-item {
        padding: 0 10px !important;
        font-size: 14px;
        height: 54px;
        line-height: 54px;
    }

    .menu .menu-logo-item {
        padding: 0 12px !important;
    }

    .menu-logo {
        width: 30px;
    }

    .menu .theme-switch-item {
        padding: 0 10px 0 6px !important;
    }
}

@media (max-width: 380px) {
    .menu .el-menu-item {
        padding: 0 7px !important;
        font-size: 13px;
    }

    .menu .menu-logo-item {
        padding: 0 8px !important;
    }
}
</style>