import {
  interactiveEmbedPlugin,
  initInteractiveEmbedBridge
} from '@/utils/interactiveEmbed';

// KaTeX 配置缓存
let katexConfigured = false;

// 配置 KaTeX 与交互式 Canvas 嵌入支持
export async function configureKatex() {
  if (katexConfigured) {
    return;
  }

  try {
    initInteractiveEmbedBridge();
    const { config } = await import('md-editor-v3');
    const katex = await import('katex');
    await import('katex/dist/katex.min.css');

    config({
      editorExtensions: {
        katex: {
          instance: katex.default
        }
      },
      markdownItConfig(md) {
        md.use(interactiveEmbedPlugin);
      }
    });

    katexConfigured = true;
  } catch (error) {
    console.error('Failed to configure KaTeX:', error);
  }
}

// 检查是否已配置
export function isKatexConfigured() {
  return katexConfigured;
}