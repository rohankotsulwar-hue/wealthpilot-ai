import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Groq from "groq-sdk";
import connectDB from "./src/config/db.js";
import authRoutes from "./src/routes/authRoutes.js";
import protect from "./src/middleware/authMiddleware.js";
import financeRoutes from "./src/routes/financeRoutes.js";

dotenv.config();

const app = express();

const allowedOrigin = process.env.CLIENT_URL || "http://localhost:5173";

app.use(
  cors({
    origin: allowedOrigin,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Allow enough room for transaction history and AI chat requests.
app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/finance", financeRoutes);

const groq = process.env.GROQ_API_KEY
  ? new Groq({ apiKey: process.env.GROQ_API_KEY })
  : null;

const SUPPORTED_CURRENCIES = ["INR", "USD", "EUR", "GBP"];

// Check backend status.
app.get("/api/health", (req, res) => {
  return res.json({
    success: true,
    message: "FinWise AI backend is running!",
  });
});

// AI chat endpoint with conversation memory and currency support.
app.post("/api/chat", protect, async (req, res) => {
  try {
    if (!groq) {
      return res.status(503).json({
        success: false,
        error: "AI service is not configured. Please try again later.",
      });
    }

    const {
      message,
      transactions = [],
      history = [],
      currency = "INR",
    } = req.body || {};

    if (typeof message !== "string" || !message.trim() || message.length > 4000) {
      return res.status(400).json({
        success: false,
        error: "Please enter a message of 1 to 4000 characters.",
      });
    }

    const selectedCurrency = SUPPORTED_CURRENCIES.includes(currency)
      ? currency
      : "INR";

    const safeTransactions = Array.isArray(transactions)
      ? transactions.slice(0, 100).filter((transaction) => transaction && typeof transaction === "object")
      : [];

    const income = safeTransactions
      .filter((transaction) => transaction.type === "income")
      .reduce((sum, transaction) => sum + (Number(transaction.amount) || 0), 0);

    const expenses = safeTransactions
      .filter((transaction) => transaction.type === "expense")
      .reduce((sum, transaction) => sum + (Number(transaction.amount) || 0), 0);

    const netSavings = income - expenses;
    const categoryTotals = {};

    safeTransactions
      .filter((transaction) => transaction.type === "expense")
      .forEach((transaction) => {
        const category =
          typeof transaction.category === "string" && transaction.category.trim()
            ? transaction.category.trim().slice(0, 80)
            : "Other";

        categoryTotals[category] =
          (categoryTotals[category] || 0) + (Number(transaction.amount) || 0);
      });

    const financialSummary = {
      totalIncome: income,
      totalExpenses: expenses,
      netSavings,
      categoryTotals,
      transactions: safeTransactions,
      selectedDisplayCurrency: selectedCurrency,
      originalCurrency: "INR",
    };

    const transactionSummary = JSON.stringify(financialSummary);

    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (item) =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
          )
          .slice(-20)
          .map((item) => ({
            role: item.role,
            content: item.content.slice(0, 4000),
          }))
      : [];

    if (
      safeHistory.length === 0 ||
      safeHistory[safeHistory.length - 1].role !== "user" ||
      safeHistory[safeHistory.length - 1].content !== message
    ) {
      safeHistory.push({ role: "user", content: message });
    }

    const completion = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [
        {
          role: "system",
          content: `You are FinWise AI, a professional personal finance assistant.

You will receive financial data calculated by JavaScript.

CURRENCY SETTINGS:
1. The user's selected display currency is ${selectedCurrency}.
2. The original currency of stored transaction amounts is INR.
3. The app currently changes display formatting only. It does NOT perform exchange-rate conversion.
4. Never claim that INR amounts have been converted into another currency.
5. If the selected display currency is not INR, clearly explain that the underlying amounts remain INR and no currency conversion has taken place.
6. Do not invent exchange rates or converted amounts.

STRICT ACCURACY RULES:
1. Use totalIncome, totalExpenses and netSavings exactly as provided.
2. Never invent or modify financial amounts.
3. Use exact transaction dates, titles, categories and amounts.
4. Use categoryTotals for category-wise spending analysis.
5. If information is missing, clearly say so.
6. Never assume transactions happened on the same day.
7. Explain financial information in simple language.
8. Give practical budgeting and saving suggestions.
9. Never claim to have performed financial actions.

CONVERSATION MEMORY RULES:
1. Remember previous messages in the current conversation.
2. Understand follow-up questions using conversation history.
3. Resolve references such as "it", "that amount" and "this category" using previous messages.
4. Do not ask the user to repeat information already available in the conversation.
5. Always prioritize the latest financial data provided.
6. Never treat previous AI responses as more reliable than the actual transaction data.

Do not ask users for passwords, PINs or banking credentials.
This is educational financial guidance, not professional financial advice.`,
        },
        {
          role: "system",
          content: `Current financial data: ${transactionSummary}`,
        },
        ...safeHistory,
      ],
      temperature: 0.7,
      max_completion_tokens: 1024,
    });

    const reply =
      completion.choices[0]?.message?.content ||
      "Sorry, I could not generate a response.";

    return res.json({
      success: true,
      reply,
      currency: selectedCurrency,
    });
  } catch (error) {
    console.error("Groq API error:", error.message);

    return res.status(500).json({
      success: false,
      error: "AI service is temporarily unavailable. Please try again.",
    });
  }
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
      throw new Error("JWT_SECRET must be configured with at least 32 characters.");
    }

    await connectDB();

    app.listen(PORT, () => {
      console.log(`FinWise AI backend running on port ${PORT}`);
      console.log(`Allowed frontend origin: ${allowedOrigin}`);
      if (!process.env.GROQ_API_KEY) {
        console.warn("GROQ_API_KEY is not configured. AI chat will be unavailable.");
      }
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();