import Mustache from "mustache";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { template } from "./string";

const args = {
  customer: { name: "Anna <A>", "first-name": "Anna", ім: "Ганна" },
  "first-name": "Top",
  addons: [
    { name: "Massage", price: 20 },
    { name: "Mask", price: 0 },
  ],
  payments: [
    { amount: 10, isDeposit: true },
    { amount: 30, isDeposit: false },
  ],
  tags: ["a", "b"],
  count: 3,
  empty: [],
  canceled: false,
  nothing: null,
  "key with space": "spaced",
};

const legacyTemplates = [
  "Hi {{customer.name}}, {{{customer.name}}} {{&customer.name}}",
  "{{#addons}}- {{name}}: {{price}} ({{customer.name}})\n{{/addons}}",
  "{{^empty}}No addons{{/empty}}{{#empty}}never{{/empty}}",
  "{{#tags}}[{{.}}]{{/tags}}",
  "{{customer.first-name}} {{first-name}} {{customer.ім}} {{missing-key}}",
  "{{missing}}|{{customer.missing}}|{{nothing}}|{{nothing.deep}}|{{count}}",
  "{{! a comment }}{{key with space}}|{{customer.name.length}}",
  "{{#canceled}}yes{{/canceled}}{{^canceled}}no{{/canceled}}",
];

describe("template", () => {
  it("renders existing Mustache templates exactly as before", () => {
    for (const source of legacyTemplates) {
      assert.equal(template(source, args), Mustache.render(source, args));
      assert.equal(
        template(source, args, true),
        Mustache.render(source, args, {}, { escape: (value) => value }),
        source,
      );
    }
  });

  it("evaluates logic expressions in tags", () => {
    assert.equal(template('{{ count > 1 ? "many" : "one" }}', args), "many");
    assert.equal(template("{{ count * 2 }}", args), "6");
    assert.equal(
      template('{{ customer.nickname || "friend" }}', args),
      "friend",
    );

    assert.equal(template("{{ (!canceled) }}", args), "true");
    assert.equal(template("{{ tags.join(', ') }}", args), "a, b");
  });

  it("uses expressions as section conditions and loops", () => {
    assert.equal(
      template("{{#addons.length > 1}}several{{/addons.length > 1}}", args),
      "several",
    );

    assert.equal(
      template("{{^empty.length > 0}}none{{/empty.length > 0}}", args),
      "none",
    );

    assert.equal(
      template(
        "{{#payments.filter(p => p.isDeposit)}}{{amount}}{{/payments.filter(p => p.isDeposit)}}",
        args,
      ),
      "10",
    );
  });

  it("sees section item fields and outer args inside expressions", () => {
    assert.equal(
      template(
        '{{#addons}}{{ price > 0 ? name + " $" + price : name + " (free)" }};{{/addons}}',
        args,
      ),
      "Massage $20;Mask (free);",
    );

    assert.equal(
      template("{{#addons}}{{ count - price }},{{/addons}}", args),
      "-17,3,",
    );
  });

  it("escapes expression output unless plain text is requested", () => {
    assert.equal(
      template("{{ customer.name.toUpperCase() }}", args),
      "ANNA &lt;A&gt;",
    );

    assert.equal(
      template("{{ customer.name.toUpperCase() }}", args, true),
      "ANNA <A>",
    );
  });

  it("renders empty for failing, NaN and disallowed expressions", () => {
    assert.equal(template("{{ nothing.deep > 1 }}", args), "");
    assert.equal(template("{{ customer * 2 }}", args), "");
    assert.equal(template('{{ customer["constructor"] }}', args), "");
    assert.equal(
      template('{{ tags.constructor.constructor("return process")() }}', args),
      "",
    );

    assert.equal(template("{{ new Date() }}", args), "");
    assert.equal(template("{{ typeof count }}", args), "");
  });
});
