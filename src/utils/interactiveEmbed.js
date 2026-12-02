const CONTAINER_TAG_RE = /^<(div|section|article|figure|main)(?=[\s/>])/i;
const CANVAS_TAG_RE = /^<canvas(?=[\s/>])/i;
const STYLE_TAG_RE = /^<style(?=[\s/>])/i;
const SCRIPT_TAG_RE = /^<script(?=[\s/>])/i;
const HAS_CANVAS_OR_SCRIPT_RE = /<(?:canvas|script)(?=[\s/>])/i;

let bridgeInitialized = false;
let themeObserver = null;

function isDocumentDark() {
  if (typeof document === 'undefined') {
    return false;
  }
  const de = document.documentElement;
  if (de.classList.contains('dark') || de.dataset.theme === 'dark') {
    return true;
  }
  if (de.classList.contains('light') || de.dataset.theme === 'light') {
    return false;
  }
  return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function escapeAttr(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function findTagClose(src, startPos, maxPos) {
  let quote = 0;
  for (let i = startPos; i < maxPos; i++) {
    const ch = src.charCodeAt(i);
    if (quote) {
      if (ch === quote) {
        quote = 0;
      }
    } else if (ch === 0x22 /* " */ || ch === 0x27 /* ' */) {
      quote = ch;
    } else if (ch === 0x3e /* > */) {
      return i;
    }
  }
  return -1;
}

function consumeRawTag(src, startPos, maxPos, tagName) {
  const openEnd = findTagClose(src, startPos, maxPos);
  if (openEnd === -1) {
    return -1;
  }
  if (src.charCodeAt(openEnd - 1) === 0x2f /* / */) {
    return openEnd + 1;
  }
  const closeRe = new RegExp(`</${tagName}\\s*>`, 'gi');
  closeRe.lastIndex = openEnd + 1;
  const match = closeRe.exec(src);
  if (!match || match.index + match[0].length > maxPos) {
    return -1;
  }
  return match.index + match[0].length;
}

function findBalancedTagEnd(src, startPos, maxPos, tagName) {
  const openRe = new RegExp(`^<${tagName}(?=[\\s/>])`, 'i');
  const closeRe = new RegExp(`^</${tagName}\\s*>`, 'i');

  let i = startPos;
  let depth = 0;
  let opened = false;

  while (i < maxPos) {
    const lt = src.indexOf('<', i);
    if (lt === -1 || lt >= maxPos) {
      return -1;
    }
    i = lt;

    if (src.startsWith('<!--', i)) {
      const endComment = src.indexOf('-->', i + 4);
      if (endComment === -1 || endComment + 3 > maxPos) {
        return -1;
      }
      i = endComment + 3;
      continue;
    }

    const sliceHead = src.slice(i, Math.min(maxPos, i + 16));

    if (SCRIPT_TAG_RE.test(sliceHead)) {
      const afterScript = consumeRawTag(src, i, maxPos, 'script');
      if (afterScript === -1) {
        return -1;
      }
      i = afterScript;
      continue;
    }

    if (STYLE_TAG_RE.test(sliceHead)) {
      const afterStyle = consumeRawTag(src, i, maxPos, 'style');
      if (afterStyle === -1) {
        return -1;
      }
      i = afterStyle;
      continue;
    }

    if (openRe.test(sliceHead)) {
      const openEnd = findTagClose(src, i, maxPos);
      if (openEnd === -1) {
        return -1;
      }
      const isSelfClosing = src.charCodeAt(openEnd - 1) === 0x2f /* / */;
      if (!isSelfClosing) {
        depth++;
        opened = true;
      }
      i = openEnd + 1;
      if (isSelfClosing && !opened) {
        return i;
      }
      continue;
    }

    const closeMatch = closeRe.exec(sliceHead);
    if (closeMatch) {
      depth--;
      i += closeMatch[0].length;
      if (opened && depth === 0) {
        return i;
      }
      if (depth < 0) {
        return -1;
      }
      continue;
    }

    i++;
  }

  return -1;
}

function skipWhitespace(src, pos, maxPos) {
  let i = pos;
  while (i < maxPos) {
    const ch = src.charCodeAt(i);
    if (ch === 0x20 || ch === 0x09 || ch === 0x0a || ch === 0x0d) {
      i++;
    } else {
      break;
    }
  }
  return i;
}

function skipAtMostOneLineBreak(src, pos, maxPos) {
  let i = pos;
  let newlines = 0;
  while (i < maxPos) {
    const ch = src.charCodeAt(i);
    if (ch === 0x20 || ch === 0x09 || ch === 0x0d) {
      i++;
    } else if (ch === 0x0a) {
      newlines++;
      if (newlines > 1) {
        return -1;
      }
      i++;
    } else {
      break;
    }
  }
  return i;
}

function consumeTrailingAuxTags(src, startPos, maxPos) {
  let end = startPos;
  while (end < maxPos) {
    const nextPos = skipAtMostOneLineBreak(src, end, maxPos);
    if (nextPos === -1 || nextPos >= maxPos || src.charCodeAt(nextPos) !== 0x3c /* < */) {
      break;
    }
    const head = src.slice(nextPos, Math.min(maxPos, nextPos + 16));
    if (SCRIPT_TAG_RE.test(head)) {
      const after = consumeRawTag(src, nextPos, maxPos, 'script');
      if (after === -1) {
        break;
      }
      end = after;
    } else if (STYLE_TAG_RE.test(head)) {
      const after = consumeRawTag(src, nextPos, maxPos, 'style');
      if (after === -1) {
        break;
      }
      const afterStylePos = skipWhitespace(src, after, maxPos);
      const afterStyleHead = src.slice(afterStylePos, Math.min(maxPos, afterStylePos + 16));
      if (CONTAINER_TAG_RE.test(afterStyleHead) || CANVAS_TAG_RE.test(afterStyleHead)) {
        break;
      }
      end = after;
    } else {
      break;
    }
  }
  return end;
}

function findEmbedEnd(src, startPos, maxPos) {
  let cursor = startPos;

  // Optional leading <style> blocks directly preceding a canvas/container widget
  let hasLeadingStyle = false;
  while (cursor < maxPos) {
    const head = src.slice(cursor, Math.min(maxPos, cursor + 16));
    if (!STYLE_TAG_RE.test(head)) {
      break;
    }
    const afterStyle = consumeRawTag(src, cursor, maxPos, 'style');
    if (afterStyle === -1) {
      return -1;
    }
    hasLeadingStyle = true;
    cursor = skipWhitespace(src, afterStyle, maxPos);
  }

  if (cursor >= maxPos || src.charCodeAt(cursor) !== 0x3c /* < */) {
    return -1;
  }

  const head = src.slice(cursor, Math.min(maxPos, cursor + 16));
  let mainEnd = -1;
  let isCanvasRoot = false;

  const containerMatch = CONTAINER_TAG_RE.exec(head);
  if (containerMatch) {
    mainEnd = findBalancedTagEnd(src, cursor, maxPos, containerMatch[1].toLowerCase());
  } else if (CANVAS_TAG_RE.test(head)) {
    isCanvasRoot = true;
    mainEnd = findBalancedTagEnd(src, cursor, maxPos, 'canvas');
  } else {
    return -1;
  }

  if (mainEnd === -1) {
    return -1;
  }

  const fullEnd = consumeTrailingAuxTags(src, mainEnd, maxPos);
  const candidate = src.slice(startPos, fullEnd);

  if (!isCanvasRoot && !HAS_CANVAS_OR_SCRIPT_RE.test(candidate)) {
    return -1;
  }
  if (hasLeadingStyle && !HAS_CANVAS_OR_SCRIPT_RE.test(candidate)) {
    return -1;
  }

  return fullEnd;
}

export function buildInteractiveSrcdoc(rawHtml) {
  return `<!DOCTYPE html>
<html class="light" data-theme="light">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<style data-jb-base="1">
:root {
  color-scheme: light;
}
html.dark {
  color-scheme: dark;
}
html.light {
  color-scheme: light;
}
html, body {
  margin: 0;
  padding: 0;
  background: transparent;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
#jb-embed-root {
  display: flow-root;
  width: 100%;
  box-sizing: border-box;
  visibility: hidden;
}
html.jb-ready #jb-embed-root {
  visibility: visible;
}
#jb-embed-root > :first-child,
#jb-embed-root > style + * {
  margin-top: 0 !important;
}
#jb-embed-root > :last-child {
  margin-bottom: 0 !important;
}
</style>
<script data-jb-bootstrap="1">
(function() {
  var currentDark = false;
  var mqlRegistry = [];
  var nativeMatchMedia = window.matchMedia ? window.matchMedia.bind(window) : null;

  function parseSchemeQuery(query) {
    if (typeof query !== 'string') return null;
    if (/prefers-color-scheme\\s*:\\s*dark/i.test(query)) return 'dark';
    if (/prefers-color-scheme\\s*:\\s*light/i.test(query)) return 'light';
    return null;
  }

  function createSchemeMql(query, scheme) {
    var listeners = [];
    var mql = {
      media: query,
      get matches() {
        return scheme === 'dark' ? currentDark : !currentDark;
      },
      onchange: null,
      addEventListener: function(type, fn) {
        if (type === 'change' && typeof fn === 'function' && listeners.indexOf(fn) === -1) {
          listeners.push(fn);
        }
      },
      removeEventListener: function(type, fn) {
        if (type === 'change') {
          var idx = listeners.indexOf(fn);
          if (idx !== -1) listeners.splice(idx, 1);
        }
      },
      addListener: function(fn) { this.addEventListener('change', fn); },
      removeListener: function(fn) { this.removeEventListener('change', fn); },
      dispatchEvent: function() { return true; },
      _notify: function() {
        var ev = { matches: this.matches, media: query };
        if (typeof this.onchange === 'function') {
          try { this.onchange(ev); } catch (e) {}
        }
        listeners.slice().forEach(function(fn) {
          try { fn(ev); } catch (e) {}
        });
      }
    };
    mqlRegistry.push(mql);
    return mql;
  }

  window.matchMedia = function(query) {
    var scheme = parseSchemeQuery(query);
    if (scheme) return createSchemeMql(query, scheme);
    return nativeMatchMedia ? nativeMatchMedia(query) : {
      media: query,
      matches: false,
      addEventListener: function() {},
      removeEventListener: function() {},
      addListener: function() {},
      removeListener: function() {}
    };
  };

  function syncMediaRules(dark) {
    var sheets = document.styleSheets;
    for (var i = 0; i < sheets.length; i++) {
      var sheet = sheets[i];
      if (sheet.ownerNode && sheet.ownerNode.getAttribute && sheet.ownerNode.getAttribute('data-jb-base')) {
        continue;
      }
      var rules;
      try { rules = sheet.cssRules; } catch (e) { continue; }
      if (!rules) continue;
      for (var j = 0; j < rules.length; j++) {
        var rule = rules[j];
        if (rule.type === CSSRule.MEDIA_RULE && rule.media) {
          if (!rule.__jbScheme) {
            var text = rule.conditionText || rule.media.mediaText || '';
            if (/prefers-color-scheme\\s*:\\s*dark/i.test(text)) rule.__jbScheme = 'dark';
            else if (/prefers-color-scheme\\s*:\\s*light/i.test(text)) rule.__jbScheme = 'light';
          }
          if (rule.__jbScheme === 'dark') {
            rule.media.mediaText = dark ? 'all' : 'not all';
          } else if (rule.__jbScheme === 'light') {
            rule.media.mediaText = dark ? 'not all' : 'all';
          }
        }
      }
    }
  }

  function applyTheme(dark) {
    var nextDark = !!dark;
    var changed = currentDark !== nextDark;
    currentDark = nextDark;
    var de = document.documentElement;
    de.classList.toggle('dark', currentDark);
    de.classList.toggle('light', !currentDark);
    de.dataset.theme = currentDark ? 'dark' : 'light';
    syncMediaRules(currentDark);
    if (changed) {
      mqlRegistry.forEach(function(mql) { mql._notify(); });
      window.dispatchEvent(new Event('resize'));
    }
    de.classList.add('jb-ready');
  }

  window.__jbSyncTheme = function() {
    syncMediaRules(currentDark);
  };

  window.addEventListener('message', function(e) {
    if (e.source !== window.parent) return;
    if (e.data && e.data.type === 'jb-embed-theme') {
      applyTheme(e.data.dark);
    }
  });
})();
</script>
</head>
<body>
<div id="jb-embed-root">${rawHtml}</div>
<script data-jb-post="1">
(function() {
  if (window.__jbSyncTheme) window.__jbSyncTheme();
  var root = document.getElementById('jb-embed-root');
  var lastH = 0;

  function reportHeight() {
    if (!root) return;
    var rectH = root.getBoundingClientRect().height;
    var h = Math.ceil(Math.max(root.scrollHeight, rectH));
    if (h > 0 && h !== lastH) {
      lastH = h;
      window.parent.postMessage({ type: 'jb-embed-resize', height: h }, '*');
    }
  }

  window.parent.postMessage({ type: 'jb-embed-ready' }, '*');
  reportHeight();
  setTimeout(function() { document.documentElement.classList.add('jb-ready'); }, 80);

  if (typeof ResizeObserver !== 'undefined' && root) {
    var ro = new ResizeObserver(reportHeight);
    ro.observe(root);
  }
  window.addEventListener('load', reportHeight);
  window.addEventListener('resize', reportHeight);
  setTimeout(reportHeight, 50);
  setTimeout(reportHeight, 250);
})();
</script>
</body>
</html>`;
}

export function interactiveEmbedPlugin(md) {
  md.block.ruler.before(
    'html_block',
    'jb_interactive_embed',
    (state, startLine, endLine, silent) => {
      if (state.parentType === 'blockquote') {
        return false;
      }
      if (state.sCount[startLine] - state.blkIndent >= 4) {
        return false;
      }

      const pos = state.bMarks[startLine] + state.tShift[startLine];
      if (state.src.charCodeAt(pos) !== 0x3c /* < */) {
        return false;
      }

      const lineHead = state.src.slice(pos, Math.min(state.eMarks[startLine], pos + 16));
      if (
        !CONTAINER_TAG_RE.test(lineHead) &&
        !CANVAS_TAG_RE.test(lineHead) &&
        !STYLE_TAG_RE.test(lineHead)
      ) {
        return false;
      }

      const maxPos = state.eMarks[endLine - 1];
      const blockEnd = findEmbedEnd(state.src, pos, maxPos);
      if (blockEnd === -1) {
        return false;
      }

      let nextLine = startLine;
      while (nextLine < endLine && blockEnd > state.eMarks[nextLine]) {
        nextLine++;
      }
      if (nextLine >= endLine) {
        return false;
      }

      const trailing = state.src.slice(blockEnd, state.eMarks[nextLine]).trim();
      if (trailing.length > 0) {
        return false;
      }

      if (silent) {
        return true;
      }

      const rawHtml = state.src.slice(pos, blockEnd);
      state.line = nextLine + 1;

      const token = state.push('jb_interactive_embed', '', 0);
      token.map = [startLine, state.line];
      token.content = rawHtml;
      return true;
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] }
  );

  md.renderer.rules.jb_interactive_embed = (tokens, idx) => {
    const token = tokens[idx];
    const srcdoc = buildInteractiveSrcdoc(token.content);
    const dataLine = token.map ? ` data-line="${token.map[0]}"` : '';
    return `<div class="jb-canvas-embed"${dataLine}><iframe class="jb-canvas-embed-frame" sandbox="allow-scripts" scrolling="no" frameborder="0" srcdoc="${escapeAttr(srcdoc)}"></iframe></div>\n`;
  };
}

function broadcastTheme() {
  if (typeof document === 'undefined') {
    return;
  }
  const dark = isDocumentDark();
  const frames = document.querySelectorAll('iframe.jb-canvas-embed-frame');
  frames.forEach((frame) => {
    try {
      frame.contentWindow?.postMessage({ type: 'jb-embed-theme', dark }, '*');
    } catch {
      // Ignore detached frames
    }
  });
}

export function initInteractiveEmbedBridge() {
  if (bridgeInitialized || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  bridgeInitialized = true;

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data !== 'object') {
      return;
    }
    if (data.type !== 'jb-embed-resize' && data.type !== 'jb-embed-ready') {
      return;
    }

    const frames = document.querySelectorAll('iframe.jb-canvas-embed-frame');
    for (const frame of frames) {
      if (frame.contentWindow === event.source) {
        if (data.type === 'jb-embed-ready') {
          try {
            frame.contentWindow.postMessage(
              { type: 'jb-embed-theme', dark: isDocumentDark() },
              '*'
            );
          } catch {
            // Ignore detached frames
          }
        } else if (data.type === 'jb-embed-resize' && typeof data.height === 'number') {
          const clamped = Math.max(40, Math.min(4000, Math.ceil(data.height)));
          if (frame.style.height !== `${clamped}px`) {
            frame.style.height = `${clamped}px`;
          }
        }
        break;
      }
    }
  });

  if (typeof MutationObserver !== 'undefined') {
    themeObserver = new MutationObserver(() => {
      broadcastTheme();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme']
    });
  }

  if (window.matchMedia) {
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', broadcastTheme);
    } else if (typeof mql.addListener === 'function') {
      mql.addListener(broadcastTheme);
    }
  }
}
