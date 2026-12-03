import test from "node:test";
import assert from "node:assert/strict";
import { Base, RangeError, TypeValidationError } from "../index.ts";

/* Open records: `values` on Object and Map validates every entry, like Array items. */

class Scoreboard extends Base {
  static schema = {
    byPlayer: { type: Object, values: { type: Number, min: 0 } },
    byTeam: { type: Map, values: { type: Number, min: 0 } },
  };
}

const board = () => new Scoreboard({ byPlayer: { ana: 3 }, byTeam: new Map([["red", 10]]) });

test("Object record validates every own key on construction", () => {
  assert.equal(board().byPlayer.ana, 3);
  assert.throws(() => new Scoreboard({ byPlayer: { ana: -1 }, byTeam: new Map() }), RangeError);
  assert.throws(() => new Scoreboard({ byPlayer: { ana: "3" }, byTeam: new Map() }), TypeValidationError);
});

test("Object record validates keys added later", () => {
  const b = board();
  b.byPlayer.ben = 5;
  assert.equal(b.byPlayer.ben, 5);
  assert.throws(() => { b.byPlayer.cal = -1; }, RangeError);
  assert.equal("cal" in b.byPlayer, false);
});

test("Object record treats inherited names like any other key", () => {
  const b = board();
  b.byPlayer.constructor = 7;
  assert.equal(b.byPlayer.constructor, 7);
  assert.throws(() => { b.byPlayer.toString = "x"; }, TypeValidationError);
});

test("Map record validates entries on construction and on set()", () => {
  const b = board();
  assert.equal(b.byTeam.get("red"), 10);
  b.byTeam.set("blue", 7);
  assert.equal(b.byTeam.get("blue"), 7);
  assert.throws(() => b.byTeam.set("green", -1), RangeError);
  assert.equal(b.byTeam.has("green"), false);
  assert.throws(() => new Scoreboard({ byPlayer: {}, byTeam: new Map([["red", -1]]) }), RangeError);
});

test("keys/properties take precedence over values", () => {
  class Fixed extends Base {
    static schema = {
      data: { type: Object, keys: { n: { type: Number } }, values: { type: String } },
    };
  }
  assert.equal(new Fixed({ data: { n: 1 } }).data.n, 1);
});

test("open record keeps a JSON \"__proto__\" key as data and never swaps the prototype", () => {
  class Prefs extends Base {
    static schema = { byKey: { type: Object, values: { type: Number } } };
  }
  const payload = JSON.parse('{"byKey": {"__proto__": 1, "ok": 2}}');
  const prefs = new Prefs(payload);
  assert.equal(Object.getPrototypeOf(prefs.byKey), Object.getPrototypeOf({}), "prototype unchanged");
  assert.deepEqual(Object.keys(prefs.byKey).sort(), ["__proto__", "ok"]);
  assert.equal(Object.getOwnPropertyDescriptor(prefs.byKey, "__proto__").value, 1);
  assert.equal({}.ok, undefined, "Object.prototype not polluted");

  prefs.byKey["__proto__"] = 3;
  assert.equal(Object.getOwnPropertyDescriptor(prefs.byKey, "__proto__").value, 3, "later writes stay own data too");
  assert.throws(() => { prefs.byKey["__proto__"] = "x"; }, TypeValidationError);
});
