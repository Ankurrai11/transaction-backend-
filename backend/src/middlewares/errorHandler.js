const errorHandler = (error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    let status = error.statusCode || error.status || 500;
    let message = "Internal server error";

    if (error.code === 11000) {
        status = 409;
        message = "Transaction reference already exists";
    } else if (error.name === "ValidationError") {
        status = 400;
        message = error.message;
    } else if (error.name === "CastError") {
        status = 400;
        message = "Invalid transaction ID";
    } else if (error.type === "entity.parse.failed") {
        status = 400;
        message = "Request body contains invalid JSON";
    } else if (status < 500) {
        message = error.message || "Request failed";
    } else {
        console.error("Unhandled API error:", error);
    }

    return res.status(status).json({ success: false, message });
};

module.exports = errorHandler;
