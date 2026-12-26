const { describe, it } = require('node:test');
const assert = require('assert');

const { Cacheism } = require('../dist/index.cjs');

describe('Cacheism', function () {

  it('hit() should create a Hit', function () {
    const cache = new Cacheism(Cacheism.store.memory());

    const hit = cache.hit('domain/path', { a: 1 }, '"tag"');

    assert.ok(hit instanceof Cacheism.Hit);
    assert.strictEqual(hit.cacheName, 'domain/path');
    assert.deepStrictEqual(hit.data, { a: 1 });
    assert.strictEqual(hit.etag, '"tag"');
  });

  it('miss() should create a Miss with no earlier errors', function () {
    const cache = new Cacheism(Cacheism.store.memory());

    const miss = cache.miss('domain/path', 'not found');

    assert.ok(miss instanceof Cacheism.Miss);
    assert.strictEqual(miss.cacheName, 'domain/path');
    assert.strictEqual(miss.error, 'not found');
    assert.strictEqual(miss.consecutiveErrors, 0);
  });

  it('setStore() should make later calls use the new store', async function () {
    const first = Cacheism.store.memory();
    const second = Cacheism.store.memory();
    const cache = new Cacheism(first);

    cache.setStore(second);
    await cache.go('domain', 'path', Cacheism.Status.onlyFresh, async () => 'live');

    assert.strictEqual(await first.isset('domain/path'), false);
    assert.strictEqual(await second.isset('domain/path'), true);
  });

  it('go() should report a thrown value that is not an Error', async function () {
    const cache = new Cacheism(Cacheism.store.memory());

    const c = await cache.go('domain', 'path', Cacheism.Status.onlyFresh, async () => {
      throw 'plain text';
    });

    assert.ok(c instanceof Cacheism.Miss);
    assert.strictEqual(c.error, 'plain text');
  });

});
