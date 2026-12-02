const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
    {
        reference: {
            type: String,
            required: true,
            trim: true,
            unique: true
        },
        customerName: {
            type: String,
            required: true,
            trim: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0.01
        },
        status: {
            type: String,
            required: true,
            enum: ["COMPLETED", "PENDING", "FAILED"]
        }
    },
    {
        timestamps: true,
        versionKey: false
    }
);

module.exports = mongoose.model("Transaction", transactionSchema);
