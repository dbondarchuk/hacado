import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluate } from "../documents/helpers/evaluate";

const args = {
  addons: [{ price: 10 }, { price: 0 }],
  payments: [
    { amount: 20, isDeposit: true, isGiftCard: false },
    { amount: 0, isDeposit: false, isGiftCard: true },
  ],
  member: { jobTitle: "Stylist" },
  service: { name: "Demo service" },
  status: "confirmed",
  confirmed: true,
  canceled: false,
  declined: false,
  totalAmountPaid: 0,
  discount: { discountAmount: 5 },
  package: { name: "Gold" },
  media: { index: 1, type: "photo" },
  mediaIndex: 5,
};

const passes = (code: string, expected: unknown) =>
  assert.deepEqual(evaluate(code, args), expected, code);

const blocked = (code: string) => {
  let result: unknown;
  try {
    result = evaluate(code, args);
  } catch {
    return;
  }

  assert.ok(
    result === undefined ||
      result === null ||
      typeof result === "boolean" ||
      typeof result === "number" ||
      typeof result === "string",
    `${code} leaked ${typeof result}`,
  );

  if (typeof result === "string") {
    assert.ok(!/function|\[native code\]/.test(result), `${code} leaked`);
  }
};

describe("evaluate: documented expressions", () => {
  it("handles conditions from the docs", () => {
    passes("addons.length > 0", true);
    passes("addons.length > 1", true);
    passes("addons.length", 2);
    passes("member && member.jobTitle", "Stylist");
    passes("member?.jobTitle", "Stylist");
    passes("missing?.jobTitle", undefined);
    passes('service.name === "Demo service"', true);
    passes('status === "confirmed"', true);
    passes("totalAmountPaid === 0", true);
    passes("!canceled && !declined", true);
    passes("confirmed && addons.length", 2);
    passes("discount && discount.discountAmount > 0", true);
    passes("payments.some(payment => payment.isDeposit)", true);
    passes("payments.some(payment => payment.isGiftCard)", true);
    passes("package.name", "Gold");
  });

  it("handles loop values from the docs", () => {
    passes("payments.filter(payment => payment.isDeposit)", [args.payments[0]]);

    passes("payments.filter(payment => payment.amount > 0).length", 1);
    passes("addons.filter(addon => addon.price > 0)", [args.addons[0]]);
  });

  it("handles style expressions", () => {
    passes('media.index % 4 === 1 ? "23rem" : "14rem"', "23rem");
    passes("`${mediaIndex * 2}rem`", "10rem");
    passes("Math.max(10, mediaIndex * 3)", 15);
    passes("Number('4') + 1", 5);
    passes("media.type.toUpperCase()", "PHOTO");
  });

  it("throws on unknown paths like JavaScript", () => {
    assert.throws(() => evaluate("missing.jobTitle", args));
  });
});

describe("evaluate: escape attempts", () => {
  it("cannot reach globals or constructors", () => {
    blocked("this.process");
    blocked("this");
    blocked("process");
    blocked("globalThis");
    blocked("constructor");
    blocked("constructor.constructor('return process')()");
    blocked("addons.constructor");
    blocked("addons.constructor.constructor('return process')()");
    blocked("addons.filter.constructor('return process')()");
    blocked("[].filter.constructor('return process')()");
    blocked("addons['constructor']['constructor']('return process')()");
    blocked("addons.__proto__");
    blocked("member.__proto__.toString");
    blocked("''.constructor");
    blocked("Math.constructor");
    blocked("Math.max.constructor('return process')()");
    blocked("Function('return process')()");
    blocked("eval('process')");
    blocked("new Function('return process')");
    blocked("member.toString()");
    blocked("addons.push(1)");
    blocked("(() => process)()");
    blocked("typeof process");
    blocked("a = 1");
  });

  it("enforces limits", () => {
    assert.throws(() => evaluate("1 + ".repeat(600) + "1", args));
    assert.throws(() => evaluate("'a'.padStart(100000)", args));
    assert.throws(() =>
      evaluate(
        "[1,2,3,4,5,6,7,8,9,10].map(a => [1,2,3,4,5,6,7,8,9,10].map(b => [1,2,3,4,5,6,7,8,9,10].map(c => [1,2,3,4,5,6,7,8,9,10].map(d => [1,2,3,4,5,6,7,8,9,10].map(e => a+b+c+d+e)))))",
        args,
      ),
    );
  });
});

describe("evaluate: seeded random", () => {
  it("is stable for the same seed and varies across seeds", () => {
    const first = evaluate("random(3)", {});
    assert.equal(evaluate("random(3)", {}), first);
    assert.ok(first >= 0 && first < 1);

    const values = new Set(
      Array.from({ length: 20 }, (_, i) => evaluate(`random(${i})`, {})),
    );

    assert.ok(values.size > 15);
    assert.equal(evaluate("random('abc')", {}), evaluate('random("abc")', {}));
  });

  it("returns whole numbers in range and picks list items", () => {
    for (let i = 0; i < 50; i++) {
      const n = evaluate(`randomInt(12, 24, ${i})`, {});
      assert.ok(Number.isInteger(n) && n >= 12 && n <= 24);
    }

    assert.ok(
      ["a", "b", "c"].includes(
        evaluate("pick(['a', 'b', 'c'], media.type)", args),
      ),
    );

    assert.equal(evaluate("pick([], 1)", {}), undefined);
    assert.throws(() => evaluate("randomInt(5, 1, 0)", {}));
  });
});
