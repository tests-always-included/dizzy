'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const bulkProviderFactory = require('./bulk-provider');

const BulkProvider = bulkProviderFactory();

test('BulkProvider operates with no registered providers', () => {
    const bulkProvider = new BulkProvider();
    assert.doesNotThrow(() => bulkProvider.fromModule());
});

test('BulkProvider chains the method call to all registered providers', () => {
    class Spy {
        constructor() {
            this.calls = 0;
        }

        cached() {
            this.calls += 1;
        }
    }

    const spy1 = new Spy();
    const spy2 = new Spy();
    const spy3 = new Spy();

    const bulkProvider = new BulkProvider();
    bulkProvider.addProvider(spy1);
    bulkProvider.addProvider(spy2);
    bulkProvider.addProvider(spy3);
    assert.equal(spy1.calls, 0);
    assert.equal(spy2.calls, 0);
    assert.equal(spy3.calls, 0);
    bulkProvider.cached();
    assert.equal(spy1.calls, 1);
    assert.equal(spy1.calls, 1);
    assert.equal(spy1.calls, 1);
});

test('BulkProvider passes along arguments', () => {
    class Spy {
        constructor() {
            this.args = null;
        }

        asFactory() {
            this.args = Array.from(arguments);
        }
    }

    const spy = new Spy();

    const bulkProvider = new BulkProvider();
    bulkProvider.addProvider(spy);
    bulkProvider.asFactory('one', 2, true);
    assert.deepEqual(spy.args, ['one', 2, true]);
});

test('BulkProvider allows chaining', () => {
    const bulkProvider = new BulkProvider();
    const result = bulkProvider.cached();

    assert.equal(result, bulkProvider);
});
