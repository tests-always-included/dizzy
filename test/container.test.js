'use strict';

// Tests everything together, without mocks.
const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');
const Dizzy = require('..');

// Fails instead of waiting forever.
function settle(promise) {
    let timer;

    return Promise.race([
        promise,
        new Promise((resolve, reject) => {
            timer = setTimeout(() => reject(new Error('Never finished')), 1000);
        })
    ]).finally(() => clearTimeout(timer));
}

function circular(cached) {
    const dizzy = new Dizzy();

    dizzy.register('root', (a, b) => [a, b]).asFactory();
    dizzy.register('a', b => b).asFactory().cached(cached);
    dizzy.register('b', a => a).asFactory().cached(cached);

    return dizzy;
}

[false, true].forEach(cached => {
    test(`circular dependencies throw, cached = ${cached}`, () => {
        assert.throws(() => circular(cached).resolve('a'), {
            message: 'Circular dependency: a -> b -> a'
        });
        assert.throws(() => circular(cached).resolve('root'), {
            message: 'Circular dependency: a -> b -> a'
        });
    });

    test(`circular dependencies reject, cached = ${cached}`, async () => {
        await assert.rejects(settle(circular(cached).resolveAsync('a')), {
            message: 'Circular dependency: a -> b -> a'
        });
        await assert.rejects(settle(circular(cached).resolveAsync('root')), /Circular dependency: (a -> b -> a|b -> a -> b)$/);
    });
});

test('circular dependencies reject when both ends start at the same time', async () => {
    const dizzy = circular(true);
    const results = await settle(Promise.allSettled([dizzy.resolveAsync('a'), dizzy.resolveAsync('b')]));

    results.forEach(result => {
        assert.match(result.reason.message, /^Circular dependency: /);
    });
});

test('circular dependencies are found in classes and aliases', async () => {
    const dizzy = new Dizzy();

    class Thing {
        constructor(alias) {
            this.alias = alias;
        }
    }

    dizzy.register('thing', Thing).asInstance();
    dizzy.register('alias', 'thing').fromContainer();
    assert.throws(() => dizzy.resolve('thing'), /Circular dependency: thing -> alias -> thing/);
    await assert.rejects(settle(dizzy.resolveAsync('alias')), /Circular dependency: alias -> thing -> alias/);
});

test('sharing a dependency is not circular', async () => {
    const dizzy = new Dizzy();

    dizzy.register('shared', () => ({})).asFactory().cached();
    dizzy.register('a', shared => shared).asFactory().cached();
    dizzy.register('b', (shared, a) => [shared, a]).asFactory().cached();
    dizzy.register('root', (a, b, shared) => [a, b[0], b[1], shared]).asFactory();
    assert.equal(new Set(await settle(dizzy.resolveAsync('root'))).size, 1);
    assert.equal(new Set(dizzy.resolve('root')).size, 1);
});

test('a factory may resolve itself later', async () => {
    const dizzy = new Dizzy();

    dizzy.register('again', () => () => dizzy.resolveAsync('again')).asFactory();
    const again = await dizzy.resolveAsync('again');

    assert.equal(typeof await settle(again()), 'function');
});

test('cached values are shared by simultaneous requests', async () => {
    const dizzy = new Dizzy();
    let count = 0;

    dizzy.register('once', () => {
        count += 1;

        return new Promise(resolve => setTimeout(resolve, 5, {}));
    }).asFactory().cached();
    const results = await Promise.all([dizzy.resolveAsync('once'), dizzy.resolveAsync('once')]);

    assert.equal(count, 1);
    assert.equal(results[0], results[1]);
    assert.equal(dizzy.resolve('once'), results[0]);
});

test('cached values can not be resolved synchronously while they are pending', async () => {
    const dizzy = new Dizzy();
    const key = Symbol('key');

    dizzy.register(key, () => 1).asFactory().cached();
    const promise = dizzy.resolveAsync(key);

    assert.throws(() => dizzy.resolve(key), /Can not provide synchronously .*: Symbol\(key\)$/);
    assert.equal(await promise, 1);
    assert.equal(dizzy.resolve(key), 1);
});

test('failures are not cached', async () => {
    const dizzy = new Dizzy();
    let count = 0;

    dizzy.register('flaky', () => {
        count += 1;

        if (count < 3) {
            throw new Error('Try again');
        }

        return count;
    }).asFactory().cached();
    await assert.rejects(dizzy.resolveAsync('flaky'), /Try again/);
    assert.throws(() => dizzy.resolve('flaky'), /Try again/);
    assert.equal(dizzy.resolve('flaky'), 3);
});

test('registering a key again replaces it', () => {
    const dizzy = new Dizzy();

    dizzy.register('key', 1);
    dizzy.register('key', 2);
    assert.equal(dizzy.resolve('key'), 2);
    assert.deepEqual(dizzy.list(), ['key']);
});

test('names from Object.prototype are not special', async () => {
    const dizzy = new Dizzy();

    for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
        assert.equal(dizzy.isRegistered(key), false);
        assert.throws(() => dizzy.resolve(key), /Invalid key/);
        dizzy.register(key, 1);
        assert.equal(dizzy.resolve(key), 1);
        assert.equal(await dizzy.resolveAsync(key), 1);
    }

    dizzy.registerBulk(JSON.parse('{"__proto__": 2}'));
    assert.equal(dizzy.resolve('__proto__'), 2);
});

test('registerBulk() accepts an object with a key named forEach', () => {
    const dizzy = new Dizzy();

    dizzy.registerBulk({ forEach: () => 'called', other: () => 1 }).asFactory();
    assert.equal(dizzy.resolve('forEach'), 'called');
    assert.equal(dizzy.resolve('other'), 1);
});

test('unusual keys that are not registered', async () => {
    const dizzy = new Dizzy();

    for (const key of [undefined, null, Object.create(null)]) {
        assert.throws(() => dizzy.resolve(key), /Invalid key/);
        await assert.rejects(dizzy.resolveAsync(key), /Invalid key/);
    }
});

test('resolve() works as a callback', () => {
    const dizzy = new Dizzy();

    dizzy.registerBulk({ a: 1, b: 2 });
    assert.deepEqual(['a', 'b'].map(dizzy.resolve, dizzy), [1, 2]);
});

test('fromModule() loads real modules', async () => {
    const dizzy = new Dizzy();

    dizzy.register('value', 5);
    dizzy.register('path', 'path').fromModule();
    dizzy.register('relative', './fixtures/factory').fromModule(__dirname).asFactory();
    dizzy.register('cwd', './package.json').fromModule();
    assert.equal(dizzy.resolve('path'), require('path'));
    assert.deepEqual(dizzy.resolve('relative'), { made: 5 });
    assert.deepEqual(await dizzy.resolveAsync('relative'), { made: 5 });
    assert.equal(dizzy.resolve('cwd').name, 'dizzy');
});

test('fromModule() keeps the original error', () => {
    const dizzy = new Dizzy();

    dizzy.register('missing', './fixtures/missing').fromModule(__dirname);
    dizzy.register('broken', './fixtures/broken').fromModule(__dirname);
    assert.throws(() => dizzy.resolve('missing'), err => err.cause.code === 'MODULE_NOT_FOUND');
    assert.throws(() => dizzy.resolve('broken'), err => err.cause instanceof TypeError && /broken module/.test(err.message));
});

test('fromModule() loads ES modules', async () => {
    const dizzy = new Dizzy();

    // `require()` can not load modules with a top-level await.
    dizzy.register('await', './fixtures/await.mjs').fromModule(__dirname);
    dizzy.register('full path', path.join(__dirname, 'fixtures/await.mjs')).fromModule();
    dizzy.register('broken', './fixtures/broken-await.mjs').fromModule(__dirname);
    assert.throws(() => dizzy.resolve('await'), /Error requiring .*await\.mjs/);
    assert.equal((await dizzy.resolveAsync('await')).default, 'default');
    assert.equal((await dizzy.resolveAsync('await')).named, 'named');
    assert.equal(await dizzy.resolveAsync('full path'), await dizzy.resolveAsync('await'));
    await assert.rejects(dizzy.resolveAsync('broken'), err => err.cause instanceof TypeError && /broken module/.test(err.message));
});

test('parameters that are not only names give a clear error', async () => {
    const dizzy = new Dizzy();
    const sum = (a, b = 2) => a + b;

    class Rest {
        constructor(...args) {
            this.args = args;
        }
    }

    dizzy.register('a', 1);
    dizzy.register('sum', sum).asFactory();
    dizzy.register('listed', sum).asFactory('a');
    dizzy.register('rest', Rest).asInstance();
    assert.throws(() => dizzy.resolve('sum'), /List the keys instead/);
    assert.throws(() => dizzy.resolve('rest'), /List the keys instead/);
    assert.equal(dizzy.resolve('listed'), 3);
    assert.equal(dizzy.call(sum, ['a']), 3);
    await assert.rejects(dizzy.resolveAsync('sum'), /List the keys instead/);
    await assert.rejects(dizzy.callAsync(sum), /List the keys instead/);
    await assert.rejects(dizzy.instanceAsync(Rest), /List the keys instead/);
});

test('inherited constructors get their values', async () => {
    const dizzy = new Dizzy();

    class Parent {
        constructor(a, b) {
            this.sum = a + b;
        }
    }
    class Child extends Parent {}

    dizzy.registerBulk({ a: 1, b: 2 });
    dizzy.register('child', Child).asInstance();
    assert.equal(dizzy.resolve('child').sum, 3);
    assert.equal((await dizzy.resolveAsync('child')).sum, 3);
    assert.ok(dizzy.resolve('child') instanceof Child);
});

test('the class is also available as the default export', async () => {
    assert.equal(Dizzy.default, Dizzy);
    assert.equal((await import('../lib/index.js')).default, Dizzy);
});
