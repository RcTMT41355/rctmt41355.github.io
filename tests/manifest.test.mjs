// يتحقق من صحة manifest.webmanifest وأن كل أيقونة ملف حقيقي لا base64 مضمّن.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = new URL('../', import.meta.url);
const m = JSON.parse(fs.readFileSync(new URL('manifest.webmanifest', root), 'utf8'));

test('الحقول الإلزامية موجودة', () => {
  for (const k of ['name', 'short_name', 'start_url', 'scope', 'display', 'icons']) {
    assert.ok(k in m, `الحقل ${k} مفقود`);
  }
  assert.equal(m.lang, 'ar');
  assert.equal(m.dir, 'rtl');
});

test('كل أيقونة ملف خارجي موجود، ولا base64 مضمّن', () => {
  assert.ok(m.icons.length >= 3, 'عدد الأيقونات أقل من 3');
  for (const i of m.icons) {
    assert.ok(!i.src.startsWith('data:'), `أيقونة ${i.sizes} لا تزال base64 مضمّنة`);
    const f = new URL(i.src, root);
    assert.ok(fs.existsSync(f), `ملف الأيقونة مفقود: ${i.src}`);
  }
});

test('توجد أيقونة maskable و192 و512', () => {
  const sizes = m.icons.map(i => i.sizes);
  assert.ok(sizes.includes('192x192'), '192x192 مفقودة');
  assert.ok(sizes.includes('512x512'), '512x512 مفقودة');
  assert.ok(m.icons.some(i => i.purpose === 'maskable'), 'أيقونة maskable مفقودة');
});

test('سقف حجم الـ manifest — يفشل لو عادت الأصول مضمّنة', () => {
  const size = fs.statSync(new URL('manifest.webmanifest', root)).size;
  assert.ok(size < 4000, `manifest حجمه ${size} بايت، السقف 4000`);
});

test('سقف أحجام الملفات الحَرِجة', () => {
  const budgets = { 'index.html': 20000, 'font.css': 4000, 'app.js': 80000, 'app.css': 40000 };
  for (const [f, cap] of Object.entries(budgets)) {
    const s = fs.statSync(new URL(f, root)).size;
    assert.ok(s <= cap, `${f} حجمه ${s} بايت، السقف ${cap}`);
  }
});

test('التكبير غير معطّل في الـ viewport (WCAG 1.4.4)', () => {
  const html = fs.readFileSync(new URL('index.html', root), 'utf8');
  assert.doesNotMatch(html, /user-scalable\s*=\s*no/, 'user-scalable=no موجود');
  assert.doesNotMatch(html, /maximum-scale\s*=\s*1/, 'maximum-scale=1 موجود');
});

test('لا eval ولا document.write ولا روابط http غير مشفّرة', () => {
  for (const f of ['app.js', 'index.html']) {
    const s = fs.readFileSync(new URL(f, root), 'utf8');
    assert.doesNotMatch(s, /\beval\(/, `eval( في ${f}`);
    assert.doesNotMatch(s, /new Function\(/, `new Function( في ${f}`);
    assert.doesNotMatch(s, /document\.write\(/, `document.write( في ${f}`);
    assert.doesNotMatch(s, /http:\/\/[a-zA-Z0-9]/, `رابط http:// في ${f}`);
  }
});
