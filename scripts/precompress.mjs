// 构建后预压缩静态资源（gzip -9），由 nginx gzip_static 直接发送，免去运行时压缩开销且压缩率更高。
// index.html 不预压缩：它体积很小且部署流程会单独最后上传，避免 .gz 与 html 短暂不一致。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const root = path.resolve('dist');
const exts = new Set(['.js', '.css', '.svg', '.json', '.xml', '.txt', '.wasm', '.ttf', '.mjs']);
let count = 0, before = 0, after = 0;

function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const file = path.join(dir, name);
    const stat = fs.statSync(file);
    if (stat.isDirectory()) { walk(file); continue; }
    if (!exts.has(path.extname(name)) || stat.size < 1024) continue;
    const buf = fs.readFileSync(file);
    const gz = zlib.gzipSync(buf, { level: 9 });
    if (gz.length >= buf.length) continue;
    fs.writeFileSync(file + '.gz', gz);
    fs.utimesSync(file + '.gz', stat.atime, stat.mtime);
    count++; before += buf.length; after += gz.length;
  }
}

walk(root);
console.log(`precompressed ${count} files: ${(before / 1024).toFixed(0)}KB -> ${(after / 1024).toFixed(0)}KB (gzip -9)`);
