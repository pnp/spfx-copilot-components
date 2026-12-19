const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

const previousLoader = require.extensions[".ts"];
require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(readFileSync(filename, "utf8"), {
    fileName: filename,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  module._compile(outputText, filename);
};
const { runAuditQuery } = require("../src/lib/audit-core/queries/runAuditQuery.ts");
if (previousLoader) require.extensions[".ts"] = previousLoader;
else delete require.extensions[".ts"];

function snapshot(overrides = {}) {
  return {
    principal: { id: "spfx", appId: "spfx-app", displayName: "SPFx" },
    permissions: [],
    apps: [],
    catalogs: [
      { url: "https://example.com/catalog", kind: "tenant", packageCount: 0 },
    ],
    issues: [],
    loadedAt: new Date("2026-12-10T00:00:00Z"),
    ...overrides,
  };
}

for (const intent of ["auditSummary", "unrequestedPermissions"]) {
  test(`${intent} reports partial coverage when no tenant catalog exists`, () => {
    const warning = "No tenant App Catalog is configured.";
    const result = runAuditQuery(
      snapshot({ catalogs: [], issues: [warning] }),
      { intent },
    );
    assert.equal(result.coverage.status, "partial");
    assert.equal(result.coverage.catalogCount, 0);
    assert.equal(result.coverage.readableCatalogCount, 0);
    assert.ok(result.warnings.includes(warning));
  });
}

test("incomplete site catalog discovery stays partial despite a readable tenant catalog", () => {
  const warning = "Site collection App Catalogs could not be listed: Forbidden";
  const result = runAuditQuery(snapshot({ issues: [warning] }), {
    intent: "auditSummary",
  });
  assert.equal(result.coverage.status, "partial");
  assert.equal(result.coverage.readableCatalogCount, 1);
  assert.deepEqual(result.warnings, [warning]);
});

test("an unreadable catalog stays partial even without a separate warning", () => {
  const result = runAuditQuery(
    snapshot({
      catalogs: [
        {
          url: "https://example.com/catalog",
          kind: "tenant",
          packageCount: 0,
          error: "Forbidden",
        },
      ],
    }),
    { intent: "auditSummary" },
  );
  assert.equal(result.coverage.status, "partial");
  assert.equal(result.coverage.readableCatalogCount, 0);
});

test("a successfully scanned empty catalog has complete coverage", () => {
  const result = runAuditQuery(snapshot(), { intent: "auditSummary" });
  assert.equal(result.coverage.status, "complete");
  assert.equal(result.coverage.readableCatalogCount, 1);
  assert.equal(result.coverage.scannedAppCount, 0);
  assert.equal(result.coverage.azureScanStatus, "disabled");
});
