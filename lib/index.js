'use strict';

var BulkProvider, DizzyProvider, path, util;

path = require('path');
util = require('./util');
BulkProvider = require('./bulk-provider')();
DizzyProvider = require('./dizzy-provider')(path, require, util);
module.exports = require('./dizzy')(BulkProvider, DizzyProvider, util);
module.exports.BulkProvider = BulkProvider;
module.exports.DizzyProvider = DizzyProvider;

// For `import` statements that are compiled to use `.default`.
module.exports.default = module.exports;
