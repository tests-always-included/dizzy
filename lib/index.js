'use strict';

var BulkProvider, DizzyProvider, path, url, util;

path = require('path');
url = require('url');
util = require('./util');
BulkProvider = require('./bulk-provider')();
DizzyProvider = require('./dizzy-provider')(path, require, util, name => {
    // Files need a URL and the extension, which `require.resolve()` finds.
    if (path.isAbsolute(name)) {
        name = url.pathToFileURL(require.resolve(name)).href;
    }

    return import(name);
});
module.exports = require('./dizzy')(BulkProvider, DizzyProvider, util);
module.exports.BulkProvider = BulkProvider;
module.exports.DizzyProvider = DizzyProvider;

// For `import` statements that are compiled to use `.default`.
module.exports.default = module.exports;
