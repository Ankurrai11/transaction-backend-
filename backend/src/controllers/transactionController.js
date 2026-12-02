const Transaction = require("../model/Transaction");

const getTransactions = async (req, res) => {
    try {
        const transactions = await Transaction.find().sort({ createdAt: -1 });
        return res.status(200).json({
            success: true,
            data: transactions
        });
    } catch (error) {
        console.error("Failed to fetch transactions:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const createTransaction = async (req, res) => {
    const { reference, customerName, amount, status } = req.body || {};

    if (
        typeof reference !== "string" ||
        !reference.trim() ||
        typeof customerName !== "string" ||
        !customerName.trim() ||
        amount === undefined ||
        status === undefined
    ) {
        return res.status(400).json({
            success: false,
            message: "All fields are required"
        });
    }

    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
        return res.status(400).json({
            success: false,
            message: "Amount must be greater than zero"
        });
    }

    if (!["COMPLETED", "PENDING", "FAILED"].includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Invalid transaction status"
        });
    }

    try {
        const transaction = await Transaction.create({
            reference,
            customerName,
            amount,
            status
        });

        return res.status(201).json({
            success: true,
            message: "Transaction created successfully",
            data: transaction
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Transaction reference already exists"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        console.error("Failed to create transaction:", error.message);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = { getTransactions, createTransaction };
