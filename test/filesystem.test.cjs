const { describe, it, beforeEach, afterEach, after, mock } = require('node:test');
const assert = require('assert');

const fs = require('fs');
const fsPromises = require('fs/promises');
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

  it('unset() should remove only the named entry', async function () {
    await cache.store.set(Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/a', 1)));
    await cache.store.set(Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/b', 2)));

    await cache.store.unset('-internal/a');
    await cache.store.unset('-internal/missing');

    assert.strictEqual(await cache.store.isset('-internal/a'), false);
    assert.strictEqual(await cache.store.isset('-internal/b'), true);
  });

  // Simulated so that every platform checks both behaviors.
  describe('when a file is in use', function () {

    const realPlatform = process.platform;
    const setPlatform = value => Object.defineProperty(process, 'platform', { value });
    const entry = data => Cacheism.Data.fromResponse(new Cacheism.Hit('-internal/cache', data));
    const failure = code => Object.assign(new Error(code), { code });

    afterEach(function () {
      setPlatform(realPlatform);
      mock.restoreAll();
      mock.timers.reset();
    });

    // Fails the first calls with the given errors, then runs the real operation.
    const failFirst = (name, errors) => {
      const real = fsPromises[name];
      return mock.method(fsPromises, name, async (...args) => {
        if (errors.length > 0) {
          throw errors.shift();
        }
        return real(...args);
      });
    };

    it('should retry writes and reads on Windows', async function () {
      setPlatform('win32');
      failFirst('rename', [failure('EPERM'), failure('EACCES')]);
      failFirst('readFile', [failure('EBUSY')]);

      await cache.store.set(entry('live'));

      assert.strictEqual((await cache.store.get('-internal/cache')).data, 'live');
    });

    it('should give up on Windows when the file stays in use', async function () {
      setPlatform('win32');
      await cache.store.set(entry('old'));
      mock.timers.enable({ apis: ['Date'] });
      const rename = mock.method(fsPromises, 'rename', async () => {
        mock.timers.tick(500);
        throw failure('EPERM');
      });

      await assert.rejects(cache.store.set(entry('new')), { code: 'EPERM' });

      assert.ok(rename.mock.callCount() > 1);
      assert.strictEqual((await cache.store.get('-internal/cache')).data, 'old');
      assert.deepStrictEqual(fs.readdirSync(path.join(datadir, '-internal')), ['cache.json']);
    });

    it('should not retry other errors on Windows', async function () {
      setPlatform('win32');
      const readFile = failFirst('readFile', [new Error('no code')]);

      await assert.rejects(cache.store.get('-internal/cache'), { message: 'no code' });
      await assert.rejects(cache.store.get('-internal/cache'), { code: 'ENOENT' });

      assert.strictEqual(readFile.mock.callCount(), 2);
    });

    it('should take turns on the same entry on Windows', async function () {
      setPlatform('win32');
      await cache.store.set(entry(0));
      let active = 0;
      let mostActive = 0;
      for (const name of ['rename', 'readFile']) {
        const real = fsPromises[name];
        mock.method(fsPromises, name, async (...args) => {
          mostActive = Math.max(mostActive, ++active);
          try {
            return await real(...args);
          } finally {
            active--;
          }
        });
      }

      await Promise.all([1, 2, 3, 4, 5].flatMap(i => [
        cache.store.set(entry(i)),
        cache.store.get('-internal/cache'),
      ]));

      assert.strictEqual(mostActive, 1);
    });

    it('should fail immediately on other platforms', async function () {
      setPlatform('linux');
      const rename = failFirst('rename', [failure('EPERM')]);

      await assert.rejects(cache.store.set(entry('live')), { code: 'EPERM' });

      assert.strictEqual(rename.mock.callCount(), 1);
    });

  });
});
