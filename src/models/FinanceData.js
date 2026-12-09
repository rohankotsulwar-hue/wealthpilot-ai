
import mongoose from "mongoose";

const financeDataSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    transactions: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    budgets: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    savingsGoals: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    settings: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

const FinanceData = mongoose.model("FinanceData", financeDataSchema);

export default FinanceData;