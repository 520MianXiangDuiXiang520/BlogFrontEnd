<script setup>
import GliderLoader from '@/components/GliderLoader.vue'
import { computed, ref, onMounted } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import instance from "@/utils/request";
import { useRouter, useRoute } from 'vue-router'
import { checkLogined, checkAuth } from "@/utils/auth"
import { formatDateByTimestamp } from '@/utils/date'
import { storage } from '@/utils/storage'

const router = useRouter()
const route = useRoute()
const isMobile = useMediaQuery('(max-width: 768px)')

const totalSize = ref(0)
const articles = ref([])
const loading = ref(true)
let needDeleteArticleId = 0;
const deleteDialogVisible = ref(false);
const currentPage = ref(1);
const pageSize = ref(15);
const homeTag = ref(''); // 在首页选标签 不刷新页面

const activeTagName = computed(() => {
    const queryTag = typeof route.query.tag === 'string' ? route.query.tag : '';
    return homeTag.value || queryTag;
})

const paginationLayout = computed(() =>
    isMobile.value ? 'prev, pager, next' : 'total, sizes, prev, pager, next, jumper'
)

function articleListReq() {
    loading.value = true;
    var api = "/article/list";
    var params = {
        page: currentPage.value,
        page_size: pageSize.value
    }
    const tagName = activeTagName.value;

    if (tagName && tagName != "") {
        params.tag = getTagIdByTagName(tagName)
    }

    instance.get(api, { params }).then((res) => {
        if (res["code"] == 200) {
            totalSize.value = res["TotalSize"];
            articles.value = res["Articles"] || [];
        }
    }).catch((err) => {
        console.log(err)
    }).finally(() => {
        loading.value = false;
    })
}

// [{"id": 1, "name": "xxx"}]
const allTags = ref([]);
async function tagsListReq() {
    var api = "/tag/list";
    await instance.get(api, {}).then((res) => {
        if (res["code"] == 200) {
            allTags.value = res["tags"] || []
        }
    }).catch((err) => {
        console.log(err)
    })
}

function getTagNameByTagId(id) {
    if (Array.isArray(allTags.value)) {
        const tag = allTags.value.find(tag => tag.id === id);
        return tag ? tag.name : null;
    }
    return null;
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

function handleDeletDailogClose() {
    needDeleteArticleId = 0
}

function doDeleteArticleReq() {
    if (!checkAuth()) { return }
    var api = "/article/delete/" + needDeleteArticleId;
    instance.post(api, {}).then((res) => {
        if (res["code"] == 200) {
            ElMessage.success("success!!!");
            deleteDialogVisible.value = false;
            articleListReq();
        }
    }).catch((err) => {
        console.log(err)
    })
}

function handlePageChange(page, size) {
    storage.set("cur_page", page);
    storage.set("page_size", size);
    articleListReq();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function getTagsAndArticles() {
    loading.value = true;
    await tagsListReq();
    articleListReq();
}

onMounted(() => {
    currentPage.value = storage.getDefault('cur_page', 1);
    pageSize.value = storage.getDefault('page_size', 15);
    getTagsAndArticles();
})

</script>

<template>
    <div class="home-container">
        <div v-if="activeTagName" class="active-tag-bar">
            <span class="active-tag-label">标签筛选：#{{ activeTagName }}</span>
            <button type="button" class="clear-tag-btn" @click="clearTagFilter">清除</button>
        </div>

        <GliderLoader v-if="loading" />

        <template v-else>
            <article class="article-item" v-for="article in articles" :key="article.Id">
                <div class="article-info">
                    <h2 class="title" @click="goDetail(article['Id'])">
                        {{ article["name"] }}
                    </h2>

                    <div class="tags">
                        <template v-if="article['tag_ids'] && article['tag_ids'].length">
                            <span
                                v-for="tagId in article['tag_ids']"
                                :key="tagId"
                                class="tag-chip"
                                @click="goHomeWithTag(getTagNameByTagId(tagId))"
                            >
                                #{{ getTagNameByTagId(tagId) }}
                            </span>
                        </template>
                        <span v-else class="tag-chip tag-chip-muted">NoTag</span>

                        <span class="meta-dot" aria-hidden="true">·</span>
                        <el-text class="up-date" size="small">{{ formatDateByTimestamp(article['create_ts']) }}</el-text>

                        <template v-if="checkLogined()">
                            <span class="meta-dot" aria-hidden="true">·</span>
                            <el-text class="up-date admin-action" size="small" type="primary"
                                @click="goEdit(article['Id'])">编辑</el-text>
                            <el-text class="up-date admin-action" size="small" type="danger"
                                @click="deleteArticle(article['Id'])">删除</el-text>
                        </template>
                    </div>

                    <div class="abstract" @click="goDetail(article['Id'])">
                        <el-text size="default" class="abstract-text">{{ article["abstract"] }}</el-text>
                    </div>
                </div>
            </article>

            <div v-if="articles.length === 0" class="empty-articles">
                暂无文章
            </div>
        </template>

        <div class="demo-pagination-block pager" v-if="totalSize > pageSize">
            <div v-if="isMobile" class="mobile-total">共 {{ totalSize }} 篇</div>
            <el-pagination
                :hide-on-single-page="true"
                v-model:current-page="currentPage"
                v-model:page-size="pageSize"
                :page-sizes="[10, 15, 20, 25]"
                :pager-count="isMobile ? 5 : 7"
                :size="isMobile ? 'small' : 'default'"
                :disabled="false"
                :background="isMobile"
                :layout="paginationLayout"
                :total="totalSize"
                @change="handlePageChange"
            />
        </div>

        <!-- 删除确认 -->
        <el-dialog v-model="deleteDialogVisible" title="删除确认" width="min(500px, 92vw)" :before-close="handleDeletDailogClose">
            <span>确认要删除这篇文章吗</span>
            <template #footer>
                <div class="dialog-footer">
                    <el-button @click="deleteDialogVisible = false">Cancel</el-button>
                    <el-button type="danger" @click="doDeleteArticleReq()">
                        Delete
                    </el-button>
                </div>
            </template>
        </el-dialog>
    </div>
</template>

<style scoped>
.home-container {
    width: 100%;
    min-width: 0;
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

.tag-chip-muted {
    opacity: 0.65;
    cursor: default;
}

.meta-dot {
    opacity: 0.45;
    user-select: none;
}

.admin-action {
    cursor: pointer;
    margin-left: 4px;
}

.abstract {
    cursor: pointer;
    margin-top: 2px;
}

.abstract-text {
    display: block;
    line-height: 1.7;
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
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 8px;
    margin-top: 20px;
    width: 100%;
    overflow-x: auto;
}

.mobile-total {
    font-size: 12.5px;
    color: var(--bTextColor);
    opacity: 0.65;
}

@media (max-width: 768px) {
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
        margin-top: 12px;
    }
}
</style>
