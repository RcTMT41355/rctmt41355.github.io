// اختبارات وحدة للدوال النقية في app.js — تُقرأ من الملف المنشور نفسه، بلا إعادة كتابة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../app.js', import.meta.url), 'utf8');

// نلتقط تعريفات الدوال النقية بأسمائها من الكود الفعلي ثم ننفّذها في صندوق معزول.
const WANTED = ['num', 'clamp', 'median', 'fmtS', 'fmtMs', 'ltr', 'fmtMB', 'esc'];
const lines = src.split('\n');
const picked = [];
for (const name of WANTED) {
  const re = new RegExp(`^const ${name}\\s*=`);
  const line = lines.find(l => re.test(l));
  if (line) picked.push(line);
}
const ctx = vm.createContext({});
vm.runInContext(picked.join('\n') + `\nglobalThis.__h = {${WANTED.join(',')}};`, ctx);
const h = vm.runInContext('__h', ctx);

test('كل الدوال النقية المطلوبة موجودة في app.js', () => {
  for (const n of WANTED) assert.equal(typeof h[n], 'function', `${n} غير موجودة`);
});

test('median: فردي وزوجي وفارغ', () => {
  assert.equal(h.median([5, 1, 3]), 3);
  assert.equal(h.median([4, 1, 3, 2]), 2.5);
  assert.ok(Number.isNaN(h.median([])));
  assert.equal(h.median([7]), 7);
  // لا يعدّل المصفوفة الأصلية
  const a = [3, 1, 2]; h.median(a);
  assert.deepEqual(a, [3, 1, 2]);
});

test('clamp: داخل وخارج المدى', () => {
  assert.equal(h.clamp(5, 0, 10), 5);
  assert.equal(h.clamp(-3, 0, 10), 0);
  assert.equal(h.clamp(99, 0, 10), 10);
});

test('fmtS: ثلاث عتبات دقة للسرعة', () => {
  assert.equal(h.fmtS(250.7), '251');   // >= 100 -> صحيح
  assert.equal(h.fmtS(42.44), '42.4');  // >= 10  -> منزلة واحدة
  assert.equal(h.fmtS(3.456), '3.46');  // < 10   -> منزلتان
  assert.equal(h.fmtS(NaN), '—');
  assert.equal(h.fmtS(Infinity), '—');
});

test('fmtMs: عتبتا دقة لزمن الاستجابة', () => {
  assert.equal(h.fmtMs(23.6), '24');
  assert.equal(h.fmtMs(4.27), '4.3');
  assert.equal(h.fmtMs(NaN), '—');
});

test('fmtMB: وحدات MB و GB', () => {
  assert.match(h.fmtMB(2.5e9), /2\.50 GB/);
  assert.match(h.fmtMB(45e6), /45 MB/);
  assert.match(h.fmtMB(3.2e6), /3\.2 MB/);
});

test('ltr: يعزل النص اللاتيني بمحارف الاتجاه', () => {
  const out = h.ltr('100 Mbps');
  assert.equal(out.charCodeAt(0), 0x2066);
  assert.equal(out.charCodeAt(out.length - 1), 0x2069);
});

test('esc: يحيّد كل محارف HTML الخمسة', () => {
  assert.equal(h.esc('<script>'), '&lt;script&gt;');
  assert.equal(h.esc('a&b'), 'a&amp;b');
  assert.equal(h.esc(`"x'y"`), '&quot;x&#39;y&quot;');
  assert.equal(h.esc('<img src=x onerror=alert(1)>'),
    '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(h.esc(null), 'null');
  assert.equal(h.esc(undefined), 'undefined');
});
