const test = require("node:test");
const assert = require("node:assert/strict");

const Transaction = require("../src/model/Transaction");
const {
    createTransaction,
    getTransactions
} = require("../src/controllers/transactionController");

const createResponse = () => ({
    statusCode: null,
    body: null,
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    }
});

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

test("create rejects invalid input without writing to the database", async () => {
    const response = createResponse();

    await createTransaction(
        {
            body: {
                reference: "ref-123",
                customerName: "A. Customer",
                amount: 0,
                status: "PENDING"
            }
        },
        response
    );

    assert.equal(response.statusCode, 400);
    assert.match(response.body.message, /Amount must be greater than zero/);
});

test("transaction listing applies safe search, status, and pagination", async () => {
    const originalFind = Transaction.find;
    const originalCountDocuments = Transaction.countDocuments;
    let capturedFilter;
    let capturedSort;
    let capturedSkip;
    let capturedLimit;
    const transactions = [{ reference: "ref-1" }];

    Transaction.find = (filter) => {
        capturedFilter = filter;
        return {
            sort(value) {
                capturedSort = value;
                return this;
            },
            skip(value) {
                capturedSkip = value;
                return this;
            },
            limit(value) {
                capturedLimit = value;
                return Promise.resolve(transactions);
            }
        };
    };
    Transaction.countDocuments = async () => 11;

    try {
        const response = createResponse();
        await getTransactions(
            {
                query: {
                    page: "2",
                    limit: "5",
                    status: "PENDING",
                    search: ".*"
                }
            },
            response
        );

        assert.equal(response.statusCode, 200);
        assert.deepEqual(capturedFilter.status, "PENDING");
        assert.equal(capturedFilter.$or[0].reference.test("anything"), false);
        assert.equal(capturedFilter.$or[0].reference.test(".*"), true);
        assert.deepEqual(capturedSort, { createdAt: -1 });
        assert.equal(capturedSkip, 5);
        assert.equal(capturedLimit, 5);
        assert.deepEqual(response.body.data, transactions);
        assert.deepEqual(response.body.pagination, {
            page: 2,
            limit: 5,
            total: 11,
            totalPages: 3
        });
    } finally {
        Transaction.find = originalFind;
        Transaction.countDocuments = originalCountDocuments;
    }
});
