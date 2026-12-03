// 轻量前端内存缓存（短时 TTL + 请求去重），切回首页或重进文章可瞬间响应
const LIST_TTL_MS = 60 * 1000;
const TAGS_TTL_MS = 5 * 60 * 1000;
const DETAIL_TTL_MS = 3 * 60 * 1000;

const cacheStore = new Map();
const inflightStore = new Map();
let detailPrefetched = false;

// 同步读取服务端内联的初始数据（只消费一次并写入内存缓存，实现零闪烁首屏）
export function consumeInitialData(key, ttlMs) {
  const init = typeof window !== 'undefined' ? window.__JB_INITIAL__ : null;
  if (!init || !Object.prototype.hasOwnProperty.call(init, key)) {
    return null;
  }
  const data = init[key];
  delete init[key];
  if (data && data.code === 200) {
    cacheStore.set(key, { data, expiresAt: Date.now() + ttlMs });
    return data;
  }
  return null;
}

export function consumeInitialArticleList(params) {
  const key = `list:${params.page}:${params.page_size}:${params.tag ?? ''}`;
  return consumeInitialData(key, LIST_TTL_MS);
}

export function consumeInitialTagList() {
  return consumeInitialData('tags', TAGS_TTL_MS);
}

// 消费服务端内联初始数据或 index.html 提前发起的请求（只用一次）；失败或非 200 时回退正常请求
function takePrefetched(key, ttlMs, fetcher) {
  const initial = consumeInitialData(key, ttlMs);
  if (initial) {
    return Promise.resolve(initial);
  }
  const store = typeof window !== 'undefined' ? window.__JB_PREFETCH__ : null;
  const prefetched = store && store[key];
  if (!prefetched) {
    return Promise.resolve().then(fetcher);
  }
  delete store[key];
  return prefetched
    .then((res) => (res && res.code === 200 ? res : fetcher()))
    .catch(() => fetcher());
}

function getOrFetch(key, ttlMs, fetcher) {
  const cached = cacheStore.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return Promise.resolve(cached.data);
  }

  const inflight = inflightStore.get(key);
  if (inflight) {
    return inflight;
  }

  const promise = takePrefetched(key, ttlMs, fetcher)
    .then((res) => {
      if (res && res.code === 200) {
        cacheStore.set(key, { data: res, expiresAt: Date.now() + ttlMs });
      }
      return res;
    })
    .finally(() => {
      inflightStore.delete(key);
    });

  inflightStore.set(key, promise);
  return promise;
}

export function getArticleListCached(params, fetcher) {
  const key = `list:${params.page}:${params.page_size}:${params.tag ?? ''}`;
  return getOrFetch(key, LIST_TTL_MS, fetcher);
}

export function getTagListCached(fetcher) {
  return getOrFetch('tags', TAGS_TTL_MS, fetcher);
}

export function getArticleDetailCached(id, fetcher) {
  return getOrFetch(`detail:${id}`, DETAIL_TTL_MS, fetcher);
}

export function invalidateArticleCache(id) {
  for (const key of Array.from(cacheStore.keys())) {
    if (key.startsWith('list:') || (id != null && key === `detail:${id}`)) {
      cacheStore.delete(key);
    }
  }
}

export function invalidateTagCache() {
  cacheStore.delete('tags');
}

export function prefetchDetailChunk() {
  if (detailPrefetched) {
    return;
  }
  detailPrefetched = true;
  import('../views/DetailView.vue').catch(() => {
    detailPrefetched = false;
  });
}
