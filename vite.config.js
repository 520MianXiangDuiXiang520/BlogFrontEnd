import { fileURLToPath, URL } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'

const ServerAddr = "http://127.0.0.1:8080"

// 详情页直达时（刷新/外链进入），提前并行预载详情页需要的懒加载 chunk，
// 避免 index.js -> DetailView -> MdPreview/highlight 的多级串行瀑布。
// 在 writeBundle 阶段解析 Vite 生成的 __vite__mapDeps 依赖表，保证与实际懒加载的文件一致。
function routePreloadPlugin() {
  // 体积大且仅部分文章需要的依赖不预载（KaTeX 主库/样式按需加载）
  const SKIP = /\/katex-[\w-]+\.css$|KaTeX_/;
  return {
    name: 'route-preload',
    apply: 'build',
    enforce: 'post',
    writeBundle(options, bundle) {
      const htmlPath = path.join(options.dir, 'index.html');
      if (!fs.existsSync(htmlPath)) return;
      const chunks = Object.values(bundle).filter((c) => c.type === 'chunk');
      const byFile = new Map(chunks.map((c) => [c.fileName, c]));
      const entry = chunks.find((c) => c.isEntry);
      const entryDeps = new Set();
      const walkEntry = (c) => {
        if (!c || entryDeps.has(c.fileName)) return;
        entryDeps.add(c.fileName);
        c.imports.forEach((f) => walkEntry(byFile.get(f)));
        c.viteMetadata?.importedCss?.forEach((f) => entryDeps.add(f));
      };
      walkEntry(entry);

      const detail = chunks.find((c) => c.facadeModuleId && /views\/DetailView\.vue$/.test(c.facadeModuleId.replace(/\\/g, '/')));
      if (!detail) return;
      const files = new Set();
      const staticSet = new Set();
      const visit = (c) => {
        if (!c || staticSet.has(c.fileName) || entryDeps.has(c.fileName)) return;
        staticSet.add(c.fileName);
        files.add(c.fileName);
        c.viteMetadata?.importedCss?.forEach((f) => files.add(f));
        c.imports.forEach((f) => visit(byFile.get(f)));
        const m = c.code.match(/m\.f=\[([^\]]*)\]/);
        if (m) {
          for (const dep of m[1].match(/"[^"]+"/g) || []) {
            const f = dep.slice(1, -1);
            const depChunk = byFile.get(f);
            // 动态依赖中的 KaTeX 主库（~260KB）只在含公式的文章才需要，跳过
            if (depChunk && /katex/i.test(depChunk.name) && !staticSet.has(f) && depChunk.code.length > 100000) continue;
            files.add(f);
          }
        }
      };
      visit(detail);
      const list = [...files].filter((f) => !entryDeps.has(f) && !SKIP.test('/' + f));
      const js = list.filter((f) => f.endsWith('.js')).map((f) => '/' + f);
      const css = list.filter((f) => f.endsWith('.css')).map((f) => '/' + f);
      const script = `<script>(function(){if(!/^\\/detail\\/\\d+\\/?$/.test(location.pathname))return;var h=document.head;${JSON.stringify(js)}.forEach(function(u){var l=document.createElement('link');l.rel='modulepreload';l.crossOrigin='';l.href=u;h.appendChild(l)});${JSON.stringify(css)}.forEach(function(u){var l=document.createElement('link');l.rel='preload';l.as='style';l.crossOrigin='';l.href=u;h.appendChild(l)})})()</script>`;
      fs.writeFileSync(htmlPath, fs.readFileSync(htmlPath, 'utf8').replace('</head>', `  ${script}\n</head>`));
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    AutoImport({
      resolvers: [ElementPlusResolver()],
    }),
    Components({
      resolvers: [ElementPlusResolver()],
    }),
    {
      name: 'md-loader',
      transform(code, id) {
        if (id.endsWith('.md')) {
          return `export default ${JSON.stringify(code)}`;
        }
      }
    },
    routePreloadPlugin(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: {
      '/api': {
        target: ServerAddr,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  },
  build: {
    // Preserve route-level lazy loading with Rollup automatic chunking.
    // 启用压缩
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true
      }
    },
    // 设置chunk大小警告阈值
    chunkSizeWarningLimit: 600,
    // 启用CSS代码分割
    cssCodeSplit: true,
    // 启用源码映射（生产环境建议关闭）
    sourcemap: false
  },
  // 优化依赖预构建
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      'element-plus',
      'axios',
      'crypto-js',
      'moment-timezone',
      'vue3-cookies'
    ]
  }
})




