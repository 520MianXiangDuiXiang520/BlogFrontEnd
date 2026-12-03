<script setup>
import GliderLoader from '@/components/GliderLoader.vue'
import { computed, ref, shallowRef, onMounted } from 'vue';
import markdownText from '@/assets/about.md';
import { useDark } from '@vueuse/core';
import {
    configureMarkdownBase,
    configureHighlight,
    configureKatex,
    detectMarkdownFeatures
} from '@/utils/katex';

const dark = useDark();
const theme = computed(() => dark.value ? 'dark' : 'default');
const text = markdownText;
const features = detectMarkdownFeatures(text);

// 仅导入轻量的 MdPreview 子路径（不含 CodeMirror 编辑器）
const MdPreview = shallowRef(null);
const isEditorLoaded = ref(false);

const loadEditor = async () => {
    try {
        const [, previewMod] = await Promise.all([
            configureMarkdownBase(),
            import('md-editor-v3/lib/es/MdPreview.mjs'),
            import('md-editor-v3/lib/preview.css'),
            features.hasCodeBlock ? configureHighlight() : Promise.resolve(),
            features.hasKatex ? configureKatex() : Promise.resolve()
        ]);
        MdPreview.value = previewMod.default;
        isEditorLoaded.value = true;
    } catch (error) {
        console.error('Failed to load md-editor-v3 preview:', error);
    }
};

onMounted(() => {
    loadEditor();
});
</script>

<template>
  <main>
    <div class="about">
      <!-- 编辑器加载中显示加载提示 -->
      <div v-if="!isEditorLoaded" class="about-loading-stage">
        <GliderLoader />
      </div>
      <!-- 编辑器加载完成后显示 -->
      <component
        v-else
        :is="MdPreview"
        editorId="preview-only"
        :modelValue="text"
        :theme="theme"
        :noMermaid="!features.hasMermaid"
        :noKatex="!features.hasKatex"
        :noHighlight="!features.hasCodeBlock"
        :noIconfont="true"
      />
    </div>
  </main>
</template>

<style>
.about-loading-stage {
  min-height: calc(100vh - 140px);
  min-height: calc(100dvh - 140px);
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
