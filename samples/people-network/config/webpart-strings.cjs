"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const source = fs.readFileSync(
  path.join(__dirname, "../lib/webparts/peopleNetwork/loc/en-us.js"),
  "utf8"
);
const sandbox = { module: { exports: {} } };
sandbox.define = function define(_deps, factory) {
  sandbox.module.exports = factory();
};
vm.runInNewContext(source, sandbox);
module.exports = sandbox.module.exports;
