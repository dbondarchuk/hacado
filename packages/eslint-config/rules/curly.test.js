const { describe, it } = require("node:test");
const { RuleTester } = require("eslint");
const { builtinRules } = require("eslint/use-at-your-own-risk");

const tester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
});

describe("multiline control statement braces", () => {
  it("allows single-line bodies and fixes bodies on another line", () => {
    tester.run("curly", builtinRules.get("curly"), {
      valid: [
        "if (options.signal.aborted) onAbort();",
        "if (ready) { run(); } else fail();",
        "if (ready) {\n  run();\n} else {\n  fail();\n}",
        "if (\n  ready\n) run();",
      ].map((code) => ({ code, options: ["multi-line"] })),
      invalid: [
        {
          code: "if (ready)\n  run();\nelse fail();",
          output: "if (ready)\n  {run();}\nelse fail();",
          options: ["multi-line"],
          errors: [{ messageId: "missingCurlyAfterCondition" }],
        },
        {
          code: "if (ready) run();\nelse\n  fail();",
          output: "if (ready) run();\nelse\n  {fail();}",
          options: ["multi-line"],
          errors: [{ messageId: "missingCurlyAfter" }],
        },
        {
          code: "while (ready)\n  run();",
          output: "while (ready)\n  {run();}",
          options: ["multi-line"],
          errors: [{ messageId: "missingCurlyAfterCondition" }],
        },
      ],
    });
  });
});
