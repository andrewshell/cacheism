const { describe, it, beforeEach, mock } = require('node:test');
const assert = require('assert');

const { Cacheism } = require('../dist/index.cjs');
const cache = new Cacheism(Cacheism.store.memory());

const helpers = require('./helpers.cjs');

describe('memory', function() {

  beforeEach(function() {
    // runs before each test in this block
    cache.store.data = {};
  });

  it('should export as a function', function() {
    assert.strictEqual(typeof cache.go, 'function');
  });

  describe('when callback returns a Hit instance', function() {

    it('should use the returned Hit directly', async function() {
      const customHit = new Cacheism.Hit('-internal/cache', 'custom data', '"custom-etag"');

      const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
        return customHit;
      });

      assert.ok(c instanceof Cacheism.Hit);
      assert.strictEqual(c.data, 'custom data');
      assert.strictEqual(c.etag, '"custom-etag"');
      assert.strictEqual(c.cached, false);
    });

  });

  describe('when callback returns a Miss instance', function() {

    it('should use the returned Miss directly', async function() {
      const customMiss = new Cacheism.Miss('-internal/cache', 'custom error', 2);

      const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
        return customMiss;
      });

      helpers.expectCacheMiss(c, false, null);
      helpers.expectCacheErrors(c, 'custom error', 2);
    });

    it('should persist the returned Miss and preserve consecutiveErrors', async function() {
      const customMiss = new Cacheism.Miss('-internal/cache', 'custom error', 2);

      await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
        return customMiss;
      });

      assert.strictEqual(await cache.store.isset('-internal/cache'), true);

      const d = await cache.store.get('-internal/cache');
      helpers.expectDataMiss(d, null, null);
      helpers.expectDataErrors(d, 'custom error', 2);

      const back = d.response();
      assert.ok(back instanceof Cacheism.Miss);
      assert.strictEqual(back.consecutiveErrors, 2);
    });

    it('should honor a returned Miss over a cached Hit under cacheOnFail', async function() {
      mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });
      await cache.store.set(Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/cache', 'cached')));
      mock.timers.reset();

      const customMiss = new Cacheism.Miss('-internal/cache', 'deliberate miss', 1);

      const c = await cache.go('-internal', 'cache', Cacheism.Status.cacheOnFail, async () => {
        return customMiss;
      });

      helpers.expectCacheMiss(c, false, null);
      helpers.expectCacheErrors(c, 'deliberate miss', 1);

      const d = await cache.store.get('-internal/cache');
      helpers.expectDataMiss(d, null, null);
      helpers.expectDataErrors(d, 'deliberate miss', 1);
    });

  });

  describe('when status=onlyFresh', async function () {

    describe('and no existing cache', async function () {

      it('should return a Hit (live value) on success', async function () {
        const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, false, 'live');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'live', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Miss on error', async function () {
        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheMiss(c, false, null);
          helpers.expectCacheErrors(c, 'Error: cache error', e);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataMiss(d, null, null);
          helpers.expectDataErrors(d, 'Error: cache error', e);
        }
      });

    });

    describe('and having existing cache', async function () {

      it('should return a Hit (live value) on success', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, false, 'live');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'live', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Miss on error', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.onlyFresh, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheMiss(c, false, null);
          helpers.expectCacheErrors(c, 'Error: cache error', e);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataMiss(d, null, null);
          helpers.expectDataErrors(d, 'Error: cache error', e);
        }
      });

    });

  });

  describe('when status=cacheOnFail', function () {

    describe('and no existing cache', async function () {

      it('should return a Hit (live value) on success', async function () {
        const c = await cache.go('-internal', 'cache', Cacheism.Status.cacheOnFail, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, false, 'live');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'live', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Miss on error', async function () {
        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.cacheOnFail, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheMiss(c, false, null);
          helpers.expectCacheErrors(c, 'Error: cache error', e);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataMiss(d, null, c.etag);
          helpers.expectDataErrors(d, 'Error: cache error', e);
        }
      });

    });

    describe('and having existing cache', async function () {

      it('should return a Hit (live value) on success', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        const c = await cache.go('-internal', 'cache', Cacheism.Status.cacheOnFail, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, false, 'live');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'live', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Hit (cached value) on error', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.cacheOnFail, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheHit(c, true, 'cached');
          helpers.expectCacheErrors(c, 'Error: cache error', e);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataHit(d, 'cached', c.etag);
          helpers.expectDataErrors(d, 'Error: cache error', e);
        }
      });

    });

  });

  describe('when status=preferCache', function () {

    describe('and no existing cache', async function () {

      it('should return a Hit (live value) on success', async function () {
        const c = await cache.go('-internal', 'cache', Cacheism.Status.preferCache, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, false, 'live');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'live', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Miss on error', async function () {
        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.preferCache, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheMiss(c, false, null);
          helpers.expectCacheErrors(c, 'Error: cache error', e);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataMiss(d, null, c.etag);
          helpers.expectDataErrors(d, 'Error: cache error', e);
        }
      });

    });

    describe('and having existing cache', async function () {

      it('should return a Hit (cached value) on success', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        const c = await cache.go('-internal', 'cache', Cacheism.Status.preferCache, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, true, 'cached');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'cached', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Hit (cached value) on error', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.preferCache, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheHit(c, true, 'cached');
          helpers.expectCacheNoErrors(c);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataHit(d, 'cached', c.etag);
          helpers.expectDataNoErrors(d);
        }
      });

    });

  });

  describe('when status=onlyCache', function () {

    describe('and no existing cache', async function () {

      it('should return a Miss on success', async function () {
        const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyCache, async () => {
          return 'live';
        });

        helpers.expectCacheMiss(c, false, null);
        helpers.expectCacheErrors(c, 'Error: Missing cache', 1);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataMiss(d, null, null);
        helpers.expectDataErrors(d, 'Error: Missing cache', 1);
      });

      it('should return a Miss on error', async function () {
        let c, d, e;
        for (e = 1; e < 3; e++) {
          c = await cache.go('-internal', 'cache', Cacheism.Status.onlyCache, async () => {
            throw Error('cache error');
          });

          helpers.expectCacheMiss(c, false, null);
          helpers.expectCacheErrors(c, 'Error: Missing cache', e);

          assert.strictEqual(await cache.store.isset('-internal/cache'), true);
          d = await cache.store.get('-internal/cache');

          helpers.expectDataMiss(d, null, null);
          helpers.expectDataErrors(d, 'Error: Missing cache', e);
        }
      });

    });

    describe('and having existing cache', async function () {

      it('should return a Hit (cached value) on success', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyCache, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, true, 'cached');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'cached', c.etag);
        helpers.expectDataNoErrors(d);
      });

      it('should return a Hit (cached value) on error', async function () {
        mock.timers.enable({ apis: ['Date'], now: new Date('2000-11-22') });

        await cache.store.set(Cacheism.Data.fromResponse(
          new Cacheism.Hit('-internal/cache', 'cached')
        ));

        mock.timers.reset();

        const c = await cache.go('-internal', 'cache', Cacheism.Status.onlyCache, async () => {
          return 'live';
        });

        helpers.expectCacheHit(c, true, 'cached');
        helpers.expectCacheNoErrors(c);

        assert.strictEqual(await cache.store.isset('-internal/cache'), true);
        const d = await cache.store.get('-internal/cache');

        helpers.expectDataHit(d, 'cached', c.etag);
        helpers.expectDataNoErrors(d);
      });

    });

  });

  it('unset() should remove only the named entry', async function () {
    const store = Cacheism.store.memory();
    await store.set(Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/a', 1)));
    await store.set(Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/b', 2)));

    await store.unset('-internal/a');
    await store.unset('-internal/missing');

    assert.strictEqual(await store.isset('-internal/a'), false);
    assert.strictEqual(await store.isset('-internal/b'), true);
  });
});
