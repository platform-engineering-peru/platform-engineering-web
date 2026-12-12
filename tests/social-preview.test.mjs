import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import sharp from 'sharp';

for (const [route, locale] of [['', 'es_PE'], ['es-pe/', 'es_PE'], ['en/', 'en_US'], ['es-pe/community/', 'es_PE']]) {
  test(`static social preview is complete before JavaScript for /${route}`, async () => {
    const window = new Window();
    window.document.write(await readFile(`dist/${route}index.html`, 'utf8'));
    const meta = (key) => window.document.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.content;
    assert.ok(meta('og:title'));
    assert.ok(meta('og:description'));
    assert.equal(meta('og:locale'), locale);
    const image = new URL(meta('og:image'));
    assert.match(image.pathname, /\/brand\/social\/community-ukuku-v1-(es-pe|en)\.jpg$/);
    assert.equal(meta('twitter:image'), image.href);
    assert.equal(meta('twitter:card'), 'summary_large_image');
    assert.equal(meta('og:image:type'), 'image/jpeg');
    assert.ok(meta('og:image:alt'));
    const file = image.pathname.slice(image.pathname.indexOf('/brand/') + 1);
    const info = await sharp(`public/${file}`).metadata();
    assert.equal(Number(meta('og:image:width')), info.width);
    assert.equal(Number(meta('og:image:height')), info.height);
    assert.equal(new URL(meta('og:url')).origin, image.origin);
    assert.equal(window.document.querySelector('link[rel="canonical"]').href, meta('og:url'));
    await window.happyDOM.abort();
  });
}
