Dizzy - Dependency Injection
============================

Dizzy is a small dependency injection container. Register values, factories, classes and modules by name, and Dizzy passes them to the functions that need them. That keeps modules loosely coupled and makes it easy to replace dependencies in tests.

* Does not change your code: parameter names or an explicit list say what to inject.
* Does not hijack `require()`.
* Works with asynchronous factories and promises.
* Has no dependencies and includes TypeScript definitions.

[![npm version][npm-badge]][npm-link]
[![Test][test-badge]][test-link]


Usage
-----

    npm install dizzy

```js
const Dizzy = require("dizzy");
const dizzy = new Dizzy();

// A plain value
dizzy.register("port", 8000);

// A module
dizzy.register("http", "http").fromModule();

// A factory. The parameters are injected. It only runs once.
dizzy.register("server", (http, handler, port) => {
    return http.createServer(handler).listen(port);
}).asFactory().cached();

// A function that is provided as it is
dizzy.register("handler", (request, response) => {
    response.end("Hello world!");
});

// Nothing was created yet. This starts the server.
const server = dizzy.resolve("server");
server.close();
```

It is tested on the supported versions of Node.js and works with version 16 and newer.


### Many at Once

```js
dizzy.registerBulk({
    crypto: "crypto",
    fs: "fs"
}).fromModule();
```

For your own files, name the directory: `.fromModule(__dirname)`.


### Asynchronous

The `*Async` methods wait for every promise before injecting its value. The synchronous methods inject the promise itself, so avoid mixing them.

```js
dizzy.register("name", Promise.resolve("example"));
dizzy.register("config", async (name) => ({ name })).asFactory().cached();

dizzy.resolveAsync("config").then((config) => {
    console.log(config); // { name: 'example' }
});
```


### TypeScript

```ts
import Dizzy from "dizzy";

const container = new Dizzy();
container.register("port", 8000);

const port: number = container.resolve("port");
```

This needs `esModuleInterop`, which is on by default for most module settings. Resolved values have the type `any`.


How Parameters Are Found
------------------------

Dizzy reads the source code of the function or class and uses the parameter names as keys. List the keys instead when that does not work:

```js
dizzy.register("sum", (a, b) => a + b).asFactory("port", "port");
console.log(dizzy.resolve("sum")); // 16000
```

List them when:

* the code is minified in a way that renames parameters
* parameters have default values or use destructuring or `...rest`, which throws an error when you do not list the keys
* the key is not a valid variable name

A class without a constructor uses the one it inherits.

A parameter named `_` in an arrow function without parentheses, `_ => ...`, is not injected.


Container
---------

### `dizzy.register(key, value)`

Registers a value and returns a [provider](#provider), which has methods to change how the value is retrieved. Keys may be anything. Registering a key again replaces it, but cached values that were already made with the old one are not updated.

### `dizzy.registerBulk(mapping)`

Registers every property of an object or every entry of a `Map`. The methods of the returned provider apply to all of them.

### `dizzy.resolve(key)`, `dizzy.resolveAsync(key)`

Returns the value, or a promise of the value. Throws or rejects when a key is not registered or when there is a circular dependency. The error lists the keys: `Circular dependency: a -> b -> a`. Calls to `dizzy.resolve()` that you make inside a factory are not part of that check.

### `dizzy.call(fn, [keys], [context])`, `dizzy.callAsync(fn, [keys], [context])`

Calls a function with injected parameters and returns its result.

```js
dizzy.call((port) => console.log(port)); // 8000
dizzy.call((number) => console.log(number), ["port"]); // 8000
```

### `dizzy.instance(Class, [keys])`, `dizzy.instanceAsync(Class, [keys])`

Creates an instance of a class with injected constructor parameters.

### `dizzy.isRegistered(key)`

Returns `true` when the key is registered.

### `dizzy.list()`

Returns an array of every registered key.


Provider
--------

Pick where the value comes from, what to do with it and any options. The last `from*` and the last `as*` method win.

| Method | Meaning |
|--------|---------|
| `.fromValue()` | Use the registered value. This is the default. |
| `.fromContainer()` | The value is another key in the container. |
| `.fromModule([baseDir])` | The value is a module for `require()`. Names that start with `.` are relative to `baseDir`, or to the current directory. Other names are found from where Dizzy is installed. ES modules provide the whole module, so a default export is its `default` property. Use `resolveAsync()` for ES modules with a top-level `await`, and for all of them before Node.js 20.19. |
| `.asValue()` | Provide it unchanged. This is the default. |
| `.asFactory([key, ...])` | Call it and provide the result. |
| `.asInstance([key, ...])` | Provide a new instance of the class. |
| `.cached([enabled])` | Make the value once and keep it. Failures are not kept. |
| `.withContext(object)` | Set `this` for a factory. |

```js
class Service {
    constructor(port) {
        this.port = port;
    }
}

dizzy.register("Service", Service);
dizzy.register("service", "Service").fromContainer().asInstance().cached();
console.log(dizzy.resolve("service").port); // 8000
console.log(dizzy.resolve("service") === dizzy.resolve("service")); // true
```

A cached value can not be resolved synchronously while it is being resolved asynchronously. That throws an error.


Plugins
-------

`Dizzy.DizzyProvider` and `Dizzy.BulkProvider` are the classes used above. Plugins, such as [dizzy-promisify-bluebird](https://github.com/tests-always-included/dizzy-promisify-bluebird), can extend them. When you override `resolve()` or `resolveAsync()`, pass all arguments to the original method so circular dependencies are found.


License
-------

[MIT](LICENSE.md)


[npm-badge]: https://img.shields.io/npm/v/dizzy.svg
[npm-link]: https://www.npmjs.com/package/dizzy
[test-badge]: https://github.com/tests-always-included/dizzy/actions/workflows/test.yml/badge.svg
[test-link]: https://github.com/tests-always-included/dizzy/actions/workflows/test.yml
