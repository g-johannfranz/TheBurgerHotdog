import test from "node:test";
import assert from "node:assert/strict";
import { isoDate } from "./validation.js";

test("isoDate accepts real calendar dates", () => {
    assert.equal(isoDate("2024-02-29", "Selling date"), "2024-02-29");
});

test("isoDate rejects malformed and impossible dates", () => {
    for (const value of ["2024-2-09", "2024-02-30", "0000-01-01"]) {
        assert.throws(
            () => isoDate(value, "Selling date"),
            (error) => error.status === 400 && error.code === "INVALID_DATE",
        );
    }
});

test("isoDate allows an omitted optional date", () => {
    assert.equal(isoDate(null, "Expiration date", { optional: true }), null);
});
