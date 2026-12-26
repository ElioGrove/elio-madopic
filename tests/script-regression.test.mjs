import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const source = readFileSync(resolve(root, 'script.js'), 'utf8');

function createElement(overrides = {}) {
  const attributes = new Map();
  return {
    value: '',
    selectionStart: 0,
    selectionEnd: 0,
    scrollHeight: 0,
    scrollTop: 0,
    dataset: {},
    style: {
      setProperty() {},
    },
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() { return false; },
    },
    addEventListener() {},
    removeEventListener() {},
    append() {},
    appendChild() {},
    removeChild() {},
    remove() {},
    focus() {},
    click() {},
    setSelectionRange(start, end) {
      this.selectionStart = start;
      this.selectionEnd = end;
    },
    setAttribute(name, value) { attributes.set(name, String(value)); },
    getAttribute(name) { return attributes.get(name) ?? null; },
    hasAttribute(name) { return attributes.has(name); },
    removeAttribute(name) { attributes.delete(name); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    get offsetWidth() { return Number.parseFloat(this.style.width) || 640; },
    getBoundingClientRect() {
      const width = Number.parseFloat(this.style.width) || 640;
      const height = Number.parseFloat(this.style.height) || 600;
      return { width, height, top: 0, left: 0, bottom: height, right: width };
    },
    cloneNode() { return createElement(); },
    ...overrides,
  };
}

const elements = new Map();
const getElement = (id) => {
  if (!elements.has(id)) elements.set(id, createElement({ id }));
  return elements.get(id);
};

const documentListeners = new Map();
const documentStub = {
  readyState: 'loading',
  title: 'Madopic Test',
  body: createElement(),
  documentElement: createElement(),
  addEventListener(type, listener) {
    if (!documentListeners.has(type)) documentListeners.set(type, []);
    documentListeners.get(type).push(listener);
  },
  querySelector() { return createElement(); },
  querySelectorAll() { return []; },
  getElementById: getElement,
  createElement() { return createElement(); },
};

const windowStub = {
  location: {
    href: 'https://madopic.test/',
    origin: 'https://madopic.test',
    search: '',
  },
  devicePixelRatio: 1,
  addEventListener() {},
};

const context = vm.createContext({
  console: { log() {}, warn() {}, error() {} },
  document: documentStub,
  window: windowStub,
  localStorage: { getItem() { return null; }, setItem() {} },
  getComputedStyle() {
    return {
      padding: '0px',
      paddingTop: '0px',
      paddingBottom: '0px',
      background: '',
      backdropFilter: 'none',
      webkitBackdropFilter: 'none',
    };
  },
  requestAnimationFrame(callback) { callback(); },
  cancelAnimationFrame() {},
  setTimeout,
  clearTimeout,
  URL,
  URLSearchParams,
  Map,
  Set,
  WeakMap,
  Promise,
  Math,
  Date,
  JSON,
  RegExp,
  String,
  Number,
  Array,
  Object,
  Error,
  TypeError,
  encodeURIComponent,
  decodeURIComponent,
});

vm.runInContext(source, context, { filename: 'script.js' });
const run = (code) => vm.runInContext(code, context);
const originalUpdatePreview = run('updatePreview');
const originalUpdateLineNumbers = run('updateLineNumbers');
{
  const input = run('markdownInput');
  const originalListener = input.addEventListener;
  const originalHandler = run('handleImageFile');
  let drop;
  const inserted = [];
  input.addEventListener = (type, fn) => { if (type === 'drop') drop = fn; };
  context.handleImageFile = async file => { inserted.push(file.name); };
  run('setupDragDropImage()');
  const files = [{ type: 'image/png', name: 'a' }, { type: 'text/plain' }, { type: 'image/jpeg', name: 'b' }];
  const work = drop({ preventDefault() {}, stopPropagation() {}, dataTransfer: { files } });
  files.length = 0;
  await work;
  assert.deepEqual(inserted, ['a', 'b'], 'drop must snapshot files before awaiting the first image');
  input.addEventListener = originalListener;
  context.handleImageFile = originalHandler;
}

assert.equal(
  run('backgroundPresets.gradient1'),
  'linear-gradient(135deg, #A755F7 0%, #7275F2 50%, #6C23AA 100%)',
  'the default purple gradient must preserve the reference image color progression',
);

assert.equal(
  run('mathRenderer.preprocessMath("$F = ma$")'),
  '$F = ma$',
  'existing inline math must remain inline',
);

assert.equal(
  run('mathRenderer.preprocessMath("```js\\nconst π = 3;\\n```")'),
  '```js\nconst π = 3;\n```',
  'fenced code must not be rewritten by math shortcuts',
);

assert.equal(
  run('mathRenderer.preprocessMath("公式 F = ma")'),
  '公式 $F=ma$',
  'plain-text formula shortcuts must remain supported',
);

run(`
  updatePreview = () => Promise.resolve();
  updateLineNumbers = () => {};
  undoRedoManager.history = [];
  undoRedoManager.index = -1;
  markdownInput.value = '清空前的内容';
  undoRedoManager.push(markdownInput.value);
  handleToolbarAction('clear');
`);
assert.equal(run('markdownInput.value'), '', 'clear must still empty the editor');
assert.equal(
  run('undoRedoManager.undo()'),
  '清空前的内容',
  'undo after clear must restore the immediately previous content',
);

run(`
  undoRedoManager.history = [];
  undoRedoManager.index = -1;
  markdownInput.value = 'plain';
  markdownInput.selectionStart = 0;
  markdownInput.selectionEnd = 5;
  undoRedoManager.push(markdownInput.value);
  handleToolbarAction('bold');
`);
assert.equal(run('markdownInput.value'), '**plain**', 'toolbar formatting must keep its current output');
assert.equal(
  run('undoRedoManager.undo()'),
  'plain',
  'undo after toolbar formatting must restore the immediately previous content',
);

run(`
  undoRedoManager.history = [];
  undoRedoManager.index = -1;
  undoRedoManager.push('same');
  undoRedoManager.push('same');
`);
assert.equal(
  run('undoRedoManager.history.length'),
  1,
  'adjacent duplicate states must not create no-op undo steps',
);

const imageDataUrl = 'data:image/png;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
run(`
  undoRedoManager.history = [];
  undoRedoManager.index = -1;
  markdownInput.value = '';
  markdownInput.selectionStart = 0;
  markdownInput.selectionEnd = 0;
  insertImageIntoMarkdown(${JSON.stringify(imageDataUrl)}, 'example.png');
`);
const imageMarkdown = run('markdownInput.value');
assert.match(
  imageMarkdown,
  /madopic-image:\/\/[A-Za-z0-9_-]+/,
  'local images must use a stable draft-safe reference',
);
assert.equal(
  run(`replaceImageDataForPreview(${JSON.stringify(imageMarkdown)})`).includes(imageDataUrl),
  true,
  'stable local-image references must resolve from the in-memory store',
);
assert.match(source, /const ImagePersistence\s*=\s*\{/, 'an IndexedDB persistence adapter must exist');
assert.match(
  source,
  /await\s+ImagePersistence\.loadAll\(references\)[\s\S]*?restoreDraft\(\)/,
  'persisted images must load before the draft is restored',
);

run(`
  currentMode = 'xhs';
  markdownPoster.style.height = '';
  applyWidth(800);
`);
assert.equal(
  run('markdownPoster.style.height'),
  '1067px',
  'XHS height must be recalculated after width changes',
);

run(`
  currentMode = 'pyq';
  markdownPoster.style.height = '';
  applyWidth(800);
`);
assert.equal(
  run('markdownPoster.style.height'),
  '1734px',
  'PYQ height must be recalculated after width changes',
);

run(`markdownPoster.getBoundingClientRect = () => { throw new Error('Visual zoom must not size the poster'); };`);
for (const zoom of [25, 50, 75, 100, 125, 150, 175, 200]) {
  run(`currentZoom = ${zoom}; applyZoom();`);
  assert.equal(run('previewContent.style.transform'), zoom === 100 ? '' : `scale(${zoom / 100})`);
  assert.equal(run('zoomLevel.textContent'), `${zoom}%`);
  for (const [mode, ratio] of [['xhs', 4 / 3], ['pyq', 2796 / 1290]]) {
    for (const width of [480, 640, 800]) {
      run(`currentMode = '${mode}'; applyWidth(${width});`);
      assert.equal(run('markdownPoster.style.height'), `${Math.round(width * ratio)}px`, 'zoom must not change fixed poster ratios');
    }
  }
}
run('currentZoom = 145; zoomIn();');
assert.equal(run('currentZoom'), 150, 'button zoom after a pinch must respect its upper limit');
run('currentZoom = 60; zoomOut();');
assert.equal(run('currentZoom'), 50, 'button zoom after a pinch must respect its lower limit');
run("currentZoom = 100; applyZoom(); currentMode = 'free'; applyWidth(640);");

for (const url of ['javascript:alert(1)', 'java\nscript:alert(1)', 'vbscript:msgbox(1)', 'data:text/html,bad']) {
  assert.equal(run(`isSafeUrl(${JSON.stringify(url)})`), false, `${url} must not be a clickable URL`);
}
for (const url of ['https://example.com', '/docs', '#section', 'mailto:hello@example.com']) {
  assert.equal(run(`isSafeUrl(${JSON.stringify(url)})`), true, `${url} must remain supported`);
}
assert.equal(run('isSafeUrl("data:image/png;base64,AAAA", "image")'), true);
assert.equal(run('isSafeUrl("data:text/html,bad", "image")'), false);
assert.equal(
  run('sanitizeHTML("<img src=x onerror=alert(1)>")'),
  '&lt;img src=x onerror=alert(1)&gt;',
  'missing sanitizer must fall back to escaped text',
);

context.localStorage.getItem = (key) => key === 'madopic_draft' ? '' : null;
run(`markdownInput.value = 'Default content'; restoreDraft();`);
assert.equal(run('markdownInput.value'), '', 'a saved empty draft must survive refresh');

context.localStorage.getItem = (key) => key === 'madopic_settings'
  ? JSON.stringify({fontSize: 1e100, padding: -1e100, width: 1e100}) : null;
run('restoreDraft()');
assert.equal(run('currentFontSize'), 22);
assert.equal(run('currentPadding'), 8);
assert.equal(run('currentWidth'), 800, 'corrupt settings must not request unbounded export dimensions');

context.localStorage.getItem = (key) => key === 'madopic_settings'
  ? JSON.stringify({background: 'custom', customBackground: {colorStart: '#123456', colorEnd: '#abcdef', direction: '90deg'}}) : null;
run('restoreDraft()');
assert.equal(run('markdownPoster.style.background'), 'linear-gradient(90deg, #123456 0%, #abcdef 100%)');
context.localStorage.getItem = (key) => key === 'madopic_settings'
  ? JSON.stringify({background: 'custom', customBackground: {colorStart: 'url(https://evil.test)', colorEnd: '#abcdef', direction: '999deg'}}) : null;
run('restoreDraft()');
assert.equal(run('markdownPoster.style.background'), 'linear-gradient(90deg, #123456 0%, #abcdef 100%)', 'invalid saved gradients must not inject arbitrary CSS');

const appendedScripts = [];
documentStub.head = { appendChild(script) { appendedScripts.push(script); } };
const firstLoad = run('loadScript("https://example.com/test.js")');
const secondLoad = run('loadScript("https://example.com/test.js")');
assert.equal(appendedScripts.length, 1, 'concurrent library requests must share one script tag');
appendedScripts[0].onload();
await Promise.all([firstLoad, secondLoad]);
await run('loadScript("https://example.com/test.js")');
assert.equal(appendedScripts.length, 1, 'loaded libraries must not be downloaded again');

const failedLoad = run('loadScript("https://example.com/retry.js")');
appendedScripts[1].onerror();
await assert.rejects(failedLoad, /Unable to load script/);
const retryLoad = run('loadScript("https://example.com/retry.js")');
assert.equal(appendedScripts.length, 3, 'failed library loads must be retryable');
appendedScripts[2].onload();
await retryLoad;

context.cornerReads = [];
const opaqueResult = run(`trimTransparentEdges({
  width: 4000, height: 6000,
  getContext() {
    return { getImageData(x, y, width, height) {
      cornerReads.push({ x, y, width, height });
      return { data: [0, 0, 0, 255] };
    } };
  }
})`);
assert.equal(opaqueResult, null, 'opaque poster edges must remain intact');
assert.equal(context.cornerReads.length, 4);
assert.ok(context.cornerReads.every(read => read.width === 1 && read.height === 1), 'opaque posters must not allocate a full RGBA pixel buffer');

// ===== P0 Security: sanitizeEChartsConfig regression tests =====
const echartsConfig = JSON.parse(JSON.stringify({
  tooltip: [
    {
      trigger: 'axis',
      formatter: '<img src=x onerror=alert(1)>{b}',
      extraCssText: 'position:fixed;inset:0;z-index:999999;background:red',
      axisPointer: {
        label: {
          formatter: '<svg onload=alert(1)>{value}',
        },
      },
    },
    {
      trigger: 'item',
      formatter: '<script>alert(2)</script>{a}',
      extraCssText: 'background:url(https://evil.test/leak)',
    },
  ],
  xAxis: [
    {
      type: 'category',
      axisPointer: {
        label: {
          formatter: '<img src=x onerror=alert(3)>',
        },
      },
    },
  ],
  yAxis: {
    type: 'value',
    axisPointer: {
      label: {
        formatter: '<iframe srcdoc="x"></iframe>',
      },
    },
  },
  series: [
    {
      type: 'bar',
      tooltip: {
        formatter: '<img src=x onerror=alert(4)>',
        extraCssText: 'pointer-events:auto;position:fixed',
      },
      data: [
        {
          value: 42,
          tooltip: {
            formatter: '<script>alert(5)</script>',
            extraCssText: 'opacity:0',
          },
        },
      ],
    },
  ],
}));
context.__testEChartsConfig = echartsConfig;
run('sanitizeEChartsConfig(__testEChartsConfig)');
assert.ok(!echartsConfig.tooltip[0].formatter.includes('<img'), 'array tooltip[0].formatter must be sanitized');
assert.ok(!echartsConfig.tooltip[1].formatter.includes('<script'), 'array tooltip[1].formatter must be sanitized');
assert.equal(Object.hasOwn(echartsConfig.tooltip[0], 'extraCssText'), false, 'array tooltip[0].extraCssText must be stripped');
assert.equal(Object.hasOwn(echartsConfig.tooltip[1], 'extraCssText'), false, 'array tooltip[1].extraCssText must be stripped');
assert.ok(!echartsConfig.tooltip[0].axisPointer.label.formatter.includes('<svg'), 'tooltip.axisPointer.label.formatter must be sanitized');
assert.ok(!echartsConfig.xAxis[0].axisPointer.label.formatter.includes('<img'), 'xAxis array axisPointer.label.formatter must be sanitized');
assert.ok(!echartsConfig.yAxis.axisPointer.label.formatter.includes('<iframe'), 'yAxis axisPointer.label.formatter must be sanitized');
assert.ok(!echartsConfig.series[0].tooltip.formatter.includes('<img'), 'nested series[i].tooltip.formatter must be sanitized');
assert.equal(Object.hasOwn(echartsConfig.series[0].tooltip, 'extraCssText'), false, 'nested series[i].tooltip.extraCssText must be stripped');
assert.ok(!echartsConfig.series[0].data[0].tooltip.formatter.includes('<script'), 'nested series data tooltip.formatter must be sanitized');
assert.equal(Object.hasOwn(echartsConfig.series[0].data[0].tooltip, 'extraCssText'), false, 'nested series data tooltip.extraCssText must be stripped');

const objectTooltipConfig = {
  tooltip: {
    formatter: '<img src=x onerror=alert(1)>{b}',
    extraCssText: 'position:fixed;top:0;left:0',
  },
};
context.__testObjectTooltipConfig = objectTooltipConfig;
run('sanitizeEChartsConfig(__testObjectTooltipConfig)');
assert.ok(!objectTooltipConfig.tooltip.formatter.includes('<img'), 'object tooltip.formatter must be sanitized');
assert.equal(Object.hasOwn(objectTooltipConfig.tooltip, 'extraCssText'), false, 'object tooltip.extraCssText must be stripped');

// ===== P1 Core Bugs: line numbers scroll sync =====
context.updateLineNumbers = originalUpdateLineNumbers;
run(`
  lineNumbersEl.style.height = '';
  markdownInput.value = 'line1\\nline2\\nline3\\nline4';
  markdownInput.scrollHeight = 1600;
  markdownInput.scrollTop = 320;
  updateLineNumbers();
`);
assert.equal(run('lineNumbersEl.textContent'), '1\n2\n3\n4', 'line numbers must match line count');
assert.equal(run('lineNumbersEl.style.height'), '', 'line numbers must not override container height with scrollHeight');
assert.equal(run('lineNumbersEl.scrollTop'), 320, 'line numbers must sync scrollTop with editor');

// ===== P1 Core Bugs: Cmd/Ctrl+Shift+Z case-insensitivity & line numbers sync =====
run(`
  undoRedoManager.history = [];
  undoRedoManager.index = -1;
  markdownInput.value = 'one';
  undoRedoManager.push('one');
  markdownInput.value = 'one\\ntwo\\nthree';
  undoRedoManager.push('one\\ntwo\\nthree');
  updateLineNumbers();
`);
const keydownListeners = documentListeners.get('keydown') || [];
assert.ok(keydownListeners.length > 0, 'undo/redo keydown listener must be registered');
for (const listener of keydownListeners) {
  listener({
    metaKey: true,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    key: 'z',
    target: run('markdownInput'),
    preventDefault() {},
  });
}
assert.equal(run('markdownInput.value'), 'one', 'Cmd+Z must undo');
assert.equal(run('lineNumbersEl.textContent'), '1', 'undo must immediately sync line numbers');
for (const listener of keydownListeners) {
  listener({
    metaKey: true,
    ctrlKey: false,
    shiftKey: true,
    altKey: false,
    key: 'Z',
    target: run('markdownInput'),
    preventDefault() {},
  });
}
assert.equal(run('markdownInput.value'), 'one\ntwo\nthree', 'Cmd+Shift+Z (uppercase Z) must redo');
assert.equal(run('lineNumbersEl.textContent'), '1\n2\n3', 'redo must immediately sync line numbers');

// ===== P1 Core Bugs: renderPreview A -> B -> A async race =====
context.updatePreview = originalUpdatePreview;
context.marked = { parse: (md) => `<p>${md}</p>` };
context.Prism = undefined;
run(`
  hasInitialPreviewRendered = false;
  lastRenderedMarkdown = '';
  pendingPreviewMarkdown = null;
  previewRenderPromise = null;
  posterContent.innerHTML = '';
  markdownInput.value = 'Doc A';
`);
await run('updatePreview()');
assert.equal(run('lastRenderedMarkdown'), 'Doc A');
assert.equal(run('posterContent.innerHTML'), '&lt;p&gt;Doc A&lt;/p&gt;');

let releaseDiagramB;
let diagramBStarted;
const diagramBStartedPromise = new Promise((resolve) => { diagramBStarted = resolve; });
const originalRenderDiagrams = run('diagramRenderer.renderDiagrams');
context.__raceRenderDiagrams = async () => {
  if (run('posterContent.innerHTML').includes('Doc B')) {
    diagramBStarted();
    await new Promise((resolve) => { releaseDiagramB = resolve; });
  }
};
run('diagramRenderer.renderDiagrams = __raceRenderDiagrams;');
try {
  run("markdownInput.value = 'Doc B';");
  const renderB = run('updatePreview()');
  await diagramBStartedPromise;
  // Switch back to Doc A while Doc B is in-flight after mutating posterContent.innerHTML
  run("markdownInput.value = 'Doc A';");
  const renderA = run('updatePreview()');
  releaseDiagramB();
  await Promise.all([renderB, renderA]);
  assert.equal(run('lastRenderedMarkdown'), 'Doc A', 'A -> B -> A must finish with A cached');
  assert.equal(run('posterContent.innerHTML'), '&lt;p&gt;Doc A&lt;/p&gt;', 'A -> B -> A must re-render A instead of stalling on partial B');
} finally {
  context.__originalRenderDiagrams = originalRenderDiagrams;
  run('diagramRenderer.renderDiagrams = __originalRenderDiagrams;');
}

// ===== P1 Export Fidelity & URL Safety =====
const standaloneHtml = run(`buildStandaloneHTML(
  {
    cloneNode() {
      return {
        style: {},
        querySelector() { return null; },
        outerHTML: '<div id="madopic-export-poster">ok</div>',
      };
    },
  },
  {
    localCss: { inline: 'body { color: #111; } </style><script>alert(1)</script>', href: '' },
    katexCss: { inline: '', href: 'https://cdn.jsdelivr.net/npm/katex@0.18.2/dist/katex.min.css' },
    prismCss: { inline: '.token.keyword { color: #cc99cd; } </STYLE>', href: '' },
  }
)`);
assert.ok(standaloneHtml.includes('.token.keyword'), 'exported HTML must include Prism highlight CSS');
assert.ok(!standaloneHtml.includes('</style><script>alert(1)</script>'), 'raw </style> in injected CSS must be escaped');
assert.ok(!standaloneHtml.includes('</STYLE>'), 'case-insensitive </STYLE> in injected CSS must be escaped');

for (const signedUrl of [
  'https://bucket.s3.amazonaws.com/a.png?X-Amz-Signature=deadbeef&X-Amz-Expires=300',
  'https://bucket.oss-cn-hangzhou.aliyuncs.com/a.png?OSSAccessKeyId=abc&Expires=123&Signature=xyz',
  'https://cdn.example.com/a.png?auth_key=123-0-0-abc',
  'https://cdn.example.com/a.png?token=secret123',
  'https://user:pass@cdn.example.com/private.png',
]) {
  assert.equal(run(`isSignedOrTokenizedUrl(new URL(${JSON.stringify(signedUrl)}))`), true, `${signedUrl} must be detected as signed/tokenized`);
  assert.equal(run(`shouldProxyImageUrl(new URL(${JSON.stringify(signedUrl)}))`), false, `${signedUrl} must never be forwarded to images.weserv.nl`);
}

for (const privateUrl of [
  'http://localhost:8080/a.png',
  'http://127.0.0.1/a.png',
  'http://192.168.1.25/a.png',
  'http://10.0.0.8/a.png',
  'http://172.16.0.5/a.png',
  'http://169.254.169.254/latest/meta-data/',
  'http://[::1]:3000/a.png',
  'http://[::ffff:127.0.0.1]/a.png',
  'http://intranet/logo.png',
  'http://printer.local/status.png',
]) {
  assert.equal(run(`shouldProxyImageUrl(new URL(${JSON.stringify(privateUrl)}))`), false, `${privateUrl} must not be forwarded to images.weserv.nl`);
}

assert.equal(run('isSignedOrTokenizedUrl(new URL("https://cdn.example.com/photo.jpg?w=800"))'), false, 'plain public image URL should not be flagged as signed');
assert.equal(run('shouldProxyImageUrl(new URL("https://cdn.example.com/photo.jpg?w=800"))'), true, 'plain public cross-origin image URL may use proxy fallback');

// Verify prepareImagesForExport leaves signed URL untouched and cache-busts regular public URL
const signedImg = createElement({
  src: 'https://bucket.s3.amazonaws.com/a.png?X-Amz-Signature=deadbeef&Expires=300',
  complete: false,
  naturalWidth: 0,
  addEventListener(event, fn) {
    if (event === 'load') this._onLoad = fn;
  },
});
const publicImg = createElement({
  src: 'https://cdn.example.com/photo.jpg?w=800',
  complete: false,
  naturalWidth: 0,
  addEventListener(event, fn) {
    if (event === 'load') this._onLoad = fn;
  },
});
context.__testImgRoot = {
  querySelectorAll() { return [signedImg, publicImg]; },
};
const prepPromise = run('prepareImagesForExport(__testImgRoot)');
signedImg._onLoad?.();
publicImg._onLoad?.();
await prepPromise;
assert.equal(
  signedImg.src,
  'https://bucket.s3.amazonaws.com/a.png?X-Amz-Signature=deadbeef&Expires=300',
  'prepareImagesForExport must not append madopic_cache_bust to signed URLs',
);
assert.ok(
  publicImg.src.includes('madopic_cache_bust='),
  'prepareImagesForExport should still cache-bust unsigned public URLs',
);

// Verify tryProxyImage end-to-end behavior
const lanImg = createElement({ src: 'http://192.168.1.50/secret.png' });
context.__testLanImg = lanImg;
await run('tryProxyImage(__testLanImg)');
assert.equal(lanImg.src, 'http://192.168.1.50/secret.png', 'tryProxyImage must not proxy LAN IPs');
assert.equal(lanImg.dataset.madopicProxied, undefined);

const tokenImg = createElement({ src: 'https://cdn.example.com/file.png?token=abc123' });
context.__testTokenImg = tokenImg;
await run('tryProxyImage(__testTokenImg)');
assert.equal(tokenImg.src, 'https://cdn.example.com/file.png?token=abc123', 'tryProxyImage must not proxy tokenized URLs');
assert.equal(tokenImg.dataset.madopicProxied, undefined);

const proxiedPublicImg = createElement({
  src: 'https://cdn.example.com/public.png',
  addEventListener(event, fn) {
    if (event === 'load') this._onLoad = fn;
  },
});
context.__testProxiedPublicImg = proxiedPublicImg;
const proxyPromise = run('tryProxyImage(__testProxiedPublicImg)');
proxiedPublicImg._onLoad?.();
await proxyPromise;
assert.ok(
  proxiedPublicImg.src.startsWith('https://images.weserv.nl/?url='),
  'tryProxyImage should proxy eligible cross-origin public URLs',
);

// ===== Regression: prepareImagesForExport handles already-loaded cross-origin & blob images =====
const loadedPublicImg = createElement({
  src: 'https://pic4.zhimg.com/v2-demo.jpg',
  complete: true,
  naturalWidth: 800,
  addEventListener(event, fn) {
    if (event === 'load') this._onLoad = fn;
    if (event === 'error') this._onError = fn;
  },
});
let signedSrcRemoved = false;
const loadedSignedImg = createElement({
  src: 'https://bucket.s3.amazonaws.com/private.png?X-Amz-Signature=deadbeef&Expires=300',
  complete: true,
  naturalWidth: 400,
  removeAttribute(name) {
    if (name === 'src') signedSrcRemoved = true;
  },
  addEventListener(event, fn) {
    if (event === 'load') this._onLoad = fn;
  },
});
const loadedSameOriginImg = createElement({
  src: 'https://madopic.test/assets/logo.png',
  complete: true,
  naturalWidth: 120,
});
const loadedDataImg = createElement({
  src: 'data:image/png;base64,AAAA',
  complete: true,
  naturalWidth: 10,
});
let blobConverted = false;
const loadedBlobImg = createElement({
  src: 'blob:https://madopic.test/1234',
  complete: true,
  naturalWidth: 100,
  addEventListener(event, fn) {
    if (event === 'load') this._onLoad = fn;
  },
});
context.XMLHttpRequest = class {
  open(method, url) { this.url = url; }
  send() {
    this.status = 200;
    this.response = { fakeBlob: true };
    this.onload?.();
  }
};
context.FileReader = class {
  readAsDataURL() {
    blobConverted = true;
    this.result = 'data:image/png;base64,CONVERTED';
    this.onload?.();
    loadedBlobImg._onLoad?.();
  }
};
context.__testLoadedImgRoot = {
  querySelectorAll() {
    return [loadedPublicImg, loadedSignedImg, loadedSameOriginImg, loadedDataImg, loadedBlobImg];
  },
};
const loadedPrepPromise = run('prepareImagesForExport(__testLoadedImgRoot)');
assert.ok(loadedPublicImg.src.includes('madopic_cache_bust='), 'already-loaded cross-origin image must still reload with cache-bust in CORS mode');
loadedPublicImg._onError?.();
loadedPublicImg._onLoad?.();
loadedSignedImg._onLoad?.();
await loadedPrepPromise;
assert.ok(loadedPublicImg.src.startsWith('https://images.weserv.nl/?url='), 'failed CORS reload on already-loaded cross-origin image must fall back to proxy');
assert.ok(!loadedPublicImg.src.includes('madopic_cache_bust'), 'proxy fallback must strip synthetic cache-bust parameter');
assert.equal(signedSrcRemoved, true, 'already-loaded signed cross-origin image must reset src attribute to renegotiate CORS');
assert.equal(loadedSignedImg.src, 'https://bucket.s3.amazonaws.com/private.png?X-Amz-Signature=deadbeef&Expires=300', 'signed image URL must remain intact');
assert.equal(loadedSameOriginImg.src, 'https://madopic.test/assets/logo.png', 'same-origin image should use fast path untouched');
assert.equal(loadedDataImg.src, 'data:image/png;base64,AAAA', 'data: image should use fast path untouched');
assert.equal(blobConverted, true, 'already-loaded blob: image must be converted to dataURL');
assert.equal(loadedBlobImg.src, 'data:image/png;base64,CONVERTED', 'blob: image src must become converted dataURL');

// ===== Regression: autoSave() must not clobber storage before draftRestored =====
const savedMap = new Map([['madopic_draft', 'Saved user draft']]);
const originalSetItem = context.localStorage.setItem;
const originalGetItem = context.localStorage.getItem;
context.localStorage.setItem = (k, v) => savedMap.set(k, v);
context.localStorage.getItem = (k) => (savedMap.has(k) ? savedMap.get(k) : null);
run(`
  draftRestored = false;
  autoSave('Default HTML content');
`);
assert.equal(savedMap.get('madopic_draft'), 'Saved user draft', 'autoSave must no-op before draftRestored is true');
run(`
  draftRestored = true;
  autoSave('Updated user draft');
`);
assert.equal(savedMap.get('madopic_draft'), 'Updated user draft', 'autoSave must persist after draftRestored is true');
context.localStorage.setItem = originalSetItem;
context.localStorage.getItem = originalGetItem;

// ===== Regression: unguarded marked failure must not abort bootstrap or rendering =====
const savedMarked = context.marked;
context.marked = undefined;
assert.doesNotThrow(() => run('initializeApp()'), 'initializeApp must tolerate missing Marked CDN');
await run('renderPreview("# Test")');
assert.ok(run('posterContent.innerHTML').includes('Markdown 解析器未加载'), 'renderPreview must show error message when Marked is unavailable');
const missingMarkedCard = createElement();
context.__missingMarkedCard = missingMarkedCard;
await run('cardRenderer.renderCard(__missingMarkedCard, "**bold**", "info")');
assert.ok(missingMarkedCard.innerHTML.includes('Markdown 解析器未加载'), 'cardRenderer.renderCard must tolerate missing Marked');
context.marked = savedMarked;

// ===== Regression: restoreDraft() syncs .bg-preset active/aria-pressed state =====
const presetStates = ['gradient1', 'gradient2', 'gradient3'].map((bg) => {
  const classes = new Set(bg === 'gradient1' ? ['active'] : []);
  const el = createElement({
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      toggle(c, force) { if (force) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); },
    },
  });
  el.setAttribute('data-bg', bg);
  el.setAttribute('aria-pressed', bg === 'gradient1' ? 'true' : 'false');
  return el;
});
const origDocQueryAll = documentStub.querySelectorAll;
documentStub.querySelectorAll = (sel) => (sel === '.bg-preset' ? presetStates : origDocQueryAll.call(documentStub, sel));
context.localStorage.getItem = (key) => (key === 'madopic_settings' ? JSON.stringify({ background: 'gradient3' }) : null);
run('restoreDraft()');
assert.equal(presetStates[0].classList.contains('active'), false, 'gradient1 must not remain active after restoring gradient3');
assert.equal(presetStates[0].getAttribute('aria-pressed'), 'false', 'gradient1 aria-pressed must be false');
assert.equal(presetStates[2].classList.contains('active'), true, 'gradient3 must be marked active after restoreDraft');
assert.equal(presetStates[2].getAttribute('aria-pressed'), 'true', 'gradient3 aria-pressed must be true');
context.localStorage.getItem = (key) => (key === 'madopic_settings'
  ? JSON.stringify({ background: 'custom', customBackground: { colorStart: '#112233', colorEnd: '#445566', direction: '45deg' } })
  : null);
run('restoreDraft()');
assert.ok(presetStates.every((el) => !el.classList.contains('active') && el.getAttribute('aria-pressed') === 'false'), 'custom background must deactivate all presets');
documentStub.querySelectorAll = origDocQueryAll;
context.localStorage.getItem = originalGetItem;

// ===== Regression: math \(...\)/\[...\] protection & card fence protection =====
assert.equal(
  run('mathRenderer.preprocessMath("Inline \\\\( F = ma \\\\) and block \\\\[ α + β \\\\]")'),
  'Inline \\( F = ma \\) and block \\[ α + β \\]',
  '\\(...\\) and \\[...\\] math delimiters must be protected from shortcut rewriting',
);
const fencedCardMd = '```markdown\n:::card info\nexample\n:::\n```';
assert.equal(
  run(`cardRenderer.preprocessCards(${JSON.stringify(fencedCardMd)})`),
  fencedCardMd,
  ':::card inside fenced code block must not be rewritten',
);
const cardWithCodeMd = ':::card info\nUse `const x = "a";`\n:::';
const processedCardWithCode = run(`cardRenderer.preprocessCards(${JSON.stringify(cardWithCodeMd)})`);
assert.ok(processedCardWithCode.includes('class="card-container"'), 'real :::card with inline code must still be converted');
assert.ok(
  decodeURIComponent(processedCardWithCode.match(/data-card-content="([^"]+)"/)[1]).includes('`const x = "a";`'),
  'inline code inside real :::card must be preserved verbatim',
);
