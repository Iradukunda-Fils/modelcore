import test from "node:test";
import assert from "node:assert/strict";
import { Base, Union, TypeValidationError } from "../index.ts";

/* NaN / Invalid Date rejection and primitive coercion. */

class Amounts extends Base {
  static schema = {
    amount: { type: Number, optional: true },
    when: { type: Date, optional: true },
    coercedAmount: { type: Number, coerce: true, optional: true },
    coercedLabel: { type: String, coerce: true, optional: true },
    coercedFlag: { type: Boolean, coerce: true, optional: true },
    coercedWhen: { type: Date, coerce: true, optional: true },
    numberOrDate: { type: Union(Number, Date), coerce: true, optional: true },
  };
}

test("Number rejects NaN, even though NaN's constructor is Number", () => {
  assert.throws(() => new Amounts({ amount: NaN }), TypeValidationError);
  assert.throws(() => new Amounts({ amount: 0 / 0 }), TypeValidationError);
  const a = new Amounts({ amount: 1 });
  assert.throws(() => { a.amount = NaN; }, TypeValidationError, "rejected on later writes too");
});

test("Number still accepts ordinary values, floats and negatives", () => {
  assert.equal(new Amounts({ amount: 19.99 }).amount, 19.99);
  assert.equal(new Amounts({ amount: -5 }).amount, -5);
  assert.equal(new Amounts({ amount: 0 }).amount, 0);
});

test("Date rejects an Invalid Date object", () => {
  assert.throws(() => new Amounts({ when: new Date("not a date") }), TypeValidationError);
  assert.ok(new Amounts({ when: new Date("2026-12-03") }).when instanceof Date);
});

test("coerce produces primitives, not boxed wrapper objects", () => {
  const a = new Amounts({ coercedAmount: "19.99", coercedLabel: 42, coercedFlag: 0 });
  assert.equal(typeof a.coercedAmount, "number");
  assert.equal(a.coercedAmount, 19.99);
  assert.equal(a.coercedLabel, "42");
  assert.equal(a.coercedFlag, false);
});

test("coerce to Number rejects blank and non-numeric strings instead of producing 0 or NaN", () => {
  assert.throws(() => new Amounts({ coercedAmount: "" }), TypeValidationError);
  assert.throws(() => new Amounts({ coercedAmount: "   " }), TypeValidationError);
  assert.throws(() => new Amounts({ coercedAmount: "12abc" }), TypeValidationError);
});

test("coerce to Date still parses strings and rejects unparseable ones", () => {
  assert.ok(new Amounts({ coercedWhen: "2026-12-03" }).coercedWhen instanceof Date);
  assert.throws(() => new Amounts({ coercedWhen: "nope" }), TypeValidationError);
});

test("Union coercion skips a candidate that yields NaN and tries the next type", () => {
  const a = new Amounts({ numberOrDate: "2026-12-03" });
  assert.ok(a.numberOrDate instanceof Date, "Number gives NaN, so Date is used");
  assert.equal(new Amounts({ numberOrDate: "7" }).numberOrDate, 7);
});

test("Union coercion with no matching type throws TypeValidationError, not a raw TypeError", () => {
  class Strict extends Base {
    static schema = { v: { type: Union(Number, Date), coerce: true } };
  }
  assert.throws(() => new Strict({ v: "neither" }), TypeValidationError);
});
