import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { PAGE_SECTIONS, fieldsOf, pageContent, pageChanges } from '../lib/page-content.js';
import { galleryShots } from '../lib/page-product.js';
import { effectivePermissions } from '../lib/permissions.js';

test('every editable field has a unique key and a valid original', () => {
  for (const page of Object.keys(PAGE_SECTIONS)) {
    const keys = fieldsOf(page).map((f) => f.key);
    assert.equal(new Set(keys).size, keys.length, page);
    assert.deepEqual(pageChanges(page, pageContent(page, {})), {}, page + ' originals must save as no change');
  }
});
test('every word and photo the pages ask for exists, and every field is used', () => {
  for (const [page, file] of [['home', 'HomePage'], ['story', 'AboutPage']]) {
    const code = readFileSync(new URL(`../components/pages/${file}.jsx`, import.meta.url), 'utf8');
    const used = new Set([...code.matchAll(/\bt\.([a-z0-9_]+)\b/g)].map((m) => m[1]));
    const keys = new Set(fieldsOf(page).map((f) => f.key));
    assert.deepEqual([...used].filter((k) => !keys.has(k)), [], page + ' asks for unknown fields');
    // The gallery list is applied on the server, before the page is drawn.
    assert.deepEqual([...keys].filter((k) => !used.has(k) && k !== 'gallery_photos'), [], page + ' has fields that change nothing');
  }
});
test('the supplied banners and Slipstream photos are in the project', () => {
  const t = pageContent('home', {});
  for (const p of [t.hero_desktop, t.hero_phone, '/products/slipstream.jpg', '/products/slipstream-front.jpg', '/products/slipstream-lean.jpg']) assert.ok(existsSync(new URL('../public' + p, import.meta.url)), p);
});
test('only changes are saved, and text is tidied', () => {
  const saved = pageChanges('home', { ...pageContent('home', {}), hero_title: '  New line  \n twice ', fit_title: 'A\r\nB', hero_mark: false, hero_hindi: '', extra: 'x' });
  assert.deepEqual(Object.keys(saved).sort(), ['fit_title', 'hero_hindi', 'hero_mark', 'hero_title']);
  assert.equal(saved.fit_title, 'A\nB');
  assert.ok(saved.hero_title.startsWith('New line') && saved.hero_title.endsWith('twice'));
  assert.ok(!saved.hero_title.includes('\n'));
  assert.equal(pageContent('home', saved).hero_eyebrow, 'Drop 01: Elements');
  assert.equal(pageContent('home', saved).hero_hindi, '');
});
test('photo links are checked', () => {
  for (const bad of ['javascript:alert(1)', '//evil.example/x.jpg', 'data:image/png;base64,AA', 'https://a.example/x y.jpg']) {
    assert.throws(() => pageChanges('home', { hero_desktop: bad }), /link/, bad);
    assert.throws(() => pageChanges('home', { gallery_photos: [bad] }), /link/, bad);
  }
  assert.throws(() => pageChanges('home', { gallery_photos: Array(25).fill('/a.jpg') }), /24/);
  assert.throws(() => pageChanges('home', { hero_tint: 'red;background:url(x)' }), /colour/);
  assert.throws(() => pageChanges('story', { name_text: 'a'.repeat(2001) }), /too long/);
  assert.throws(() => pageChanges('story', { name_text: 5 }));
});
test('an empty computer banner goes back to the original; an empty phone banner stays empty', () => {
  assert.deepEqual(pageChanges('home', { hero_desktop: '', hero_phone: '' }), { hero_phone: '' });
});
test('broken saved data never breaks a page', () => {
  const t = pageContent('home', { hero_desktop: 'javascript:1', gallery_photos: 'nope', hero_title: 7, hero_mark: 'yes', constructor: 1 });
  assert.deepEqual(t, pageContent('home', null));
});
test('chosen gallery photos borrow the colour of their product', () => {
  const shots = galleryShots(['/products/a-side.jpg', 'https://x.example/b.jpg'], [{ n: 'Orbit Cargo Joggers', full: 'Orbit Cargo Joggers', tint: '#abcdef', img: '/products/a.jpg', d: ['/products/a-side.jpg'] }]);
  assert.deepEqual(shots.map((s) => [s.tint, s.alt]), [['#abcdef', 'Orbit Cargo Joggers on a model'], ['#E9E7E3', 'BRHMA gallery photo']]);
});
test('the old slides permission is gone and the new one works', () => {
  assert.deepEqual(effectivePermissions({ active: true, permissions: ['content', 'slides'] }), ['content']);
});

import { cleanSettings } from '../lib/settings-clean.js';
import { lineData, PIXEL_ID } from '../lib/meta-pixel.js';
test('Meta Pixel ID is digits only, can be cleared, and saves alone', () => {
  assert.equal(cleanSettings('store', { meta_pixel_id: ' 123456789012345 ' }).meta_pixel_id, '123456789012345');
  assert.equal(cleanSettings('store', { meta_pixel_id: '' }, { meta_pixel_id: '123456789012345' }).meta_pixel_id, '');
  for (const bad of ['abc', '1234', '<script>', '123456789012345; alert(1)', '1'.repeat(21)]) assert.throws(() => cleanSettings('store', { meta_pixel_id: bad }), /Pixel ID/, bad);
  const kept = cleanSettings('store', { meta_pixel_id: '123456789' }, { business_name: 'X', address: 'Y' });
  assert.equal(kept.business_name, 'X'); assert.equal(PIXEL_ID.test('123456789'), true);
});
test('pixel event data uses rupees, product web names and quantities', () => {
  const d = lineData([{ id: 'orbit', price: 3100, qty: 2 }, { id: 'tide', price: 3100, qty: 1 }, { id: '', price: 5 }]);
  assert.deepEqual([d.value, d.num_items, d.currency, d.content_ids], [9300, 3, 'INR', ['orbit', 'tide']]);
  assert.deepEqual(d.contents[0], { id: 'orbit', quantity: 2, item_price: 3100 });
  assert.equal(lineData([]).value, 0);
});
