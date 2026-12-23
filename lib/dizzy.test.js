'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const Dizzy = require('..');

test('instantiation', () => {
    assert.equal(typeof new Dizzy(), 'object');
});

function callSetup() {
    const dizzy = new Dizzy();

    dizzy.register('one', 1);
    dizzy.register('two', 2);
    dizzy.register('promise', Promise.resolve('ok'));
    dizzy.register('deeperPromise', (promise) => promise.length).asFactory().cached();

    return dizzy;
}

test('call() resolves arguments', () => {
    let args = null;
    callSetup().call((one, two) => {
        args = [one, two];
    });
    assert.deepEqual(args, [1, 2]);
});

test('call() does not wait for promises', () => {
    let args = null;

    callSetup().call(promise => {
        args = promise;
    });
    assert.ok(args instanceof Promise);
});

test('call() works with argsArray', () => {
    let args = null;

    callSetup().call((one, two) => {
        args = [one, two];
    }, ['two']);
    assert.deepEqual(args, [2, undefined]);
});

test('call() returns the function result', () => {
    const result = callSetup().call(() => 15);
    assert.equal(result, 15);
});

test('call() uses the specified context', () => {
    const context = {};

    callSetup().call(function () {
        // eslint-disable-next-line
        this.worked = true;
    }, context);
    assert.deepEqual(context, {
        worked: true
    });
});

test('callAsync() resolves arguments, getting values from promises', () => {
    return callSetup().callAsync((one, promise) => {
        assert.equal(one, 1);
        assert.equal(promise, 'ok');
    });
});

test('callAsync() resolves promises recursively', () => {
    return callSetup().callAsync(deeperPromise => {
        assert.equal(deeperPromise, 2);
    });
});

test('callAsync() waits for promises to resolve', () => {
    const dizzy = callSetup();
    dizzy.register('delayed', new Promise(resolve => setTimeout(() => resolve('good'))));
    return dizzy.callAsync(delayed => {
        assert.equal(delayed, 'good');
    });
});

test('callAsync() works with argsArray', () => {
    return callSetup().callAsync((one, two) => {
        assert.equal(one, 2);
        assert.equal(two, undefined);
    }, ['two']);
});

test('callAsync() returns the function result', () => {
    return callSetup().callAsync(() => 15).then(result => {
        assert.equal(result, 15);
    });
});

test('callAsync() uses the specified context', () => {
    const context = {};

    return callSetup().callAsync(function () {
        // eslint-disable-next-line
        this.worked = true;
    }, context).then(() => {
        assert.deepEqual(context, {
            worked: true
        });
    });
});

class TestClass {
    constructor(one, two) {
        this.args = [ one, two ];
    }
}

test('instance() resolves arguments', () => {
    const result = callSetup().instance(TestClass);
    assert.ok(result instanceof TestClass);
    assert.deepEqual(result.args, [ 1, 2 ]);
});

test('instance() does not resolve promises and works with argsArray', () => {
    const result = callSetup().instance(TestClass, [ 'one', 'promise' ]);
    assert.ok(result instanceof TestClass);
    assert.ok(Array.isArray(result.args));
    assert.equal(result.args.length, 2);
    assert.equal(result.args[0], 1);
    assert.ok(result.args[1] instanceof Promise);
});

test('instanceAsync() resolves arguments', () => {
    return callSetup().instanceAsync(TestClass).then(result => {
        assert.ok(result instanceof TestClass);
        assert.deepEqual(result.args, [ 1, 2 ]);
    });
});

test('instanceAsync() waits for promises and works with argsArray', () => {
    return callSetup().instanceAsync(TestClass, [ 'one', 'promise' ]).then(result => {
        assert.ok(result instanceof TestClass);
        assert.deepEqual(result.args, [1, 'ok']);
    });
});

test('isRegistered() finds something', () => {
    assert.equal(callSetup().isRegistered('one'), true);
});

test('isRegistered() notices missing things', () => {
    assert.equal(callSetup().isRegistered('missing'), false);
});

test('list() can provide an empty list', () => {
    const dizzy = new Dizzy();
    assert.deepEqual(dizzy.list(), []);
});

test('list() can have items in the list', () => {
    assert.deepEqual(callSetup().list().sort(), [ 'deeperPromise', 'one', 'promise', 'two' ]);
});

[ 'asFactory', 'asInstance', 'asValue', 'cached', 'fromContainer', 'fromModule', 'fromValue', 'withContext' ].forEach(method => {
    test(`register() returns something from ${method}()`, () => {
        const dizzy = new Dizzy();
        const provider = dizzy.register('x', 'y');
        assert.ok(provider[method]() instanceof Dizzy.DizzyProvider);
    });
});

test('registerBulk() returns a BulkProvider for an empty object', () => {
    const dizzy = new Dizzy();
    const provider = dizzy.registerBulk({});
    assert.ok(provider.addProvider instanceof Function);
    assert.equal(provider.providerSet.length, 0);
});

test('registerBulk() returns a BulkProvider for an object', () => {
    const dizzy = new Dizzy();
    const provider = dizzy.registerBulk({
        test: true,
        works: 'probably',
        yay: ':-)'
    });
    assert.ok(provider.addProvider instanceof Function);
    assert.equal(provider.providerSet.length, 3);
});

test('registerBulk() returns a BulkProvider for an empty map', () => {
    const dizzy = new Dizzy();
    const provider = dizzy.registerBulk(new Map());
    assert.ok(provider.addProvider instanceof Function);
    assert.equal(provider.providerSet.length, 0);
});

test('registerBulk() returns a BulkProvider for an Map', () => {
    const dizzy = new Dizzy();
    const map = new Map();
    map.set('a', 'A');
    map.set('1', 'one');
    const provider = dizzy.registerBulk(map);
    assert.ok(provider.addProvider instanceof Function);
    assert.equal(provider.providerSet.length, 2);
});

// Only testing failure paths here because normal usage is tested through
// other methods already.
test('resolve() throws when a key is not defined', () => {
    const dizzy = new Dizzy();
    assert.throws(() => {
        dizzy.resolve('not defined');
    });
});

// Only testing failure paths here because normal usage is tested through
// other methods already.
test('resolveAsync() rejects when a key is not defined', () => {
    const dizzy = new Dizzy();
    return assert.rejects(dizzy.resolveAsync('not defined'), /Invalid key: not defined/);
});
