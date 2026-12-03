<script setup>
import GliderLoader from '@/components/GliderLoader.vue'
import { ref, computed, onMounted, nextTick, watch, onUnmounted, shallowRef } from 'vue';
import instance from "@/utils/request";
import { useDark, useMediaQuery } from '@vueuse/core';
import { useRoute } from 'vue-router'
import {
    configureMarkdownBase,
    configureHighlight,
    configureKatex,
    detectMarkdownFeatures
} from '@/utils/katex';
import { getArticleDetailCached } from '@/utils/cache';

const route = useRoute()

const dark = useDark();
const theme = computed(() => dark.value ? 'dark' : 'default');
const isMobile = useMediaQuery('(max-width: 768px)');

const id = 'preview-only';
const text = ref('');
const isLoaded = ref(false);
const isCatalogVisible = ref(false);
const catalogRef = ref(null);
const catalogItems = ref([]);
const currentHeading = ref('');
const showBackToTop = ref(false);
const hasMermaid = ref(false);
const hasKatex = ref(false);
const hasCodeBlock = ref(false);

const previewKey = computed(
    () => `${route.params.id}-${hasKatex.value ? 1 : 0}-${hasMermaid.value ? 1 : 0}-${hasCodeBlock.value ? 1 : 0}`
);

// 动态导入 md-editor-v3 预览组件（不含 KaTeX）
const MdPreview = shallowRef(null);
const isEditorLoaded = ref(false);
let editorCorePromise = null;
let activeLoadSeq = 0;

const ensurePreviewCore = () => {
    if (isEditorLoaded.value) {
        return Promise.resolve();
    }
    if (!editorCorePromise) {
        editorCorePromise = (async () => {
            try {
                const [, previewMod] = await Promise.all([
                    configureMarkdownBase(),
                    import('md-editor-v3/lib/es/MdPreview.mjs'),
                    import('md-editor-v3/lib/preview.css')
                ]);
                MdPreview.value = previewMod.default;
                isEditorLoaded.value = true;
            } catch (error) {
                editorCorePromise = null;
                console.error('Failed to load md-editor-v3 preview:', error);
            }
        })();
    }
    return editorCorePromise;
};

const refreshCatalog = () => {
    nextTick(() => {
        const headings = document.querySelectorAll('.md-editor-previewOnly h1, .md-editor-previewOnly h2, .md-editor-previewOnly h3, .md-editor-previewOnly h4, .md-editor-previewOnly h5, .md-editor-previewOnly h6');
        catalogItems.value = Array.from(headings).map((heading, index) => {
            const level = parseInt(heading.tagName.charAt(1), 10);
            const title = heading.textContent || '';
            const headingId = heading.id || `heading-${index}`;
            if (!heading.id) {
                heading.id = headingId;
            }
            return { level, text: title, id: headingId };
        });
        updateCurrentHeading();
    });
};

const toggleCatalog = () => {
    isCatalogVisible.value = !isCatalogVisible.value;
    if (isCatalogVisible.value) {
        scrollActiveCatalogItemIntoView();
    }
};

const closeCatalog = () => {
    isCatalogVisible.value = false;
};

const handleKeydown = (e) => {
    if (e.key === 'Escape' && isCatalogVisible.value) {
        closeCatalog();
    }
};

const scrollActiveCatalogItemIntoView = () => {
    nextTick(() => {
        const activeElement = document.querySelector('.catalog-item.active');
        if (activeElement && catalogRef.value) {
            const catalogList = catalogRef.value.querySelector('.catalog-list');
            if (!catalogList) return;
            const listHeight = catalogList.getBoundingClientRect().height;
            const targetScroll = activeElement.offsetTop - (listHeight / 2) + (activeElement.offsetHeight / 2);

            catalogList.scrollTo({
                top: Math.max(0, targetScroll),
                behavior: 'smooth'
            });
        }
    });
};

const scrollToHeading = (headingId) => {
    const element = document.getElementById(headingId);
    if (element) {
        const headerOffset = isMobile.value ? 66 : 78;
        const targetTop = element.getBoundingClientRect().top + window.scrollY - headerOffset;
        window.scrollTo({
            top: Math.max(0, targetTop),
            behavior: 'smooth'
        });
    }
    closeCatalog();
};

const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

const updateCurrentHeading = () => {
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    showBackToTop.value = scrollTop > 360;

    const headings = document.querySelectorAll('.md-editor-previewOnly h1, .md-editor-previewOnly h2, .md-editor-previewOnly h3, .md-editor-previewOnly h4, .md-editor-previewOnly h5, .md-editor-previewOnly h6');
    let current = '';
    headings.forEach((heading) => {
        const rect = heading.getBoundingClientRect();
        if (rect.top <= 110) {
            current = heading.id;
        }
    });

    if (current !== currentHeading.value) {
        currentHeading.value = current;
        if (isCatalogVisible.value) {
            scrollActiveCatalogItemIntoView();
        }
    }
};

async function loadArticleAndPreview(articleId) {
    const seq = ++activeLoadSeq;
    isLoaded.value = false;
    isCatalogVisible.value = false;
    catalogItems.value = [];

    // 进入路由立即发正文接口（带短时缓存），与轻量的 MdPreview 子路径并行加载
    const articlePromise = getArticleDetailCached(articleId, () =>
        instance.get("/article/detail/" + articleId)
    )
        .then((res) => (res["code"] === 200 ? res["text"] : "Failed to load the article. Please try again."))
        .catch((err) => {
            console.log(err);
            return "Error loading the article.";
        });

    const previewPromise = ensurePreviewCore();
    const articleText = await articlePromise;
    if (seq !== activeLoadSeq) return;

    const features = detectMarkdownFeatures(articleText);
    hasMermaid.value = features.hasMermaid;
    hasKatex.value = features.hasKatex;
    hasCodeBlock.value = features.hasCodeBlock;

    // 仅按正文实际需要并行加载本地 Highlight.js / KaTeX（彻底消除 unpkg.com 外链）
    await Promise.all([
        previewPromise,
        features.hasCodeBlock ? configureHighlight() : Promise.resolve(),
        features.hasKatex ? configureKatex() : Promise.resolve()
    ]);
    if (seq !== activeLoadSeq) return;

    text.value = articleText;
    isLoaded.value = true;
    nextTick(() => {
        refreshCatalog();
    });
}

// 进入详情路由立即发起正文请求
loadArticleAndPreview(route.params.id);

watch(() => route.params.id, (nextId) => {
    if (nextId) {
        loadArticleAndPreview(nextId);
    }
});

onMounted(() => {
    window.addEventListener('scroll', updateCurrentHeading, { passive: true });
    window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
    activeLoadSeq++;
    window.removeEventListener('scroll', updateCurrentHeading);
    window.removeEventListener('keydown', handleKeydown);
});
</script>

<template>
    <!-- 数据未加载完成时显示加载提示，并预留首屏高度避免页脚跳动 -->
    <div v-if="!isLoaded || !isEditorLoaded" class="detail-loading-stage">
        <GliderLoader />
    </div>
    <!-- 数据加载完成后显示内容 -->
    <div v-else class="detail-container">
        <!-- 文章内容区域 -->
        <div class="article-content">
            <component
                :is="MdPreview"
                :key="previewKey"
                :editorId="id"
                :modelValue="text"
                :theme="theme"
                :noMermaid="!hasMermaid"
                :noKatex="!hasKatex"
                :noHighlight="!hasCodeBlock"
                :noIconfont="true"
                @onHtmlChanged="refreshCatalog"
            />
        </div>

        <!-- 目录遮罩 -->
        <transition name="fade-backdrop">
            <div
                v-if="isCatalogVisible && catalogItems.length > 0"
                class="catalog-backdrop"
                @click="closeCatalog"
            ></div>
        </transition>

        <!-- 目录抽屉 -->
        <aside
            v-if="catalogItems.length > 0"
            class="catalog-container"
            :class="{ 'catalog-collapsed': !isCatalogVisible }"
        >
            <div class="catalog-content" ref="catalogRef">
                <div class="catalog-header">
                    <div class="catalog-title">目录</div>
                    <button
                        type="button"
                        class="catalog-close"
                        aria-label="关闭目录"
                        @click="closeCatalog"
                    >
                        ×
                    </button>
                </div>
                <div class="catalog-list">
                    <div
                        v-for="item in catalogItems"
                        :key="item.id"
                        class="catalog-item"
                        :class="{
                            'active': currentHeading === item.id,
                            [`level-${item.level}`]: true
                        }"
                        @click="scrollToHeading(item.id)"
                    >
                        {{ item.text }}
                    </div>
                </div>
            </div>
        </aside>

        <!-- 右下角悬浮操作区（目录 + 回到顶部） -->
        <div class="floating-fab-group">
            <button
                v-show="showBackToTop"
                type="button"
                class="floating-fab"
                aria-label="回到顶部"
                @click="scrollToTop"
            >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 19V5" />
                    <path d="m5 12 7-7 7 7" />
                </svg>
            </button>
            <button
                v-if="catalogItems.length > 0"
                type="button"
                class="floating-fab floating-fab-toc"
                aria-label="打开文章目录"
                @click="toggleCatalog"
            >
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <line x1="4" y1="6" x2="20" y2="6" />
                    <line x1="4" y1="12" x2="15" y2="12" />
                    <line x1="4" y1="18" x2="18" y2="18" />
                </svg>
                <span class="floating-fab-label">目录</span>
            </button>
        </div>
    </div>
</template>

<style scoped>
.detail-loading-stage {
    min-height: calc(100vh - 140px);
    min-height: calc(100dvh - 140px);
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
}

.detail-container {
    display: flex;
    position: relative;
    min-height: 100vh;
    width: 100%;
    min-width: 0;
}

.article-content {
    flex: 1;
    padding: 20px;
    width: 100%;
    max-width: 100%;
    min-width: 0;
}

.catalog-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.42);
    z-index: 1090;
    backdrop-filter: blur(2px);
}

.fade-backdrop-enter-active,
.fade-backdrop-leave-active {
    transition: opacity 0.22s ease;
}

.fade-backdrop-enter-from,
.fade-backdrop-leave-to {
    opacity: 0;
}

.catalog-container {
    position: fixed;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(320px, 82vw);
    max-width: 82vw;
    background-color: var(--surfaceCardBg);
    border-left: 1px solid var(--menuBorderColor);
    box-shadow: -8px 0 28px rgba(0, 0, 0, 0.2);
    z-index: 1100;
    transition: transform 0.26s ease;
}

.catalog-collapsed {
    transform: translateX(100%);
    pointer-events: none;
}

.catalog-content {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.catalog-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 16px 12px 20px;
    border-bottom: 1px solid var(--menuBorderColor);
}

.catalog-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--bTextColor);
}

.catalog-close {
    width: 32px;
    height: 32px;
    border-radius: 8px;
    border: 1px solid var(--menuBorderColor);
    background: transparent;
    color: var(--bTextColor);
    font-size: 20px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.2s ease;
}

.catalog-close:hover {
    background-color: var(--surfaceHoverBg);
}

.catalog-list {
    flex: 1;
    overflow-y: auto;
    padding: 10px 0 24px;
    -webkit-overflow-scrolling: touch;
}

.catalog-item {
    padding: 9px 18px;
    cursor: pointer;
    transition: background-color 0.2s ease;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: 14px;
    line-height: 1.4;
    color: var(--bTextColor);
}

.catalog-item:hover {
    background-color: var(--surfaceHoverBg);
}

.catalog-item.active {
    color: #10b981;
    font-weight: 600;
}

.catalog-item.level-1 {
    padding-left: 18px;
    font-weight: bold;
}

.catalog-item.level-2 {
    padding-left: 26px;
}

.catalog-item.level-3 {
    padding-left: 36px;
    font-size: 13px;
}

.catalog-item.level-4 {
    padding-left: 46px;
    font-size: 12.5px;
}

.catalog-item.level-5 {
    padding-left: 54px;
    font-size: 12px;
}

.catalog-item.level-6 {
    padding-left: 62px;
    font-size: 12px;
}

.floating-fab-group {
    position: fixed;
    right: 24px;
    bottom: 28px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 10px;
    z-index: 1050;
}

.floating-fab {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-width: 44px;
    height: 44px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--menuBorderColor);
    background-color: var(--surfaceCardBg);
    color: var(--bTextColor);
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.16);
    cursor: pointer;
    font-size: 13px;
    font-weight: 600;
    transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease;
}

.floating-fab:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 24px rgba(0, 0, 0, 0.22);
}

.floating-fab-toc {
    padding: 0 14px;
    color: var(--titleColor);
}

.floating-fab-label {
    line-height: 1;
}

/* 滚动条样式 */
.catalog-list::-webkit-scrollbar {
    width: 6px;
}

.catalog-list::-webkit-scrollbar-track {
    background: transparent;
}

.catalog-list::-webkit-scrollbar-thumb {
    background-color: #999;
    border-radius: 3px;
}

/* 保留原有预览背景并加固响应式 Markdown 排版 */
.md-editor-previewOnly {
    background-color: var(--bPageBgColor);
    width: 100%;
    max-width: 100%;
}

:deep(.md-editor-preview h1),
:deep(.md-editor-preview h2),
:deep(.md-editor-preview h3),
:deep(.md-editor-preview h4),
:deep(.md-editor-preview h5),
:deep(.md-editor-preview h6) {
    scroll-margin-top: 76px;
}

:deep(.md-editor-preview img) {
    max-width: 100%;
    height: auto;
}

:deep(.md-editor-preview pre) {
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

:deep(.md-editor-preview table) {
    display: block;
    width: max-content;
    max-width: 100%;
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
}

:deep(.md-editor-preview a),
:deep(.md-editor-preview p code),
:deep(.md-editor-preview li code) {
    overflow-wrap: anywhere;
    word-break: break-word;
}

@media (max-width: 768px) {
    .article-content {
        padding: 4px 2px 72px;
    }

    .floating-fab-group {
        right: 16px;
        bottom: 24px;
    }

    :deep(.md-editor-preview-wrapper) {
        padding: 4px 2px;
    }

    :deep(.md-editor-preview) {
        font-size: 15px;
        line-height: 1.75;
        word-break: break-word;
    }

    :deep(.md-editor-preview h1) {
        font-size: 1.55em;
        line-height: 1.35;
    }

    :deep(.md-editor-preview h2) {
        font-size: 1.32em;
        line-height: 1.4;
    }

    :deep(.md-editor-preview h3) {
        font-size: 1.15em;
    }

    :deep(.md-editor-preview pre code) {
        font-size: 12.5px;
    }

    :deep(.md-editor-preview blockquote) {
        margin-left: 0;
        margin-right: 0;
        padding-left: 12px;
    }
}
</style>
