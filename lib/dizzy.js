'use strict';

module.exports = (BulkProvider, DizzyProvider, util) => {
    /**
     * Dependency injection container.
     *
     * Simple usage:
     *
     *     dizzy.register("a", "b");  // Registers the key "a" with value "b"
     *     dizzy.register("c", (...) => { return ...}).asFactory();
     *
     * See the README.md for far better documentation.
     */
    class Dizzy {
        /**
         * Initializes a new Map for the key/value pairs.
         */
        constructor() {
            this.registered = new Map();
        }

        /**
         * Call a function after resolving the arguments.
         *
         * @param {Function} callbackFn
         * @param {(Array|null)} [argsArray] What to inject - automatically detected
         * @param {Object} [contextObj=null]
         * @param {Array.<DizzyProvider>} [trail] Internal, finds circular dependencies
         * @return {*} Value from callback.
         */
        call(callbackFn, argsArray, contextObj, trail) {
            var argsResolved;

            if (!Array.isArray(argsArray)) {
                if (typeof argsArray === 'object' && argsArray) {
                    contextObj = argsArray;
                }

                argsArray = util.determineArgs(callbackFn);
            }

            argsResolved = argsArray.map(requirement => {
                return this.resolve(requirement, trail);
            });

            return callbackFn.apply(contextObj || null, argsResolved);
        }

        /**
         * Call a function asynchronously, waiting for any Promises to resolve.
         * Promises may be passed in through the `argsArray` or they may
         * be the values registered in the container.
         *
         * @param {Function} callbackFn
         * @param {(Array|null)} [argsArray] What to inject - automatically detected
         * @param {Object} [contextObj=null]
         * @param {Array.<DizzyProvider>} [trail] Internal, finds circular dependencies
         * @return {Promise.<*>} Value from callback.
         */
        callAsync(callbackFn, argsArray, contextObj, trail) {
            var args;

            if (!Array.isArray(argsArray)) {
                if (typeof argsArray === 'object' && argsArray) {
                    contextObj = argsArray;
                }

                try {
                    argsArray = util.determineArgs(callbackFn);
                } catch (e) {
                    return Promise.reject(e);
                }
            }

            args = argsArray.map(requirement => {
                return this.resolveAsync(requirement, trail);
            });

            return Promise.all(args).then(argsResolved => {
                return callbackFn.apply(contextObj || null, argsResolved);
            });
        }

        /**
         * Create an instance of a class using dependency injection
         * for each of the constructor's arguments.
         *
         * @param {Function} ClassFn
         * @param {Array} [argsArray] What to inject - automatically detected
         * @param {Array.<DizzyProvider>} [trail] Internal, finds circular dependencies
         * @return {Object}
         */
        instance(ClassFn, argsArray, trail) {
            var argsResolved;

            if (!Array.isArray(argsArray)) {
                argsArray = util.determineArgs(ClassFn);
            }

            argsResolved = argsArray.map(requirement => {
                return this.resolve(requirement, trail);
            });

            return util.newInstance(ClassFn, argsResolved);
        }

        /**
         * Async version of instance creation.  Returns a Promise that will
         * be fulfilled with the instance of the new object.
         *
         * @param {Function} ClassFn
         * @param {Array} [argsArray] What to inject - automatically detected
         * @param {Array.<DizzyProvider>} [trail] Internal, finds circular dependencies
         * @return {Promise.<Object>}
         */
        instanceAsync(ClassFn, argsArray, trail) {
            var args;

            if (!Array.isArray(argsArray)) {
                try {
                    argsArray = util.determineArgs(ClassFn);
                } catch (e) {
                    return Promise.reject(e);
                }
            }

            args = argsArray.map(requirement => {
                return this.resolveAsync(requirement, trail);
            });

            return Promise.all(args).then(argsResolved => {
                return util.newInstance(ClassFn, argsResolved);
            });
        }

        /**
         * Returns a boolean indicating if a given key has been registered or not.
         *
         * @param {*} key
         * @return {boolean}
         */
        isRegistered(key) {
            return this.registered.has(key);
        }

        /**
         * Provide an array listing every registered key.
         *
         * @return {Array}
         */
        list() {
            return Array.from(this.registered.keys());
        }

        /**
         * One half of the dependency injection system.  This is what everything
         * uses to register things to be injected.
         *
         * @param {*} key
         * @param {*} value
         * @return {DizzyProvider}
         */
        register(key, value) {
            var provider;

            provider = new DizzyProvider(key, value, this);
            this.registered.set(key, provider);

            return provider;
        }

        /**
         * Shorthand for registering several similar items.
         *
         * @param {(Object|Map)} mapping
         * @return {BulkProvider}
         */
        registerBulk(mapping) {
            var bulkProvider;

            bulkProvider = new BulkProvider();

            // An object may have a key called "forEach".
            if (
                typeof mapping.forEach === 'function' &&
                !Object.prototype.hasOwnProperty.call(mapping, 'forEach')
            ) {
                mapping.forEach((value, key) => {
                    var provider;

                    provider = this.register(key, value);
                    bulkProvider.addProvider(provider);
                });
            } else {
                Object.keys(mapping).forEach(key => {
                    var provider;

                    provider = this.register(key, mapping[key]);
                    bulkProvider.addProvider(provider);
                });
            }

            return bulkProvider;
        }

        /**
         * The other half of the resolver.  Given a key, go figure out and
         * make the value.  If the resulting value is a Promise, this
         * simply returns that Promise.
         *
         * @param {*} key
         * @param {Array.<DizzyProvider>} [trail] Internal, finds circular dependencies
         * @return {*}
         * @throws {Error} when supplied an invalid key
         */
        resolve(key, trail) {
            var provider;

            provider = this.registered.get(key);

            if (!provider) {
                throw new Error(`Invalid key: ${util.keyName(key)}`);
            }

            return provider.provide(trail);
        }

        /**
         * An async version of resolve().  This always returns a Promise
         * that resolves with the final value.
         *
         * @param {*} key
         * @param {Array.<DizzyProvider>} [trail] Internal, finds circular dependencies
         * @return {Promise.<*>}
         */
        resolveAsync(key, trail) {
            var provider;

            provider = this.registered.get(key);

            if (!provider) {
                return Promise.reject(
                    new Error(`Invalid key: ${util.keyName(key)}`)
                );
            }

            // By wrapping in a Promise, this always traps errors that
            // could be generated by providing the value.
            return new Promise(resolve => {
                resolve(provider.provideAsync(trail));
            });
        }
    }

    return Dizzy;
};
