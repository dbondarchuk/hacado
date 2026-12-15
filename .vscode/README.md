# TypeScript in the editor

Install the recommended [Microsoft TypeScript 7 extension](https://marketplace.visualstudio.com/items?itemName=TypeScriptTeam.native-preview),
then run **TypeScript: Enable TypeScript 7** and **Developer: Reload Window**.
Check the **TypeScript 7** output channel to confirm that the native language
server started. The enable setting alone does not install the extension; this
workspace previously kept running the TypeScript 6 server without it.

The editor uses the extension's bundled native compiler. The workspace's pinned
TypeScript 6 dependency remains available for builds, lint tools, and compiler API
scripts. Its `tsserver.maxMemory` setting only affects the older JavaScript server.
The native server has a `4GiB` Go soft memory target, which encourages garbage
collection rather than terminating the server at a fixed heap limit. Reload the
window after changing that target.

Dependency-wide package auto-import discovery is disabled. Completions for local
files and dependencies already used by the project remain available; a new
dependency may need its first import entered manually. Generated translations and
key declarations are excluded from import suggestions.

Keep shared AI types on `@hacado/ai-avo/contracts` and `@hacado/ai-core/types` so
UI projects do not load server implementations through root exports. Translation
generation emits JavaScript data with small declarations to keep message trees
out of TypeScript's source graph. `yarn test:typescript-boundaries` checks these
boundaries and runtime loading of generated messages.
