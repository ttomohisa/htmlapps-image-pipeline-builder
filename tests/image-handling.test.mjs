import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { html, source } from './consumer-source.mjs';
import fs from 'node:fs';
import Pipeline from '../src/image-pipeline/image-pipeline.mjs';

const core = fs.readFileSync('src/core/node-editor-core.mjs', 'utf8').replace('export default NodeEditorCore;', '');

function consumer(functions, overrides = {}) {
  const controls = new Map();
  const ctx = vm.createContext({
    Pipeline, APP_CONFIG: { version: 'test' }, language: 'en', batchRunning: false, previewGeneration: 3,
    $(selector) {
      if (!controls.has(selector)) controls.set(selector, { dataset: {}, textContent: '' });
      return controls.get(selector);
    },
    ...overrides
  });
  const translations = html.slice(html.indexOf('const messages={'), html.indexOf('function setTextTranslations()'));
  vm.runInContext(core + '\nconst Core = globalThis.NodeEditorCore;\n' + translations + '\n' + functions.map(source).join('\n'), ctx);
  return ctx;
}

test('only JPEG composites the shared frame, and its preview sees the exact canvas encoded', async () => {
  const input = { width: 100, height: 80 };
  const calls = [];
  const painter = {
    fillRect(...rect) { calls.push(['fill', this.fillStyle, ...rect]); },
    drawImage(...args) { calls.push(['draw', ...args]); }
  };
  const temp = { getContext: () => painter };
  const ctx = consumer(['outputMime', 'encodeOutputFrame'], {
    document: { createElement: () => temp },
    canvasToBlob(canvas, type, quality) { calls.push(['encode', canvas, type, quality]); return 'blob'; },
    createPreviewSnapshot(canvas) { calls.push(['snapshot', canvas]); return 'preview'; }
  });
  const settings = Pipeline.normalizeOutputSettings({ format: 'jpeg', jpegBackground: '#049', quality: 90 });
  const encoded = await ctx.encodeOutputFrame(input, settings, 3);
  assert.equal(encoded.snapshot, 'preview');
  assert.deepEqual(calls, [
    ['fill', '#004499', 0, 0, 100, 80], ['draw', input, 0, 0],
    ['encode', temp, 'image/jpeg', 0.9], ['snapshot', temp]
  ]);
  assert.equal(temp.width, 1);
  assert.equal(temp.height, 1);
  calls.length = 0;
  for (const format of ['png', 'webp']) {
    const output = await ctx.encodeOutputFrame(input, { format, quality: 1 }, 2);
    assert.equal(output.snapshot, null);
  }
  assert.deepEqual(calls, [['encode', input, 'image/png', 1], ['encode', input, 'image/webp', 1]]);
  assert.deepEqual(input, { width: 100, height: 80 });
  ctx.canvasToBlob = async () => { throw Error('encode failed'); };
  await assert.rejects(ctx.encodeOutputFrame(input, settings), /encode failed/);
  assert.equal(temp.width, 1);
  painter.drawImage = () => { throw Error('draw failed'); };
  await assert.rejects(ctx.encodeOutputFrame(input, settings), /draw failed/);
  assert.equal(temp.width, 1);
});

test('render changes keep a pending source decode, but switching or clearing sources releases stale frames', async () => {
  const decodes = [], closed = [], rendered = [];
  const ctx = consumer(['selectPreviewItem', 'resetPreviewDisplay', 'renderPreviewFileName', 'selectedSourceItem'], {
    decodeGeneration: 0, previewFrame: null, previewItemId: null,
    sourceItems: ['a', 'b'].map(id => ({ id, file: { name: id } })),
    decodeFile(file) {
      return new Promise(resolve => decodes.push(() => resolve({
        width: 80, height: 40, close() { closed.push(file.name); }
      })));
    },
    renderGraphStatus() {}, renderSourceList() {}, renderPreviewNavigation() {}, setPreviewStatus() {},
    schedulePreview() { rendered.push(ctx.previewItemId); }
  });
  const old = ctx.selectPreviewItem('a');
  const current = ctx.selectPreviewItem('b');
  ctx.previewGeneration++; // An Output edit or language change schedules a new render.
  decodes[1]();
  await current;
  decodes[0]();
  await old;
  assert.deepEqual(closed, ['a']);
  assert.deepEqual(rendered, ['b']);
  assert.equal(ctx.selectedSourceItem().width, 80);
  const stale = ctx.selectPreviewItem('a');
  await ctx.selectPreviewItem(null);
  decodes[2]();
  await stale;
  assert.deepEqual(closed, ['a', 'b', 'a']);
  assert.deepEqual(rendered, ['b']);
  assert.equal(ctx.previewFrame, null);
});

test('both image pickers match the quick Recipe filter', () => {
  for (const id of ['imageFileInput', 'imageFileFallbackInput']) {
    const tag = html.match(new RegExp(`<input [^>]*id="${id}"[^>]*>`))[0];
    assert.equal(tag.match(/accept="([^"]+)"/)[1], Pipeline.IMAGE_INPUT_TYPES.join(','));
  }
});

for (const language of ['ja', 'en']) {
  test(`${language}: queued files count toward additions, rejected and unreadable files do not`, async () => {
    const notices = [];
    const ctx = consumer(['fileSelectionWarnings', 'loadSourceFiles', 'selectedSourceItem'], {
      language, fileReadGeneration: 0, sourceItems: [], sourceSequence: 0, previewItemId: null,
      AppToast: { show: message => notices.push(message) },
      invalidatePipelineImport() {}, invalidateBatchResults() {}, renderGraphStatus() {}, refreshSourceNodeSummary() {},
      selectPreviewItem(id) {
        ctx.previewItemId = id;
        const item = ctx.selectedSourceItem();
        if (item.file.name === 'broken.png') item.error = 'decode';
        else item.width = 10;
      }
    });
    const file = name => new File(['test'], name, { type: 'image/png' });
    await ctx.loadSourceFiles([file('a.png'), file('b.png')]);
    assert.equal(ctx.sourceItems.length, 2);
    assert.match(notices.pop(), language === 'ja' ? /2枚の画像を追加.*うち1枚/ : /Added 2 images\. 1 will be checked/);
    await ctx.loadSourceFiles([file('c.png')]);
    assert.match(notices.pop(), language === 'ja' ? /画像を1枚追加/ : /Added 1 image\./);
    ctx.previewItemId = null;
    await ctx.loadSourceFiles([file('broken.png'), new File([], 'empty.png'), new File(['t'], 't.txt')]);
    const error = notices.pop();
    assert.doesNotMatch(error, /Added|追加しました/);
    assert.match(error, language === 'ja' ? /0バイト.*対応外.*読み込めません/ : /0 bytes.*1 unsupported file\..*Could not read/);
  });
}

test('mobile status can retranslate the last page or Batch result without selecting another page', () => {
  const ctx = consumer(['renderMobileStatus', 'renderBatchStateSummary'], {
    batchResult: { status: 'completed', processed: 3, succeeded: 2, failed: 1 }
  });
  const status = ctx.$('#mobileStatusAnnouncer');
  ctx.renderMobileStatus(status.dataset.status);
  assert.equal(status.textContent, '');
  ctx.renderMobileStatus('images');
  assert.equal(status.textContent, 'Showing Images');
  vm.runInContext("translator.setLocale('ja')", ctx);
  ctx.renderMobileStatus(status.dataset.status);
  assert.equal(status.textContent, '画像画面を表示しました');
  ctx.renderBatchStateSummary();
  ctx.renderMobileStatus('batch');
  assert.match(status.textContent, /処理済み 3/);
  vm.runInContext("translator.setLocale('en')", ctx);
  ctx.renderBatchStateSummary();
  ctx.renderMobileStatus(status.dataset.status);
  assert.equal(status.textContent, 'Processed 3 · Success 2 · Failed 1');
});
