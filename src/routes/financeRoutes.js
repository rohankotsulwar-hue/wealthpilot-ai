
import express from "express";
import FinanceData from "../models/FinanceData.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

// Get the logged-in user's financial data
router.get("/", protect, async (req, res) => {
  try {
    let financeData = await FinanceData.findOne({
      user: req.user._id,
    });

    // Create an empty record for a new user
    if (!financeData) {
      financeData = await FinanceData.create({
        user: req.user._id,
        transactions: [],
        budgets: {},
        savingsGoals: [],
        settings: {},
      });
    }

    res.json({
      success: true,
      data: {
        transactions: financeData.transactions,
        budgets: financeData.budgets,
        savingsGoals: financeData.savingsGoals,
        settings: financeData.settings,
      },
    });
  } catch (error) {
    console.error("Finance fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to load financial data.",
    });
  }
});

// Save the logged-in user's financial data
router.put("/", protect, async (req, res) => {
  try {
    const {
      transactions,
      budgets,
      savingsGoals,
      settings,
    } = req.body;

    if (
      !Array.isArray(transactions) ||
      !budgets ||
       typeof budgets !== "object" ||
       Array.isArray(budgets) ||
      !Array.isArray(savingsGoals) ||
      !settings ||
      typeof settings !== "object" ||
      Array.isArray(settings)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid financial data format.",
      });
    }

    const financeData = await FinanceData.findOneAndUpdate(
      { user: req.user._id },
      {
        $set: {
          transactions,
          budgets,
          savingsGoals,
          settings,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    res.json({
      success: true,
      message: "Financial data saved successfully.",
      data: {
        transactions: financeData.transactions,
        budgets: financeData.budgets,
        savingsGoals: financeData.savingsGoals,
        settings: financeData.settings,
      },
    });
  } catch (error) {
    console.error("Finance save error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to save financial data.",
    });
  }
});

export default router;