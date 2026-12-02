const mongoose = require("mongoose");

const connectDB = async () => {
    const mongoUri = process.env.MONGO_URI;
    if (typeof mongoUri !== "string" || !mongoUri.trim()) {
        throw new Error("MONGO_URI is required to connect to MongoDB");
    }

    await mongoose.connect(mongoUri);
    console.log("MongoDB connected successfully");
};

module.exports = connectDB;