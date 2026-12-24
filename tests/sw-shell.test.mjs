// يتحقق أن كل مسار في SHELL داخل sw.js موجود فعلاً، وأن نسخة الكاش معرّفة.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const sw = fs.readFileSync(new URL('sw.js', root), 'utf8');

test('نسخة الكاش معرّفة', () => {
  const v = sw.match(/const CACHE = '([^']+)'/);
  assert.ok(v, 'CACHE غير معرّفة');
  assert.match(v[1], /^nabd-v\d+$/);
});

test('كل أصول SHELL موجودة على القرص', () => {
  const block = sw.match(/const SHELL = \[([\s\S]*?)\];/);
  assert.ok(block, 'مصفوفة SHELL غير موجودة');
  const paths = [...block[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
  assert.ok(paths.length >= 10, `SHELL فيها ${paths.length} عنصر فقط`);
  for (const p of paths) {
    const f = p === './' ? './index.html' : p;
    assert.ok(fs.existsSync(new URL(f, root)), `أصل مفقود في SHELL: ${p}`);
  }
});

test('الـ SW لا يعترض طلبات من أصل آخر (حتى لا يفسد القياس)', () => {
  assert.match(sw, /url\.origin !== self\.location\.origin/);
});
