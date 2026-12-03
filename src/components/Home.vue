<script setup>
import GliderLoader from '@/components/GliderLoader.vue'
import { computed, ref } from 'vue'
import instance from "@/utils/request";
import { useRouter, useRoute } from 'vue-router'
import { checkLogined, checkAuth } from "@/utils/auth"
import { formatDateByTimestamp } from '@/utils/date'
import { storage } from '@/utils/storage'
import { successMsg } from '@/utils/msg'
import {
    consumeInitialArticleList,
    consumeInitialTagList,
    getArticleListCached,
    getTagListCached,
    invalidateArticleCache,
    prefetchDetailChunk
} from '@/utils/cache'

const router = useRouter()
const route = useRoute()

const totalSize = ref(0)
const articles = ref([])
const loading = ref(true)
const tagsLoaded = ref(false)
let needDeleteArticleId = 0;
const deleteDialogVisible = ref(false);
const currentPage = ref(storage.getDefault('cur_page', 1));
const pageSize = ref(storage.getDefault('page_size', 15));
const homeTag = ref(''); // 在首页选标签 不刷新页面

const pageSizes = [10, 15, 20, 25];

const activeTagName = computed(() => {
    const queryTag = typeof route.query.tag === 'string' ? route.query.tag : '';
    return homeTag.value || queryTag;
})

const totalPages = computed(() => Math.max(1, Math.ceil(totalSize.value / pageSize.value)));

const visiblePages = computed(() => {
    const total = totalPages.value;
    const cur = currentPage.value;
    if (total <= 7) {
        return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pages = [1];
    const start = Math.max(2, cur - 1);
    const end = Math.min(total - 1, cur + 1);
    if (start > 2) pages.push('…');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < total - 1) pages.push('…');
    pages.push(total);
    return pages;
});

// [{"id": 1, "name": "xxx"}]
const allTags = ref([]);
const tagNameById = computed(() => {
    const map = new Map();
    if (Array.isArray(allTags.value)) {
        for (const tag of allTags.value) {
            map.set(tag.id, tag.name);
        }
    }
    return map;
});

function articleListReq() {
    loading.value = true;
    const params = {
        page: currentPage.value,
        page_size: pageSize.value
    }
    const tagName = activeTagName.value;

    if (tagName && tagName != "") {
        params.tag = getTagIdByTagName(tagName)
    }

    return getArticleListCached(params, () => instance.get("/article/list", { params }))
        .then((res) => {
            if (res["code"] == 200) {
                totalSize.value = res["TotalSize"];
                articles.value = res["Articles"] || [];
            }
        })
        .catch((err) => {
            console.log(err)
        })
        .finally(() => {
            loading.value = false;
        })
}

function tagsListReq() {
    return getTagListCached(() => instance.get("/tag/list", {}))
        .then((res) => {
            if (res["code"] == 200) {
                allTags.value = res["tags"] || []
            }
        })
        .catch((err) => {
            console.log(err)
        })
        .finally(() => {
            tagsLoaded.value = true;
        })
}

function getResolvedTags(tagIds) {
    if (!Array.isArray(tagIds) || tagIds.length === 0) {
        return [];
    }
    const resolved = [];
    for (const id of tagIds) {
        const name = tagNameById.value.get(id);
        if (name) {
            resolved.push({ id, name });
        }
    }
    return resolved;
}

function getTagIdByTagName(name) {
    if (Array.isArray(allTags.value)) {
        const tag = allTags.value.find(tag => tag.name === name);
        return tag ? tag.id : null;
    }
    return null;
}

function goDetail(id) {
    router.push("/detail/" + id)
}

function goEdit(id) {
    router.push("/editor/" + id)
}

async function goHomeWithTag(tagName) {
    if (!tagName) return;
    homeTag.value = tagName;
    currentPage.value = 1;
    articles.value = [];
    if (!tagsLoaded.value) {
        await tagsListReq();
    }
    articleListReq();
}

function clearTagFilter() {
    homeTag.value = '';
    currentPage.value = 1;
    if (route.query.tag) {
        router.replace({ path: '/' });
    }
    articleListReq();
}

function deleteArticle(id) {
    needDeleteArticleId = id;
    deleteDialogVisible.value = true;
}

function closeDeleteDialog() {
    deleteDialogVisible.value = false;
    needDeleteArticleId = 0;
}

function doDeleteArticleReq() {
    if (!checkAuth()) { return }
    var api = "/article/delete/" + needDeleteArticleId;
    instance.post(api, {}).then((res) => {
        if (res["code"] == 200) {
            invalidateArticleCache(needDeleteArticleId);
            successMsg("success!!!");
            closeDeleteDialog();
            articleListReq();
        }
    }).catch((err) => {
        console.log(err)
    })
}

function goPage(nextPage) {
    if (nextPage < 1 || nextPage > totalPages.value || nextPage === currentPage.value) {
        return;
    }
    currentPage.value = nextPage;
    storage.set("cur_page", nextPage);
    storage.set("page_size", pageSize.value);
    articleListReq();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function handlePageSizeChange(event) {
    const nextSize = Number(event.target.value) || 15;
    pageSize.value = nextSize;
    currentPage.value = 1;
    storage.set("cur_page", 1);
    storage.set("page_size", nextSize);
    articleListReq();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function initHomeData() {
    if (activeTagName.value) {
        const initTags = consumeInitialTagList();
        if (initTags) {
            allTags.value = initTags["tags"] || [];
            tagsLoaded.value = true;
        } else {
            loading.value = true;
            await tagsListReq();
        }
        articleListReq();
    } else {
        // 优先同步消费服务端内联的初始数据，直接完成首屏渲染（零闪烁、零额外请求）
        const initList = consumeInitialArticleList({ page: currentPage.value, page_size: pageSize.value });
        const initTags = consumeInitialTagList();
        if (initList) {
            totalSize.value = initList["TotalSize"];
            articles.value = initList["Articles"] || [];
            loading.value = false;
        } else {
            articleListReq();
        }
        if (initTags) {
            allTags.value = initTags["tags"] || [];
            tagsLoaded.value = true;
        } else {
            tagsListReq();
        }
    }
}

initHomeData();
</script>

<template>
    <div class="home-container">
        <div v-if="activeTagName" class="active-tag-bar">
            <span class="active-tag-label">标签筛选：#{{ activeTagName }}</span>
            <button type="button" class="clear-tag-btn" @click="clearTagFilter">清除</button>
        </div>

        <div v-if="loading" class="home-loading-stage">
            <GliderLoader />
        </div>

        <template v-else>
            <article
                class="article-item"
                v-for="article in articles"
                :key="article.Id"
                @mouseenter="prefetchDetailChunk"
                @touchstart.passive="prefetchDetailChunk"
            >
                <div class="article-info">
                    <h2 class="title" @click="goDetail(article['Id'])">
                        {{ article["name"] }}
                    </h2>

                    <div class="tags">
                        <template v-if="article['tag_ids'] && article['tag_ids'].length">
                            <template v-if="getResolvedTags(article['tag_ids']).length">
                                <span
                                    v-for="tag in getResolvedTags(article['tag_ids'])"
                                    :key="tag.id"
                                    class="tag-chip"
                                    @click="goHomeWithTag(tag.name)"
                                >
                                    #{{ tag.name }}
                                </span>
                            </template>
                            <template v-else-if="!tagsLoaded">
                                <span
                                    v-for="tagId in article['tag_ids']"
                                    :key="tagId"
                                    class="tag-chip tag-chip-placeholder"
                                    aria-hidden="true"
                                ></span>
                            </template>
                        </template>
                        <span v-else class="tag-chip tag-chip-muted">NoTag</span>

                        <span class="meta-dot" aria-hidden="true">·</span>
                        <span class="up-date">{{ formatDateByTimestamp(article['create_ts']) }}</span>

                        <template v-if="checkLogined()">
                            <span class="meta-dot" aria-hidden="true">·</span>
                            <button type="button" class="admin-action admin-edit" @click="goEdit(article['Id'])">编辑</button>
                            <button type="button" class="admin-action admin-delete" @click="deleteArticle(article['Id'])">删除</button>
                        </template>
                    </div>

                    <div class="abstract" @click="goDetail(article['Id'])">
                        <p class="abstract-text">{{ article["abstract"] }}</p>
                    </div>
                </div>
            </article>

            <div v-if="articles.length === 0" class="empty-articles">
                暂无文章
            </div>
        </template>

        <!-- 轻量原生分页（不拖入 Element Plus Pagination/Select/Popper 到首屏） -->
        <nav class="pager" aria-label="文章分页" v-if="totalPages > 1">
            <span class="pager-total">共 {{ totalSize }} 篇</span>

            <div class="pager-controls">
                <button
                    type="button"
                    class="pager-btn"
                    :disabled="currentPage <= 1"
                    aria-label="上一页"
                    @click="goPage(currentPage - 1)"
                >
                    ‹
                </button>

                <template v-for="(item, idx) in visiblePages" :key="`${item}-${idx}`">
                    <span v-if="item === '…'" class="pager-ellipsis">…</span>
                    <button
                        v-else
                        type="button"
                        class="pager-btn"
                        :class="{ 'is-active': item === currentPage }"
                        :aria-current="item === currentPage ? 'page' : undefined"
                        @click="goPage(item)"
                    >
                        {{ item }}
                    </button>
                </template>

                <button
                    type="button"
                    class="pager-btn"
                    :disabled="currentPage >= totalPages"
                    aria-label="下一页"
                    @click="goPage(currentPage + 1)"
                >
                    ›
                </button>
            </div>

            <label class="pager-size">
                <select :value="pageSize" @change="handlePageSizeChange" aria-label="每页条数">
                    <option v-for="s in pageSizes" :key="s" :value="s">{{ s }} 条/页</option>
                </select>
            </label>
        </nav>

        <!-- 轻量删除确认弹窗 -->
        <div v-if="deleteDialogVisible" class="modal-backdrop" @click.self="closeDeleteDialog">
            <div class="modal-card" role="dialog" aria-modal="true" aria-label="删除确认">
                <div class="modal-header">
                    <span class="modal-title">删除确认</span>
                    <button type="button" class="modal-close" aria-label="关闭" @click="closeDeleteDialog">×</button>
                </div>
                <div class="modal-body">
                    <p>确认要删除这篇文章吗？</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="modal-btn" @click="closeDeleteDialog">Cancel</button>
                    <button type="button" class="modal-btn modal-btn-danger" @click="doDeleteArticleReq">Delete</button>
                </div>
            </div>
        </div>
    </div>
</template>

<style scoped>
.home-container {
    width: 100%;
    min-width: 0;
    min-height: calc(100vh - 140px);
    min-height: calc(100dvh - 140px);
}

.home-loading-stage {
    min-height: calc(100vh - 140px);
    min-height: calc(100dvh - 140px);
    display: flex;
    align-items: center;
    justify-content: center;
}

.active-tag-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 8px 12px;
    margin-bottom: 18px;
    border-radius: 8px;
    border: 1px solid var(--menuBorderColor);
    font-size: 13.5px;
    color: var(--bTextColor);
}

.active-tag-label {
    color: var(--titleColor);
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.clear-tag-btn {
    border: 1px solid var(--menuBorderColor);
    background: transparent;
    color: var(--bTextColor);
    border-radius: 6px;
    padding: 4px 10px;
    font-size: 12px;
    cursor: pointer;
    flex-shrink: 0;
}

.article-item {
    margin-bottom: 28px;
    padding-bottom: 22px;
    border-bottom: 1px solid var(--menuBorderColor);
}

.article-item:last-of-type {
    border-bottom: none;
}

.article-info {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.title {
    margin: 0;
    color: var(--titleColor);
    cursor: pointer;
    font-size: 22px;
    font-weight: 600;
    line-height: 1.4;
    word-break: break-word;
    transition: opacity 0.2s ease;
}

.title:hover {
    opacity: 0.85;
}

.tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    min-height: 24px;
    font-size: 13px;
}

.tag-chip {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 12.5px;
    color: var(--titleColor);
    background-color: var(--tagChipBg);
    cursor: pointer;
    transition: opacity 0.2s ease, background-color 0.2s ease;
}

.tag-chip-placeholder {
    width: 44px;
    height: 22px;
    opacity: 0.55;
    cursor: default;
}

.tag-chip-muted {
    opacity: 0.65;
    cursor: default;
}

.meta-dot {
    opacity: 0.45;
    user-select: none;
}

.up-date {
    font-size: 12.5px;
    color: var(--bTextColor);
    opacity: 0.68;
}

.admin-action {
    border: none;
    background: transparent;
    padding: 0 2px;
    font-size: 12.5px;
    cursor: pointer;
}

.admin-edit {
    color: #409eff;
}

.admin-delete {
    color: #f56c6c;
}

.abstract {
    cursor: pointer;
    margin-top: 2px;
}

.abstract-text {
    margin: 0;
    font-size: 14.5px;
    line-height: 1.7;
    color: var(--bTextColor);
    opacity: 0.82;
    word-break: break-word;
    overflow-wrap: anywhere;
}

.empty-articles {
    text-align: center;
    padding: 48px 0;
    opacity: 0.65;
    font-size: 15px;
}

.pager {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-wrap: wrap;
    gap: 12px 16px;
    margin-top: 24px;
    width: 100%;
}

.pager-total {
    font-size: 13px;
    color: var(--bTextColor);
    opacity: 0.68;
}

.pager-controls {
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.pager-btn {
    min-width: 32px;
    height: 32px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid var(--menuBorderColor);
    background: transparent;
    color: var(--bTextColor);
    font-size: 13.5px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: border-color 0.2s ease, background-color 0.2s ease, color 0.2s ease;
}

.pager-btn:hover:not(:disabled) {
    border-color: var(--titleColor);
    color: var(--titleColor);
}

.pager-btn.is-active {
    background: var(--titleColor);
    border-color: var(--titleColor);
    color: #ffffff;
    font-weight: 600;
}

.pager-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
}

.pager-ellipsis {
    padding: 0 4px;
    opacity: 0.6;
}

.pager-size select {
    height: 32px;
    padding: 0 8px;
    border-radius: 6px;
    border: 1px solid var(--menuBorderColor);
    background: var(--bPageBgColor);
    color: var(--bTextColor);
    font-size: 13px;
    cursor: pointer;
}

.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    padding: 16px;
}

.modal-card {
    width: min(400px, 92vw);
    border-radius: 10px;
    background: var(--surfaceCardBg);
    color: var(--bTextColor);
    border: 1px solid var(--menuBorderColor);
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.28);
    overflow: hidden;
}

.modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 14px 18px;
    border-bottom: 1px solid var(--menuBorderColor);
}

.modal-title {
    font-size: 16px;
    font-weight: 600;
}

.modal-close {
    border: none;
    background: transparent;
    color: var(--bTextColor);
    font-size: 20px;
    cursor: pointer;
    line-height: 1;
}

.modal-body {
    padding: 18px;
    font-size: 14px;
}

.modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 0 18px 16px;
}

.modal-btn {
    padding: 7px 14px;
    border-radius: 6px;
    border: 1px solid var(--menuBorderColor);
    background: transparent;
    color: var(--bTextColor);
    font-size: 13.5px;
    cursor: pointer;
}

.modal-btn-danger {
    background: #f56c6c;
    border-color: #f56c6c;
    color: #ffffff;
}

@media (max-width: 768px) {
    .home-container,
    .home-loading-stage {
        min-height: calc(100vh - 96px);
        min-height: calc(100dvh - 96px);
    }

    .article-item {
        margin-bottom: 18px;
        padding-bottom: 16px;
    }

    .title {
        font-size: 18px;
        line-height: 1.45;
    }

    .tags {
        gap: 6px 6px;
        min-height: 24px;
    }

    .tag-chip {
        padding: 3px 9px;
        font-size: 12px;
    }

    .abstract-text {
        font-size: 14px;
        line-height: 1.65;
        display: -webkit-box;
        -webkit-line-clamp: 3;
        -webkit-box-orient: vertical;
        overflow: hidden;
    }

    .pager {
        flex-direction: column;
        gap: 8px;
        margin-top: 14px;
    }

    .pager-size {
        display: none;
    }
}
</style>
