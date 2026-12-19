"use strict";

function unused() {
  return false;
}

module.exports = new Proxy(
  {},
  {
    get: function (_target, property) {
      if (property === "__esModule") {
        return true;
      }
      return unused;
    }
  }
);
