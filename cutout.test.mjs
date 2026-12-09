import { test } from 'node:test';
import assert from 'node:assert/strict';
import { skyMask, landAlpha, blur, applyEdits, cutout } from './cutout.js';

// 20×20 picture: a blue sky gradient on top (rows 0–9) with a white cloud inside it,
// green land below (rows 10–19).
const W = 20, H = 20;
function picture() {
  const px = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = (y * W + x) * 4;
    const cloud = y >= 3 && y <= 5 && x >= 8 && x <= 11;
    const [r, g, b] = y < 10 ? (cloud ? [250, 250, 250] : [40, 90, 200 + y]) : [30, 140, 40 + (x % 2)];
    px.set([r, g, b, 255], p);
  }
  return px;
}
const at = (arr, x, y) => arr[y * W + x];

test('sky spreads through the gradient but stops at the horizon and the cloud', () => {
  const sky = skyMask(picture(), W, H, 10);
  assert.equal(at(sky, 0, 9), 1);  // bottom of the sky gradient
  assert.equal(at(sky, 5, 10), 0); // first row of land
  assert.equal(at(sky, 9, 4), 0);  // the cloud's colour is too different to join
});

test('clouds stay behind the clock; only land touching the bottom comes forward', () => {
  const land = landAlpha(skyMask(picture(), W, H, 10), W, H);
  assert.equal(at(land, 9, 4), 0);    // cloud: behind
  assert.equal(at(land, 3, 2), 0);    // sky: behind
  assert.equal(at(land, 3, 15), 255); // land: in front
});

test('a huge tolerance floods everything, so nothing comes forward', () => {
  const land = landAlpha(skyMask(picture(), W, H, 500), W, H);
  assert.equal(land.reduce((s, v) => s + v, 0), 0);
});

test('soft edge blends across the horizon and leaves flat areas alone', () => {
  const land = landAlpha(skyMask(picture(), W, H, 10), W, H);
  assert.equal(blur(land, W, H, 0), land);
  const soft = blur(land, W, H, 2);
  assert.ok(at(soft, 5, 10) > 0 && at(soft, 5, 10) < 255); // the edge is now in between
  assert.equal(at(soft, 5, 2), 0);
  assert.equal(at(soft, 5, 17), 255);
});

test('brush: red brings forward, green pushes back', () => {
  const a = new Uint8ClampedArray([0, 255, 255]);
  const edits = new Uint8ClampedArray([255, 0, 0, 255, /**/ 0, 255, 0, 255, /**/ 0, 0, 0, 255]);
  assert.deepEqual([...applyEdits(a, edits)], [255, 0, 255]);
});

test('cutout runs the whole recipe', () => {
  const none = new Uint8ClampedArray(W * H * 4);
  const a = cutout(picture(), W, H, 10, 0, none);
  assert.equal(at(a, 3, 15), 255);
  assert.equal(at(a, 3, 2), 0);
});
