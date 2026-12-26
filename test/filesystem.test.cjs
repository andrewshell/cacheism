const { describe, it, beforeEach, after, mock } = require('node:test');
const assert = require('assert');

const fs = require('fs');
const path = require('path');
const datadir = path.resolve(__dirname, './cache-filesystem');

const { Cacheism } = require('../dist/index.cjs');
const cache = new Cacheism(Cacheism.store.filesystem({ datadir }));

const helpers = require('./helpers.cjs');

describe('filesystem', function() {

  beforeEach(function() {
    // runs before each test in this block
    if (fs.existsSync(datadir)) {
      fs.rmSync(datadir, { recursive: true, force: true });
    }
  });

  after(function() {
    // runs once after the last test in this block
    if (fs.existsSync(datadir)) {
      fs.rmSync(datadir, { recursive: true, force: true });
    }
  });

  it('should export as a function', function() {
    assert.strictEqual(typeof cache.go, 'function');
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

  describe('when writing', function () {

    const entry = data => Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/cache', data));
    const files = () => fs.readdirSync(path.join(datadir, '-internal'));

    it('should only expose complete entries to overlapping reads', async function () {
      const values = ['a'.repeat(500_000), 'b'.repeat(250_000)];
      await cache.store.set(entry(values[0]));

      let writing = true;
      const write = async () => {
        try {
          for (let i = 0; i < 500; i++) {
            await Promise.all(values.map(value => cache.store.set(entry(value))));
          }
        } finally {
          writing = false;
        }
      };
      const read = async () => {
        while (writing) {
          const d = await cache.store.get('-internal/cache');
          assert.ok(values.includes(d.data), 'read a value that was never written');
        }
      };

      await Promise.all([write(), read(), read(), read()]);

      assert.deepStrictEqual(files(), ['cache.json']);
    });

    it('should reject and leave no extra files when the entry cannot be replaced', async function () {
      fs.mkdirSync(path.join(datadir, '-internal', 'cache.json'), { recursive: true });

      const code = process.platform === 'win32' ? 'EPERM' : 'EISDIR';
      await assert.rejects(cache.store.set(entry('live')), { code });

      assert.deepStrictEqual(files(), ['cache.json']);
    });

    it('should accept names up to the filesystem limit', async function () {
      const cachePath = 'x'.repeat(250);

      await cache.go('-internal', cachePath, Cacheism.Status.onlyFresh, async () => 'live');

      const d = await cache.store.get(`-internal/${cachePath}`);
      helpers.expectDataHit(d, 'live', d.etag);
    });

  });
});
