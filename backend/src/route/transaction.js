
const express = require("express");

const router = express.Router();

const {
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getTransactionSummary
} = require("../controllers/transactionController");

router.get("/", getTransactions);
router.post("/", createTransaction);
router.get("/summary", getTransactionSummary);
router.get("/:id", getTransactionById);
router.patch("/:id", updateTransaction);
router.delete("/:id", deleteTransaction);

module.exports = router;
