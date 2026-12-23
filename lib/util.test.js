'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const util = require('./util');

/**
 * Sample ES6 class, with the constructor not listed first and other
 * tricky functions.
 */
class Es6Class {
    deconstructor(wrong) {
        return wrong;
    }

    constructor(right, correct) {
        return right + correct;
    }

    reconstructor(incorrect) {
        return incorrect;
    }

    subconstructor(wrong, bad) {
        return wrong + bad;
    }
}

/**
 * Sample ES6 class with a static member, minified
 */
class Es6ClassStatic {
    static name='Es6ClassStatic';constructor(right,correct){return right+correct;}
}

test('determineArgs() is a function', () => {
    assert.ok(util.determineArgs instanceof Function);
});

test('determineArgs() works when passed a non-callable thing', () => {
    assert.deepEqual(util.determineArgs(123), []);
});

test('determineArgs() parses a normal function with no arguments', () => {
    assert.deepEqual(util.determineArgs(function f() {
        return true;
    }), []);
});

test('determineArgs() works with old classes', () => {
    /**
     * Old class
     *
     * @param {*} left
     * @param {*} right
     * @return {*}
     */
    function oldClass(left, right) {
        return 3 * right === left;
    }

    assert.deepEqual(util.determineArgs(oldClass), [
        'left',
        'right'
    ]);
});

test('determineArgs() works with new classes', () => {
    assert.deepEqual(util.determineArgs(Es6Class), ['right', 'correct']);
});

test('determineArgs() works with new classes with a static property', () => {
    assert.deepEqual(util.determineArgs(Es6ClassStatic), ['right', 'correct']);
});

test('determineArgs() works with new class methods that have a single argument', () => {
    const x = new Es6Class();
    assert.deepEqual(util.determineArgs(x.reconstructor), ['incorrect']);
});

test('determineArgs() works with new class methods that have multiple arguments', () => {
    const x = new Es6Class();
    assert.deepEqual(util.determineArgs(x.subconstructor), ['wrong', 'bad']);
});

function mockToString(expectedString) {
    var toString = Function.prototype.toString;
    // eslint-disable-next-line
    Function.prototype.toString = () => {
        return expectedString;
    };
    try {
        return util.determineArgs(() => {});
    } finally {
        // eslint-disable-next-line
        Function.prototype.toString = toString;
    }
}

test('determineArgs() parses an arrow function with one argument', () => {
    assert.deepEqual(mockToString('(test) => test'), ['test']);
});

test('determineArgs() parses a normal function with three arguments', () => {
    assert.deepEqual(mockToString('function f(dk, lmn, moose) {\nreturn true;\n}'), ['dk', 'lmn', 'moose']);
});

test('determineArgs() parses a condensed function with one argument', () => {
    assert.deepEqual(mockToString('function(a){'), ['a']);
});

test('determineArgs() parses a terrible function with two arguments', () => {
    assert.deepEqual(mockToString('\n  function \n\t somename \n\t ( \n\t mouse \n\t , \n\t cat \n\t ) \n\t {'), ['mouse', 'cat']);
});

test('determineArgs() parses condensed arrow functions', () => {
    assert.deepEqual(mockToString('(x,y)=>{'), ['x', 'y']);
});

test('determineArgs() parses condensed arrow functions with no parenthesis', () => {
    assert.deepEqual(mockToString('x=>{'), ['x']);
});

test('determineArgs() parses condensed arrow functions with underscore', () => {
    assert.deepEqual(mockToString('_=>{'), []);
});

test('determineArgs() parses condensed arrow functions with no arguments', () => {
    assert.deepEqual(mockToString('()=>{'), []);
});

test('determineArgs() handles ES6 classes without a constructor', () => {
    assert.deepEqual(mockToString('class Test {\n    methodName(wrong) {\n        return wrong;\n    }\n}'), []);
});

test('determineArgs() understands objects with mixed functions', () => {
    assert.deepEqual(mockToString('(config) => {\n    return { x: function (thing) { return [config,thing];}};\n}'), ['config']);
});

test('determineArgs() parses a rewrapped function that is used for coverage', () => {
    assert.deepEqual(mockToString('(a)=>{return{f(b){}}}'), ['a']);
});

test('determineArgs() parses an async function', () => {
    assert.deepEqual(mockToString('async function(a){'), ['a']);
});

test('determineArgs() parses an async arrow function with parentheis', () => {
    assert.deepEqual(mockToString('async (a)=>{'), ['a']);
});

test('determineArgs() parses an async arrow function without parenthesis', () => {
    assert.deepEqual(mockToString('async a=>{'), ['a']);
});

[
    ['a dollar sign in a function', 'function ($http, a$) {}', ['$http', 'a$']],
    ['a dollar sign in an arrow function', '($a) => {}', ['$a']],
    ['a dollar sign in a constructor', 'class A { constructor($a) {} }', ['$a']],
    ['Unicode names', 'function (caf\u00e9) {}', ['caf\u00e9']],
    ['a trailing comma', 'function (\n    a,\n    b,\n) {}', ['a', 'b']],
    ['comments between parameters', 'function (a, /* second */ b, // third\n c) {}', ['a', 'b', 'c']],
    ['comments before an arrow', '(a /* one */) => a', ['a']],
    ['strings that look like comments', 'class A{u="http://x";constructor(/* 1 */ a){}}', ['a']],
    ['an async method', 'async load(config) {}', ['config']],
    ['a generator method', '*load(config) {}', ['config']],
    ['an async arrow function without spaces', 'async(a)=>{}', ['a']],
    ['a class without a name', 'class{constructor(a){}}', ['a']],
    ['a space before the parameters of a method', 'load (config) {}', ['config']],
    ['a method with a computed name', '[name()](config) {}', ['config']],
    ['a getter', 'get x() {}', []],
    ['native functions', 'function push() { [native code] }', []],
    ['a class that only mentions a constructor', 'class A { a = "x constructor(b = 1)"; /* constructor(c = 1) */ d() { this.constructor(1 + 1); } }', []]
].forEach(([name, source, expected]) => {
    test(`determineArgs() handles ${name}`, () => {
        assert.deepEqual(mockToString(source), expected);
    });
});

[
    ['a default value', 'function (a, b = 2) {}'],
    ['a default value in an arrow function', '(a, b = 2) => a'],
    ['a default value that is a function', '(a, b = function () {}) => a'],
    ['a default value in an async function', 'async (a = 1) => a'],
    ['a default value in a method', 'load(a = 1) {}'],
    ['a default value in a constructor', 'class A { constructor(a = 1) {} }'],
    ['a rest parameter', 'function (a, ...b) {}'],
    ['a rest parameter in an arrow function', '(...b) => b'],
    ['a rest parameter in a constructor', 'class A extends B { constructor(...args) { super(...args); } }'],
    ['destructuring', 'function ({a}) {}'],
    ['destructuring in an arrow function', '({a})=>a'],
    ['array destructuring in an async arrow function', 'async([a])=>a']
].forEach(([name, source]) => {
    test(`determineArgs() throws for ${name}`, () => {
        assert.throws(() => mockToString(source), err => {
            return /List the keys instead/.test(err.message) && err.message.includes(source);
        });
    });
});

test('determineArgs() uses the inherited constructor', () => {
    class Parent {
        constructor(a, b) {
            this.ab = [a, b];
        }
    }
    class Child extends Parent {}
    class Grandchild extends Child {
        method() {}
    }
    class Own extends Parent {
        constructor(c) {
            super(c, c);
        }
    }
    class ChildOfOwn extends Own {}
    function OldParent(d) {
        this.d = d;
    }
    class ChildOfOld extends OldParent {}
    class Unclear extends Parent {
        constructor(...args) {
            super(...args);
        }
    }

    assert.deepEqual(util.determineArgs(Child), ['a', 'b']);
    assert.deepEqual(util.determineArgs(Grandchild), ['a', 'b']);
    assert.deepEqual(util.determineArgs(ChildOfOwn), ['c']);
    assert.deepEqual(util.determineArgs(ChildOfOld), ['d']);
    assert.deepEqual(util.determineArgs(class extends Map {}), []);
    assert.deepEqual(util.determineArgs(class extends null {}), []);
    assert.throws(() => util.determineArgs(class extends Unclear {}), /List the keys instead/);
});

test('keyName() handles anything', () => {
    assert.equal(util.keyName('a'), 'a');
    assert.equal(util.keyName(null), 'null');
    assert.equal(util.keyName(Symbol('a')), 'Symbol(a)');
    assert.equal(util.keyName(Object.create(null)), '[object Object]');
});
