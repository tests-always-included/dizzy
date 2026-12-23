'use strict';

/**
 * Finds the parameter list in the source of a function.  This does not parse
 * JavaScript.  Default values, destructuring and rest parameters do not match.
 *
 * @param {string} str
 * @return {(string|null)}
 */
function findParameters(str) {
    var match;

    // Normal function and old classes
    match = str.match(/^(?:async[\s\w]+)?function[^(]*\(([\s\w$\u0080-\uffff,]*?)\)/);

    if (!match && str.match(/^class[\s{]/)) {
        // ES6 classes
        match = str.match(/[\s}{;]constructor\s*\(([\s\w$\u0080-\uffff,]*?)\)/);
    } else {
        if (!match) {
            // ES6 arrow functions with parenthesis
            match = str.match(/^(?:async\s*)?\(([\s\w$\u0080-\uffff,]*?)\)[\s]*=>/);
        }

        if (!match) {
            // ES6 arrow functions without parenthesis
            match = str.match(/^(?:async\s+)?([^=\s(]*)[\s]*=>/);

            if (match && match[1] === '_') {
                match[1] = '';
            }
        }

        if (!match) {
            // ES6 class methods
            match = str.match(/^(?:(?:async|get|set)\s+)?(?:\*\s*)?(?:\[[\s\S]*?\]|[^\s(]*)\s*\(([\s\w$\u0080-\uffff,]*?)\)[\s]*{/);
        }
    }

    return match ? match[1] : null;
}

/**
 * Removes comments from source code, leaving strings alone.
 *
 * @param {string} str
 * @return {string}
 */
function removeComments(str) {
    return str.replace(/(["'`])(?:\\[\s\S]|(?!\1)[^\\])*\1|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, match => {
        return match.charAt(0) === '/' ? ' ' : match;
    }).trim();
}

/**
 * Determines if the source is a class that does not have its own constructor.
 *
 * @param {string} str Source code without comments
 * @return {boolean}
 */
function isClassWithoutConstructor(str) {
    var withoutStrings;

    if (!str.match(/^class[\s{]/)) {
        return false;
    }

    withoutStrings = str.replace(/(["'`])(?:\\[\s\S]|(?!\1)[^\\])*\1/g, '""');

    return !withoutStrings.match(/[\s}{;]constructor\s*\(/);
}

/**
 * Finds the class that another class extends.
 *
 * @param {Function} ClassFn
 * @return {(Function|null)}
 */
function parentClass(ClassFn) {
    var parent;

    parent = Object.getPrototypeOf(ClassFn);

    return parent === Function.prototype ? null : parent;
}

/**
 * Finds the arguments for something that is callable.
 *
 * @param {Function} callable
 * @return {Array} arguments
 * @throws {Error} when the parameters are not a list of names
 */
function determineArgs(callable) {
    var cleaned, parameters, str;

    if (typeof callable !== 'function') {
        return [];
    }

    str = Function.prototype.toString.call(callable).trim();
    parameters = findParameters(str);

    if (parameters === null) {
        // Comments are only removed when necessary because a regular
        // expression in the code could look like a comment.
        cleaned = removeComments(str);
        parameters = findParameters(cleaned);
    }

    if (parameters === null) {
        if (isClassWithoutConstructor(cleaned)) {
            // The parent's constructor is used. This ends with a class that
            // has no parent, whose prototype is not a class.
            return determineArgs(parentClass(callable));
        }

        throw new Error(
            `Can not find the names of the parameters because of a default value, destructuring or a rest parameter. List the keys instead, such as .asFactory("key") or .asInstance("key"): ${cleaned.replace(/\s+/g, ' ').slice(0, 80)}`
        );
    }

    return parameters
        .split(',')
        .map(arg => {
            return arg.trim();
        })
        .filter(arg => {
            return arg;
        });
}

/**
 * Keys may be anything, including things that can not be converted to
 * strings.  This is for error messages.
 *
 * @param {*} key
 * @return {string}
 */
function keyName(key) {
    try {
        return String(key);
    } catch (e) {
        return Object.prototype.toString.call(key);
    }
}

/**
 * Adds a provider to the trail, which is the list of providers that are
 * being resolved and led to this one.
 *
 * A provider that is needed again before it was resolved would never finish.
 * This also happens indirectly: when a cached provider is being resolved by
 * someone else, it could be waiting for something in this trail.
 *
 * @param {DizzyProvider} provider
 * @param {Array.<DizzyProvider>} [trail]
 * @return {Array.<DizzyProvider>}
 * @throws {Error} when there is a circular dependency
 */
function extendTrail(provider, trail) {
    var route, seen;

    /**
     * Finds the way back from a provider to anything in the trail.
     *
     * @param {DizzyProvider} from
     * @return {(Array.<DizzyProvider>|null)}
     */
    function findRoute(from) {
        var found;

        if (trail.indexOf(from) !== -1) {
            return [from];
        }

        seen.add(from);

        for (const next of from.waitingFor) {
            found = seen.has(next) ? null : findRoute(next);

            if (found) {
                return [from].concat(found);
            }
        }

        return null;
    }

    // Not an array when a resolve function is used as a callback, such as
    // with Array.prototype.map().
    if (!Array.isArray(trail)) {
        return [provider];
    }

    seen = new Set();
    route = findRoute(provider);

    if (route) {
        route = trail.slice(trail.indexOf(route[route.length - 1])).concat(route);

        throw new Error(
            `Circular dependency: ${route.map(item => keyName(item.key)).join(' -> ')}`
        );
    }

    return trail.concat([provider]);
}

/**
 * Creates a new instance of an object.  This is an ES5 variant of the ES6
 * spread operator when used in something like this
 *
 *   new ClassName(...args)
 *
 * @param {Function} ClassFn
 * @param {Array} args
 * @return {Object}
 */
function newInstance(ClassFn, args) {
    return new (Function.prototype.bind.apply(ClassFn, [null].concat(args)))();
}

module.exports = {
    determineArgs,
    extendTrail,
    keyName,
    newInstance
};
