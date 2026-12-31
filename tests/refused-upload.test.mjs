// إذا رفض خادم القياس الرفع فلا سرعة رفع: يُشغَّل قياس الرفع كما هو في app.js مع خادم وهمي.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const cut = (from, to) => {
  const a = src.indexOf(from), b = src.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `لم أجد ${from}`);
  return src.slice(a, b);
};

/** يشغّل قياس الرفع. `statuses` رموز الرد بالترتيب، والأخير يتكرر. */
async function upload(statuses) {
  let sent = 0;
  class FakeXHR {
    upload = {};
    open() {}
    abort() { clearTimeout(this.timer); this.onabort?.(); }
    send(blob) {
      this.status = statuses[Math.min(sent++, statuses.length - 1)];
      this.timer = setTimeout(() => { this.upload.onprogress({ loaded: blob.size }); this.onload(); }, 20);
    }
  }
  const ctx = { cancelled: false, errors: 0, aborts: new Set(), cancelP: new Promise(() => {}) };
  const shown = [];
  const box = vm.createContext({ XMLHttpRequest: FakeXHR, Blob, Uint8Array, crypto, performance, setInterval, clearInterval, setTimeout, clearTimeout });
  vm.runInContext(`
    const CF = '', SAMPLE_MS = 50, CAP_MIN_T = 3000, MIN_CHUNK = 100e3, MAX_UP_CHUNK = 1e6, CHUNK_SEC = 3;
    const rnd = () => 1, streamsFor = () => 2, sleep = ms => new Promise(r => setTimeout(r, ms));
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mean = a => a.reduce((x, y) => x + y, 0) / a.length;
    const loadedPings = async () => [];
    ${cut('function runMeter(', 'async function downloadPhase(')}
    ${cut('async function uploadPhase(', '// الاستجابة أثناء')}
    globalThis.run = uploadPhase;`, box);
  const cfg = { max: 600, minT: 400, capUp: 1e12, auto: false };
  const result = await box.run(ctx, cfg, live => shown.push(live)).catch(e => e);
  return { result, shown };
}

test('رفع مقبول: تُحسب سرعته', async () => {
  const { result } = await upload([200]);
  assert.ok(result.speed > 0);
});

for (const status of [403, 413, 429, 500, 503]) {
  test(`الخادم يرفض الرفع (${status}): فشل واضح، ولا سرعة على الشاشة`, async () => {
    const { result, shown } = await upload([status]);
    assert.match(String(result.message), /upload-refused/);
    assert.ok(shown.every(v => v === 0), `ظهرت ${Math.max(...shown)} Mbps`);
  });
}

test('رفض في وسط القياس: لا تُعرض نتيجة ناقصة على أنها كاملة', async () => {
  const { result } = await upload([200, 200, 200, 200, 429]);
  assert.match(String(result.message), /upload-refused/);
});
