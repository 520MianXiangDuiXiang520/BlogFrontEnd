import {
  interactiveEmbedPlugin,
  initInteractiveEmbedBridge
} from './interactiveEmbed.js';

// 配置缓存
let baseConfigured = false;
let katexConfigured = false;
let katexPromise = null;
let highlightConfigured = false;
let highlightPromise = null;

/**
 * 扫描 Markdown 正文，准确判断是否使用 Mermaid、KaTeX 或代码块。
 * 会自动忽略 fenced code、行内 code 以及 <script>/<style> 内部文本，
 * 避免 Go 汇编（如 $32、$~7）或脚本里的 $ 误触发 KaTeX 加载。
 */
export function detectMarkdownFeatures(markdown) {
  if (typeof markdown !== 'string' || !markdown) {
    return { hasMermaid: false, hasKatex: false, hasCodeBlock: false };
  }

  const lines = markdown.split(/\r?\n/);
  const proseLines = [];
  let inFence = false;
  let fenceChar = '';
  let fenceLen = 0;
  let hasMermaid = false;
  let hasCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!inFence) {
      const openMatch = /^ {0,3}(`{3,}|~{3,})([^\n]*)$/.exec(line);
      if (openMatch) {
        inFence = true;
        fenceChar = openMatch[1][0];
        fenceLen = openMatch[1].length;
        hasCodeBlock = true;
        const info = openMatch[2].trim().split(/\s+/)[0].toLowerCase();
        if (info === 'mermaid') {
          hasMermaid = true;
        }
        continue;
      }
      proseLines.push(line);
    } else {
      const closeMatch = /^ {0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
      if (closeMatch && closeMatch[1][0] === fenceChar && closeMatch[1].length >= fenceLen) {
        inFence = false;
      }
    }
  }

  const proseWithoutScripts = proseLines
    .join('\n')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/(`+)[\s\S]*?\1/g, ' ');

  const hasBlockMath =
    /\$\$[\s\S]+?\$\$/.test(proseWithoutScripts) ||
    /\\\[[\s\S]+?\\\]/.test(proseWithoutScripts);

  const hasInlineMath =
    /\\\([\s\S]+?\\\)/.test(proseWithoutScripts) ||
    /(^|[^\\])\$(?!\s)(?:\\.|[^$\\\n])+?(?<!\s)\$/.test(proseWithoutScripts);

  return {
    hasMermaid,
    hasKatex: hasBlockMath || hasInlineMath,
    hasCodeBlock
  };
}

// 仅注册轻量的交互式 Canvas 插件与桥接（使用 config 子路径，不拖入 CodeMirror 编辑器）
export async function configureMarkdownBase() {
  if (baseConfigured) {
    return;
  }

  try {
    initInteractiveEmbedBridge();
    const { config } = await import('md-editor-v3/lib/es/config.mjs');
    config({
      markdownItConfig(md) {
        md.use(interactiveEmbedPlugin);
      }
    });
    baseConfigured = true;
  } catch (error) {
    console.error('Failed to configure markdown base:', error);
  }
}

// 按需配置本地轻量 highlight.js（单 chunk 合并，替代 unpkg.com 外链，消除国内网络阻塞）
export async function configureHighlight() {
  if (highlightConfigured) {
    return;
  }
  if (highlightPromise) {
    return highlightPromise;
  }

  highlightPromise = (async () => {
    try {
      await configureMarkdownBase();
      const [{ config }, hljsMod] = await Promise.all([
        import('md-editor-v3/lib/es/config.mjs'),
        import('./hljsCore.js')
      ]);

      config({
        editorExtensions: {
          highlight: {
            instance: hljsMod.default
          }
        }
      });

      highlightConfigured = true;
    } catch (error) {
      console.error('Failed to configure highlight.js:', error);
    } finally {
      highlightPromise = null;
    }
  })();

  return highlightPromise;
}

// 按需配置 KaTeX（含交互式 Canvas 基础配置）
export async function configureKatex() {
  if (katexConfigured) {
    return;
  }
  if (katexPromise) {
    return katexPromise;
  }

  katexPromise = (async () => {
    try {
      await configureMarkdownBase();
      const [{ config }, katex] = await Promise.all([
        import('md-editor-v3/lib/es/config.mjs'),
        import('katex'),
        import('katex/dist/katex.min.css')
      ]);

      config({
        editorExtensions: {
          katex: {
            instance: katex.default
          }
        }
      });

      katexConfigured = true;
    } catch (error) {
      console.error('Failed to configure KaTeX:', error);
    } finally {
      katexPromise = null;
    }
  })();

  return katexPromise;
}

// 检查是否已配置
export function isKatexConfigured() {
  return katexConfigured;
}
