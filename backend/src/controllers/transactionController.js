const Transaction = require("../model/Transaction");

const TRANSACTION_STATUSES = ["COMPLETED", "PENDING", "FAILED"];
const SORT_FIELDS = ["createdAt", "reference", "customerName", "amount", "status"];
const MAX_PAGE_SIZE = 100;

const isPlainObject = (value) =>
    value !== null && typeof value === "object" && !Array.isArray(value);

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePositiveInteger = (value, defaultValue, maximum = Number.MAX_SAFE_INTEGER) => {
    if (value === undefined) {
        return defaultValue;
    }

    if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
        return null;
    }

    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : null;
};

const validateTransactionFields = (body, { partial = false } = {}) => {
    if (!isPlainObject(body)) {
        return { error: "Request body must be a JSON object" };
    }

    const fields = ["reference", "customerName", "amount", "status"];
    if (!partial && fields.some((field) => body[field] === undefined)) {
        return { error: "All fields are required" };
    }

    const data = {};
    for (const field of fields) {
        if (body[field] === undefined) {
            continue;
        }

        const value = body[field];
        if (field === "reference" || field === "customerName") {
            if (typeof value !== "string" || !value.trim()) {
                return { error: `${field === "reference" ? "Reference" : "Customer name"} must be a non-empty string` };
            }
            data[field] = value.trim();
        } else if (field === "amount") {
            if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
                return { error: "Amount must be greater than zero" };
            }
            data.amount = value;
        } else if (!TRANSACTION_STATUSES.includes(value)) {
            return { error: "Invalid transaction status" };
        } else {
            data.status = value;
        }
    }

    if (partial && Object.keys(data).length === 0) {
        return { error: "At least one transaction field must be provided" };
    }

    return { data };
};

const getTransactions = async (req, res) => {
    const page = parsePositiveInteger(req.query.page, 1);
    const limit = parsePositiveInteger(req.query.limit, 20, MAX_PAGE_SIZE);

    if (page === null || limit === null) {
        return res.status(400).json({
            success: false,
            message: `Page must be a positive integer and limit must be between 1 and ${MAX_PAGE_SIZE}`
        });
    }
    const skip = (page - 1) * limit;
    if (!Number.isSafeInteger(skip)) {
        return res.status(400).json({
            success: false,
            message: "Page is too large"
        });
    }

    const filter = {};
    if (req.query.status !== undefined) {
        if (
            typeof req.query.status !== "string" ||
            !TRANSACTION_STATUSES.includes(req.query.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid transaction status"
            });
        }
        filter.status = req.query.status;
    }

    if (req.query.search !== undefined) {
        if (
            typeof req.query.search !== "string" ||
            req.query.search.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Search must be a string of at most 100 characters"
            });
        }
        const search = escapeRegex(req.query.search.trim());
        if (search) {
            const expression = new RegExp(search, "i");
            filter.$or = [
                { reference: expression },
                { customerName: expression }
            ];
        }
    }

    const sortBy = req.query.sortBy === undefined ? "createdAt" : req.query.sortBy;
    const order = req.query.order === undefined ? "desc" : req.query.order;
    if (
        typeof sortBy !== "string" ||
        !SORT_FIELDS.includes(sortBy) ||
        !["asc", "desc"].includes(order)
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid sort field or order"
        });
    }

    const [transactions, total] = await Promise.all([
        Transaction.find(filter)
            .sort({ [sortBy]: order === "asc" ? 1 : -1 })
            .skip(skip)
            .limit(limit),
        Transaction.countDocuments(filter)
    ]);

    return res.status(200).json({
        success: true,
        data: transactions,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    });
};

const getTransactionById = async (req, res) => {
    const transaction = await Transaction.findById(req.params.id);
    if (!transaction) {
        return res.status(404).json({
            success: false,
            message: "Transaction not found"
        });
    }

    return res.status(200).json({ success: true, data: transaction });
};

const createTransaction = async (req, res) => {
    const validation = validateTransactionFields(req.body);
    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    const transaction = await Transaction.create(validation.data);
    return res.status(201).json({
        success: true,
        message: "Transaction created successfully",
        data: transaction
    });
};

const updateTransaction = async (req, res) => {
    const validation = validateTransactionFields(req.body, { partial: true });
    if (validation.error) {
        return res.status(400).json({
            success: false,
            message: validation.error
        });
    }

    const transaction = await Transaction.findByIdAndUpdate(
        req.params.id,
        validation.data,
        { new: true, runValidators: true }
    );
    if (!transaction) {
        return res.status(404).json({
            success: false,
            message: "Transaction not found"
        });
    }

    return res.status(200).json({
        success: true,
        message: "Transaction updated successfully",
        data: transaction
    });
};

const deleteTransaction = async (req, res) => {
    const transaction = await Transaction.findByIdAndDelete(req.params.id);
    if (!transaction) {
        return res.status(404).json({
            success: false,
            message: "Transaction not found"
        });
    }

    return res.status(200).json({
        success: true,
        message: "Transaction deleted successfully",
        data: transaction
    });
};

const getTransactionSummary = async (req, res) => {
    const grouped = await Transaction.aggregate([
        {
            $group: {
                _id: "$status",
                count: { $sum: 1 },
                amount: { $sum: "$amount" }
            }
        }
    ]);

    const byStatus = Object.fromEntries(
        TRANSACTION_STATUSES.map((status) => [
            status,
            { count: 0, amount: 0 }
        ])
    );
    let total = 0;
    let totalAmount = 0;

    for (const group of grouped) {
        byStatus[group._id] = { count: group.count, amount: group.amount };
        total += group.count;
        totalAmount += group.amount;
    }

    return res.status(200).json({
        success: true,
        data: { total, totalAmount, byStatus }
    });
};

module.exports = {
    getTransactions,
    getTransactionById,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    getTransactionSummary
};
