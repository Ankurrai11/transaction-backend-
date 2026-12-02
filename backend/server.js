const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");

const connectDB = require("./src/config/db");
const transactionRoutes = require("./src/route/transaction");
const notFound = require("./src/middlewares/notFound");
const errorHandler = require("./src/middlewares/errorHandler");

const app = express();

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "API is running"
    });
});

app.get("/health", (req, res) => {
    const databaseConnected = mongoose.connection.readyState === 1;
    return res.status(databaseConnected ? 200 : 503).json({
        success: databaseConnected,
        database: databaseConnected ? "connected" : "disconnected"
    });
});

app.use("/api/transactions", transactionRoutes);
app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
    const port = Number(process.env.PORT || 5000);
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be an integer between 1 and 65535");
    }

    await connectDB();

    return app.listen(port, () => {
        console.log(`Server running on port ${port}`);
    });
};

if (require.main === module) {
    startServer().catch((error) => {
        console.error("Server startup failed:", error.message);
        process.exitCode = 1;
    });
}

module.exports = { app, startServer };