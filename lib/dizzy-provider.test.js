'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const dizzyProviderFactory = require('./dizzy-provider');
const path = require('path');
const util = require('./util');

function init() {
    class Spy {
        constructor() {
            this.calls = [];

            for (const methodName of ['call', 'callAsync', 'instance', 'instanceAsync', 'resolve', 'resolveAsync']) {
                this[methodName] = function () {
                    const args = Array.from(arguments);
                    const trail = args.pop();

                    assert.equal(trail.length, 1);
                    assert.equal(trail[0].container, this);
                    this.calls.push([methodName, args]);
                    return this[methodName + 'Result'];
                };
                this[methodName + 'Result'] = undefined;
            }
        }
    }

    const functionTest = function () {
        return functionTest.result;
    };

    functionTest.result = 'Initial value';

    function requireMock(x) {
        return requireMock.fakeCall(x);
    }

    requireMock.fakeCall = () => {};

    const DizzyProvider = dizzyProviderFactory(path, requireMock, util);
    const containerMock = new Spy();
    const provider = new DizzyProvider('testKey', functionTest, containerMock);

    return {
        containerMock: containerMock,
        DizzyProvider: DizzyProvider,
        functionTest: functionTest,
        provider: provider,
        requireMock: requireMock
    };
}

test('DizzyProvider instantiates', () => {
    const x = init();
    assert.equal(typeof x.provider, 'object');
});

test('asFactory() sync calls the function as a factory', () => {
    const x = init();
    x.containerMock.callResult = 'result from calling';
    assert.equal(x.provider.asFactory().provide(), 'result from calling');
    assert.deepEqual(x.containerMock.calls, [['call', [x.functionTest, null, null]]]);
});

test('asFactory() sync passes overridden arguments', () => {
    const x = init();
    x.containerMock.callResult = 'result from calling';
    assert.equal(x.provider.asFactory('test').provide(), 'result from calling');
    assert.deepEqual(x.containerMock.calls, [['call', [x.functionTest, ['test'], null]]]);
});

test('asFactory() sync throws an error when resolved value is not a function', () => {
    const x = init();
    const provider = new x.DizzyProvider('testKey', 'a string', x.containerMock);
    assert.throws(() => provider.asFactory().provide());
});

test('asFactory() async calls the function as a factory', () => {
    const x = init();
    x.containerMock.callAsyncResult = Promise.resolve('result from calling async');
    return x.provider.asFactory().provideAsync().then(result => {
        assert.equal(result, 'result from calling async');
        assert.deepEqual(x.containerMock.calls, [['callAsync', [x.functionTest, null, null]]]);
    });
});

test('asFactory() async passes overridden arguments', () => {
    const x = init();
    x.containerMock.callAsyncResult = Promise.resolve('result from calling async');
    return x.provider.asFactory('test').provideAsync().then(result => {
        assert.equal(result, 'result from calling async');
        assert.deepEqual(x.containerMock.calls, [['callAsync', [x.functionTest, ['test'], null]]]);
    });
});

test('asFactory() async rejects the promise when resolved value is not a function', () => {
    const x = init();
    const provider = new x.DizzyProvider('testKey', 'a string', x.containerMock);
    return provider.asFactory().provideAsync().then(() => assert.fail(), err => {
        assert.ok(err instanceof Error);
        assert.deepEqual(x.containerMock.calls, []);
    });
});

test('asInstance() sync creates an instance', () => {
    const x = init();
    x.containerMock.instanceResult = 'result from instance';
    assert.equal(x.provider.asInstance().provide(), 'result from instance');
    assert.deepEqual(x.containerMock.calls, [['instance', [x.functionTest, null]]]);
});

test('asInstance() sync uses overridden arguments', () => {
    const x = init();
    x.containerMock.instanceResult = 'result from instance';
    assert.equal(x.provider.asInstance('abcd').provide(), 'result from instance');
    assert.deepEqual(x.containerMock.calls, [['instance', [x.functionTest, ['abcd']]]]);
});

test('asInstance() sync throws an error when the resolved value is not a function', () => {
    const x = init();
    const provider = new x.DizzyProvider('testKey', 'a string', x.containerMock);
    assert.throws(() => provider.asInstance().provide());
});

test('asInstance() async creates an instance', () => {
    const x = init();
    x.containerMock.instanceAsyncResult = Promise.resolve('result from instance async');
    return x.provider.asInstance().provideAsync().then(result => {
        assert.equal(result, 'result from instance async');
        assert.deepEqual(x.containerMock.calls, [['instanceAsync', [x.functionTest, null]]]);
    });
});

test('asInstance() async uses overridden arguments', () => {
    const x = init();
    x.containerMock.instanceAsyncResult = Promise.resolve('result from instance async');
    return x.provider.asInstance('abcd').provideAsync().then(result => {
        assert.equal(result, 'result from instance async');
        assert.deepEqual(x.containerMock.calls, [['instanceAsync', [x.functionTest, ['abcd']]]]);
    });
});

test('asInstance() async rejects when the resolved value is not a function', () => {
    const x = init();
    const provider = new x.DizzyProvider('testKey', 'a string', x.containerMock);
    return provider.asInstance().provideAsync().then(() => assert.fail(), err => {
        assert.ok(err instanceof Error);
        assert.deepEqual(x.containerMock.calls, []);
    });
});

test('asValue() sync is the default', () => {
    const x = init();
    assert.equal(x.provider.provide(), x.functionTest);
});

test('asValue() sync works when used explicitly', () => {
    const x = init();
    x.provider.asInstance().asValue();
    assert.equal(x.provider.provide(), x.functionTest);
});

test('asValue() async is the default', () => {
    const x = init();
    return x.provider.provideAsync().then(result => {
        assert.equal(result, x.functionTest);
    });
});

test('asValue() async works when used explicitly', () => {
    const x = init();
    x.provider.asInstance().asValue();
    return x.provider.provideAsync().then(result => {
        assert.equal(result, x.functionTest);
    });
});

function testIfCachedSync(x) {
    x.containerMock.call = callback => callback();
    x.provider.asFactory();
    x.functionTest.result = 'first result';
    const first = x.provider.provide();
    x.functionTest.result = 'second result';
    const second = x.provider.provide();

    return first === second;
}

test('cached() sync is disabled by default', () => {
    const x = init();
    assert.ok(testIfCachedSync(x) === false);
});

test('cached() sync may be enabled with no args', () => {
    const x = init();
    x.provider.cached();
    assert.ok(testIfCachedSync(x) === true);
});

test('cached() sync may be enabled with a truthy value', () => {
    const x = init();
    x.provider.cached(true);
    assert.ok(testIfCachedSync(x) === true);
});

test('cached() sync is disabled with a falsy value', () => {
    const x = init();
    x.provider.cached(false);
    assert.ok(testIfCachedSync(x) === false);
});

function testIfCachedAsync(x) {
    x.containerMock.callAsync = callback => callback();
    x.provider.asFactory();
    x.functionTest.result = 'first result';
    return x.provider.provideAsync().then(first => {
        x.functionTest.result = 'second result';

        return x.provider.provideAsync().then(second => {
            return first === second;
        });
    });
}

test('cached() async is disabled by default', () => {
    const x = init();
    return testIfCachedAsync(x).then(result => assert.ok(result === false));
});

test('cached() async may be enabled with no args', () => {
    const x = init();
    x.provider.cached();
    return testIfCachedAsync(x).then(result => assert.ok(result === true));
});

test('cached() async may be enabled with a truthy value', () => {
    const x = init();
    x.provider.cached(true);
    return testIfCachedAsync(x).then(result => assert.ok(result === true));
});

test('cached() async is disabled with a falsy value', () => {
    const x = init();
    x.provider.cached(false);
    return testIfCachedAsync(x).then(result => assert.ok(result === false));
});

test('fromContainer() sync looks up the value in the container', () => {
    const x = init();
    x.containerMock.resolveResult = 'resolved';
    x.provider.fromContainer();
    assert.equal(x.provider.provide(), 'resolved');
    assert.deepEqual(x.containerMock.calls, [['resolve', [x.functionTest]]]);
});

test('fromContainer() async looks up the value in the container', () => {
    const x = init();
    x.containerMock.resolveAsyncResult = Promise.resolve('resolved');
    x.provider.fromContainer();
    return x.provider.provideAsync().then(result => {
        assert.equal(result, 'resolved');
        assert.deepEqual(x.containerMock.calls, [['resolveAsync', [x.functionTest]]]);
    });
});

test('fromModule() sync uses require()', () => {
    const x = init();
    x.requireMock.fakeCall = name => `Module: ${name}`;
    const provider = new x.DizzyProvider('moduleName', 'fs', x.containerMock);
    assert.equal(provider.fromModule().provide(), 'Module: fs');
});

test('fromModule() sync uses process.cwd() for relative modules', () => {
    const x = init();
    x.requireMock.fakeCall = name => `Module: ${name}`;
    const provider = new x.DizzyProvider('moduleName', './config.js', x.containerMock);
    assert.equal(provider.fromModule().provide(), `Module: ${process.cwd()}/config.js`);
});

test('fromModule() sync uses a specified folder for relative modules', () => {
    const x = init();
    x.requireMock.fakeCall = name => `Module: ${name}`;
    const provider = new x.DizzyProvider('moduleName', './config.js', x.containerMock);
    assert.equal(provider.fromModule('/var/lib/modules/').provide(), 'Module: /var/lib/modules/config.js');
});

test('fromModule() sync throws when a module can not be found', () => {
    const x = init();
    x.requireMock.fakeCall = () => {
        throw new Error('Can not find module');
    };
    const provider = new x.DizzyProvider('moduleName', 'fake', x.containerMock);
    assert.throws(() => {
        provider.fromModule().provide();
    });
});

test('fromModule() async uses require()', () => {
    const x = init();
    x.requireMock.fakeCall = name => `Module: ${name}`;
    const provider = new x.DizzyProvider('moduleName', 'fs', x.containerMock);
    return provider.fromModule().provideAsync().then(result => assert.equal(result, 'Module: fs'));
});

test('fromModule() async uses process.cwd() for relative modules', () => {
    const x = init();
    x.requireMock.fakeCall = name => `Module: ${name}`;
    const provider = new x.DizzyProvider('moduleName', './config.js', x.containerMock);
    return provider.fromModule().provideAsync().then(result => assert.equal(result, `Module: ${process.cwd()}/config.js`));
});

test('fromModule() async uses a specified folder for relative modules', () => {
    const x = init();
    x.requireMock.fakeCall = name => `Module: ${name}`;
    const provider = new x.DizzyProvider('moduleName', './config.js', x.containerMock);
    return provider.fromModule('/var/lib/modules/').provideAsync().then(result => assert.equal(result, 'Module: /var/lib/modules/config.js'));
});

test('fromModule() async rejects when a module can not be found', () => {
    const x = init();
    x.requireMock.fakeCall = () => {
        throw new Error('Can not find module');
    };
    const provider = new x.DizzyProvider('moduleName', 'fake', x.containerMock);
    return provider.fromModule().provideAsync().then(() => assert.fail(), () => {});
});

test('fromValue() sync is the default', () => {
    const x = init();
    assert.equal(x.provider.provide(), x.functionTest);
});

test('fromValue() sync works when used explicitly', () => {
    const x = init();
    assert.equal(x.provider.fromContainer().fromValue().provide(), x.functionTest);
});

test('fromValue() async is the default', () => {
    const x = init();
    return x.provider.provideAsync().then(y => assert.equal(y, x.functionTest));
});

test('fromValue() async works when used explicitly', () => {
    const x = init();
    return x.provider.fromContainer().fromValue().provideAsync().then(y => assert.equal(y, x.functionTest));
});

test('withContext sync sets null as the default context', () => {
    const x = init();
    x.provider.withContext().asFactory();
    x.containerMock.callResult = 'result from calling';
    assert.equal(x.provider.provide(), 'result from calling');
    assert.deepEqual(x.containerMock.calls, [['call', [x.functionTest, null, null]]]);
});

test('withContext sync calls the factory without overridden args', () => {
    const x = init();
    const context = {localContext: true};
    x.provider.withContext(context).asFactory();
    x.containerMock.callResult = 'result from calling';
    assert.equal(x.provider.provide(), 'result from calling');
    assert.deepEqual(x.containerMock.calls, [['call', [x.functionTest, null, context]]]);
});

test('withContext sync calls the factory with overridden args', () => {
    const x = init();
    const context = {localContext: true};
    x.provider.withContext(context).asFactory('test');
    x.containerMock.callResult = 'result from calling';
    assert.equal(x.provider.provide(), 'result from calling');
    assert.deepEqual(x.containerMock.calls, [['call', [x.functionTest, ['test'], context]]]);
});

test('withContext async sets null as the default context', () => {
    const x = init();
    x.provider.withContext().asFactory();
    x.containerMock.callAsyncResult = 'result from calling';
    return x.provider.provideAsync().then(result => {
        assert.equal(result, 'result from calling');
        assert.deepEqual(x.containerMock.calls, [['callAsync', [x.functionTest, null, null]]]);
    });
});

test('withContext async calls the factory without overridden args', () => {
    const x = init();
    const context = {localContext: true};
    x.provider.withContext(context).asFactory();
    x.containerMock.callAsyncResult = 'result from calling';
    return x.provider.provideAsync().then(result => {
        assert.equal(result, 'result from calling');
        assert.deepEqual(x.containerMock.calls, [['callAsync', [x.functionTest, null, context]]]);
    });
});

test('withContext async calls the factory with overridden args', () => {
    const x = init();
    const context = {localContext: true};
    x.provider.withContext(context).asFactory('test');
    x.containerMock.callAsyncResult = 'result from calling';
    return x.provider.provideAsync().then(result => {
        assert.equal(result, 'result from calling');
        assert.deepEqual(x.containerMock.calls, [['callAsync', [x.functionTest, ['test'], context]]]);
    });
});
