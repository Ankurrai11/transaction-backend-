const test = require("node:test");
const assert = require("node:assert/strict");

const Transaction = require("../src/model/Transaction");

test("valid transaction passes schema validation", () => {
    const transaction = new Transaction({
        reference: "ref-123",
        customerName: "A. Customer",
        amount: 25,
        status: "PENDING"
    });

    assert.equal(transaction.validateSync(), undefined);
});

test("invalid amount and status fail schema validation", () => {
    const transaction = new Transaction({
        reference: "ref-123",
        customerName: "A. Customer",
        amount: 0,
        status: "UNKNOWN"
    });

    const error = transaction.validateSync();

    assert.ok(error);
    assert.ok(error.errors.amount);
    assert.ok(error.errors.status);
});
