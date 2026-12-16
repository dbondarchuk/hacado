const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const path = require("node:path");
const { test } = require("node:test");

// Run after building the workers. Load the actual bundles without starting
// queues or HTTP servers, in a runtime where Next.js is unavailable.
const workers = {
  "job-processor": "startBullMQJobProcessorApp",
  "notification-sender": "startBullMQNotificationSenderApp",
  "app-external-server": "startServer",
  "domain-checker": "startServer",
  "link-shortener": "startServer",
  "avo-worker": "module-scope",
};

for (const [worker, bootstrap] of Object.entries(workers)) {
  test(`${worker} initializes without Next.js`, () => {
    const bundle = path.resolve(__dirname, `../apps/${worker}/dist/index.js`);
    const result = spawnSync(
      process.execPath,
      [
        "-e",
        `
      const assert = require('node:assert/strict');
      const fs = require('node:fs');
      const Module = require('node:module');
      const filename = process.argv[1];
      const source = fs.readFileSync(filename, 'utf8');
      let importSource;
      if (process.argv[2] === 'module-scope') {
        // This worker starts at module scope. Keep its imports and definitions,
        // stopping before registry creation and Redis/HTTP initialization.
        const boundary = source.lastIndexOf('// src/index.ts');
        assert.ok(boundary > 0, 'Expected the worker entry boundary');
        assert.ok(source.slice(boundary).includes('new JobRegistry()'));
        importSource = source.slice(0, boundary);
      } else {
        const bootstrap = process.argv[2] + '().catch(';
        assert.equal(source.split(bootstrap).length, 2, 'Expected one bootstrap');
        importSource = source.replace(bootstrap, 'Promise.resolve().catch(');
      }
      const load = Module._load;
      Module._load = function(id, ...args) {
        if (id === 'next' || id.startsWith('next/')) {
          throw new Error('Worker requires Next.js: ' + id);
        }
        return load.call(this, id, ...args);
      };
      const read = fs.readFileSync;
      fs.readFileSync = function(file, ...args) {
        if (/(^|[\\\\/])\\.env(?:\\.|$)/.test(String(file))) return '';
        return read.call(this, file, ...args);
      };
      const compiled = new Module(filename, module);
      compiled.filename = filename;
      compiled.paths = Module._nodeModulePaths(require('node:path').dirname(filename));
      compiled._compile(importSource, filename);
    `,
        bundle,
        bootstrap,
      ],
      { encoding: "utf8", timeout: 30_000 },
    );
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr || result.stdout);
  });
}
