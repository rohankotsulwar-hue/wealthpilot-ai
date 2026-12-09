import { useState, useEffect, useRef } from "react";
import {
  getFinanceData,
  saveFinanceData,
} from "./utils/financeApi.js";
import BudgetManagement from "./components/BudgetManagement.jsx";
import SavingsGoals from "./components/SavingsGoals.jsx";
import Auth from "./components/Auth.jsx";
import Analytics from "./components/Analytics.jsx";
import AIAssistant from "./components/AIAssistant.jsx";
import Settings from "./components/Settings.jsx";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Wallet,
  Target,
  ChartNoAxesCombined,
  Bot,
  Bell,
  Download,
  Menu,
  Plus,
  Pencil,
  Trash2,
  X,
  TrendingUp,
  Search,
  LogOut,
} from "lucide-react";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const initialTransactions = [
  {
    id: 1,
    title: "Monthly Salary",
    amount: 45000,
    type: "income",
    category: "Salary",
    date: "2026-12-08",
  },
  {
    id: 2,
    title: "Grocery Store",
    amount: 2450,
    type: "expense",
    category: "Food",
    date: "2026-12-08",
  },
  {
    id: 3,
    title: "Netflix Subscription",
    amount: 640,
    type: "expense",
    category: "Entertainment",
    date: "2026-12-07",
  },
  {
    id: 4,
    title: "Electricity Bill",
    amount: 1850,
    type: "expense",
    category: "Bills",
    date: "2026-12-07",
  },
  {
    id: 5,
    title: "College Book",
    amount: 1000,
    type: "expense",
    category: "Food",
    date: "2026-12-08",
  },
];

const chartMonths = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const CURRENCY_LOCALES = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "de-DE",
  GBP: "en-GB",
};

const CURRENCY_SYMBOLS = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

const formatMoney = (amount, currency = "INR") =>
  new Intl.NumberFormat(CURRENCY_LOCALES[currency] || "en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const getUserStorageKey = (userId, key) =>
  `finwise-${userId}-${key}`;

const getSavedCurrency = (userId) => {
  try {
    const key = userId ? getUserStorageKey(userId, "settings") : null;
    const savedSettings = key ? localStorage.getItem(key) : null;
    if (savedSettings) {
      const savedCurrency = JSON.parse(savedSettings).currency;
      if (Object.keys(CURRENCY_LOCALES).includes(savedCurrency)) return savedCurrency;
    }
  } catch (error) {
    console.error("Unable to load currency setting:", error);
  }
  return "INR";
};

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Budgets", icon: Wallet },
  { name: "Savings Goals", icon: Target },
  { name: "Analytics", icon: ChartNoAxesCombined },
  { name: "AI Assistant", icon: Bot },
  { name: "Settings", icon: LayoutDashboard },
];

function migrateLegacyData(userId) {
  if (!userId) return;

  // Legacy browser data is claimed by the first account that signs in after
  // this migration is introduced. Never copy it into every new account.
  const migrationMarker = "finwise-legacy-data-migrated-v1";
  if (localStorage.getItem(migrationMarker) === "true") return;

  const keysToMigrate = [
    "transactions",
    "notifications",
    "monthly-budgets",
    "savings-goals",
    "settings",
    "ai-chat-history",
  ];

  keysToMigrate.forEach((key) => {
    const legacyKey = `finwise-${key}`;
    const accountKey = getUserStorageKey(userId, key);
    const legacyData = localStorage.getItem(legacyKey);

    if (legacyData !== null && localStorage.getItem(accountKey) === null) {
      localStorage.setItem(accountKey, legacyData);
    }
  });

  localStorage.setItem(migrationMarker, "true");
}

function App() {
    // Authentication state
  const [authUser, setAuthUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("finwise-auth-user")) || null;
    } catch {
      return null;
    }
  });

  const userId = authUser?.id;
  const transactionStorageKey = userId ? getUserStorageKey(userId, "transactions") : null;
  const notificationsStorageKey = userId ? getUserStorageKey(userId, "notifications") : null;
  const settingsStorageKey = userId ? getUserStorageKey(userId, "settings") : null;
  const budgetsStorageKey = userId ? getUserStorageKey(userId, "monthly-budgets") : null;
  const savingsGoalsStorageKey = userId ? getUserStorageKey(userId, "savings-goals") : null;
  const authToken = localStorage.getItem("finwise-auth-token");

function handleAuthSuccess(data) {
  migrateLegacyData(data.user.id);

  localStorage.setItem("finwise-auth-token", data.token);
  localStorage.setItem("finwise-auth-user", JSON.stringify(data.user));

  window.location.reload();
}

function handleLogout() {
  localStorage.removeItem("finwise-auth-token");
  localStorage.removeItem("finwise-auth-user");
  setAuthUser(null);
}
// Transactions are initialized from this account's local browser cache.
  const [transactions, setTransactions] = useState(() => {
    try {
      const saved = transactionStorageKey
        ? localStorage.getItem(transactionStorageKey)
        : null;
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error("Unable to load saved transactions:", error);
      return [];
    }
  });

  // MongoDB synchronization status.
  const [financeLoaded, setFinanceLoaded] = useState(false);
  const [financeSyncError, setFinanceSyncError] = useState("");

  // Load this account's financial data from MongoDB.
  useEffect(() => {
    if (!userId || !authToken) return;

    let cancelled = false;

    async function loadFinanceData() {
      setFinanceLoaded(false);
      setFinanceSyncError("");

      try {
        const remoteData = await getFinanceData(authToken);
        if (cancelled) return;

        const migrationKey = `finwise-${userId}-mongo-migrated`;

        const localData = {
          transactions: JSON.parse(
            localStorage.getItem(transactionStorageKey) || "[]"
          ),
          budgets: JSON.parse(
            localStorage.getItem(budgetsStorageKey) || "{}"
          ),
          savingsGoals: JSON.parse(
            localStorage.getItem(savingsGoalsStorageKey) || "[]"
          ),
          settings: JSON.parse(
            localStorage.getItem(settingsStorageKey) || "{}"
          ),
        };

        let dataToUse = remoteData || {};

        // Migrate existing browser data to MongoDB only once per account.
        if (localStorage.getItem(migrationKey) !== "true") {
          const hasLocalData =
            localStorage.getItem(transactionStorageKey) !== null ||
            localStorage.getItem(budgetsStorageKey) !== null ||
            localStorage.getItem(savingsGoalsStorageKey) !== null ||
            localStorage.getItem(settingsStorageKey) !== null;

          if (hasLocalData) {
            dataToUse = await saveFinanceData(authToken, localData);
          }

          if (cancelled) return;
          localStorage.setItem(migrationKey, "true");
        }

        if (cancelled) return;

        const loadedTransactions = Array.isArray(dataToUse.transactions)
          ? dataToUse.transactions
          : [];
        const loadedBudgets =
          dataToUse.budgets &&
          typeof dataToUse.budgets === "object" &&
          !Array.isArray(dataToUse.budgets)
            ? dataToUse.budgets
            : {};
        const loadedSavingsGoals = Array.isArray(dataToUse.savingsGoals)
          ? dataToUse.savingsGoals
          : [];
        const loadedSettings =
          dataToUse.settings &&
          typeof dataToUse.settings === "object" &&
          !Array.isArray(dataToUse.settings)
            ? dataToUse.settings
            : {};

        setTransactions(loadedTransactions);

        localStorage.setItem(
          transactionStorageKey,
          JSON.stringify(loadedTransactions)
        );
        localStorage.setItem(
          budgetsStorageKey,
          JSON.stringify(loadedBudgets)
        );
        localStorage.setItem(
          savingsGoalsStorageKey,
          JSON.stringify(loadedSavingsGoals)
        );
        localStorage.setItem(
          settingsStorageKey,
          JSON.stringify(loadedSettings)
        );

        if (loadedSettings.currency) {
          setCurrency(loadedSettings.currency);
        }
        if (loadedSettings.theme) {
          setTheme(loadedSettings.theme);
        }

        setFinanceLoaded(true);
      } catch (error) {
        console.error("MongoDB loading error:", error);
        if (!cancelled) {
          setFinanceSyncError(error.message || "Unable to load financial data.");
        }
      }
    }

    loadFinanceData();

    return () => {
      cancelled = true;
    };
  }, [
    userId,
    authToken,
    transactionStorageKey,
    budgetsStorageKey,
    savingsGoalsStorageKey,
    settingsStorageKey,
  ]);

  // Build the current year's chart from actual saved transactions.
  const chartYear = new Date().getFullYear();

  const chartData = chartMonths.map((month, monthIndex) => {
    const monthKey = `${chartYear}-${String(monthIndex + 1).padStart(2, "0")}`;

    const monthTransactions = transactions.filter((transaction) =>
      String(transaction.date || "").startsWith(monthKey)
    );

    return {
      month,
      income: monthTransactions
        .filter((transaction) => transaction.type?.toLowerCase() === "income")
        .reduce((total, transaction) => total + Number(transaction.amount || 0), 0),
      expenses: monthTransactions
        .filter((transaction) => transaction.type?.toLowerCase() === "expense")
        .reduce((total, transaction) => total + Number(transaction.amount || 0), 0),
    };
  });

  // Global currency preference
  const [currency, setCurrency] = useState(() => getSavedCurrency(userId));

  // Global theme preference
  const [theme, setTheme] = useState(() => {
    try {
     const savedSettings = (settingsStorageKey ? localStorage.getItem(settingsStorageKey) : null);

       if (savedSettings) {
        const parsedSettings = JSON.parse(savedSettings);
        return parsedSettings.theme === "Light" ? "Light" : "Dark";
    }
  }   catch (error) {
       console.error("Unable to load theme setting:", error);
  }

  return "Dark";
});

// Apply theme globally
useEffect(() => {
  document.documentElement.dataset.theme = theme.toLowerCase();
}, [theme]);

  const currencySymbol = CURRENCY_SYMBOLS[currency] || "₹";

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [activePage, setActivePage] = useState("Overview");

  // Notification system
  const [notifications, setNotifications] = useState(() => {
    try {
      return JSON.parse(
        (notificationsStorageKey ? localStorage.getItem(notificationsStorageKey) : null) || "[]"
      );
    } catch {
      return [];
    }
  });

  const [showNotifications, setShowNotifications] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // Save notifications automatically
  useEffect(() => {
  if (!financeLoaded || !notificationsStorageKey) return;

  localStorage.setItem(
    notificationsStorageKey,
    JSON.stringify(notifications)
  );
}, [notifications, notificationsStorageKey, financeLoaded]);

  // Count unread notifications
  const unreadCount = notifications.filter(
    (notification) => !notification.read
  ).length;

  // Automatically check monthly budget thresholds
  useEffect(() => {
    try {
      const savedSettings = JSON.parse(
        (settingsStorageKey ? localStorage.getItem(settingsStorageKey) : null) || "{}"
      );

      // Stop if budget alerts are disabled
      if (savedSettings.budgetAlerts === false) return;

      const budgets = JSON.parse(
        (budgetsStorageKey ? localStorage.getItem(budgetsStorageKey) : null) || "{}"
      );

      const now = new Date();
      const currentMonth = `${now.getFullYear()}-${String(
        now.getMonth() + 1
      ).padStart(2, "0")}`;

      const monthBudgets = budgets[currentMonth] || [];
      const alerts = [];

      monthBudgets.forEach((budget) => {
        const limit = Number(budget.limit);
        if (!Number.isFinite(limit) || limit <= 0) return;

        const spent = transactions
          .filter(
            (transaction) =>
              transaction.type === "expense" &&
              transaction.category === budget.category &&
              String(transaction.date || "").startsWith(currentMonth)
          )
          .reduce(
            (sum, transaction) => sum + Number(transaction.amount || 0),
            0
          );

        const percentage = (spent / limit) * 100;

        [80, 100].forEach((threshold) => {
          if (percentage >= threshold) {
            alerts.push({
              id: `budget-${currentMonth}-${budget.id}-${threshold}`,
              title:
                threshold === 100
                  ? "Budget Limit Reached"
                  : "Budget Alert: 80% Used",
              message:
                threshold === 100
                  ? `${budget.category} spending has reached or exceeded its monthly budget limit.`
                  : `${budget.category} spending has reached 80% of its monthly budget.`,
              type: "budget",
              read: false,
              date: new Date().toISOString(),
            });
          }
        });
      });

      if (alerts.length > 0) {
        setNotifications((previous) => {
          const existingIds = new Set(
            previous.map((notification) => notification.id)
          );

          const newAlerts = alerts.filter(
            (alert) => !existingIds.has(alert.id)
          );

          return newAlerts.length > 0
            ? [...newAlerts, ...previous]
            : previous;
        });
      }
    } catch (error) {
      console.error("Unable to check budget alerts:", error);
    }
  }, [transactions, activePage, userId, settingsStorageKey, budgetsStorageKey]);

  // Check savings goal milestones and upcoming deadlines
  useEffect(() => {
    function checkSavingsReminders() {
      try {
        const savedSettings = JSON.parse(
          (settingsStorageKey ? localStorage.getItem(settingsStorageKey) : null) || "{}"
        );

        if (savedSettings.savingsReminders === false) return;

        const goals = JSON.parse(
          (savingsGoalsStorageKey ? localStorage.getItem(savingsGoalsStorageKey) : null) || "[]"
        );

        if (!Array.isArray(goals)) return;

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const alerts = [];

        goals.forEach((goal) => {
          const target = Number(goal.target);
          const saved = Number(goal.saved) || 0;

          if (!Number.isFinite(target) || target <= 0) return;

          const percentage = (saved / target) * 100;
          const isCompleted = percentage >= 100;

          if (percentage >= 50 && percentage < 100) {
            alerts.push({
              id: `goal-${goal.id}-50`,
              title: "Savings Goal: 50% Completed",
              message: `You're halfway to your "${goal.name}" savings goal. Keep going!`,
              type: "savings",
              read: false,
              date: new Date().toISOString(),
            });
          }

          if (isCompleted) {
            alerts.push({
              id: `goal-${goal.id}-100`,
              title: "Savings Goal Completed!",
              message: `Congratulations! You've reached your "${goal.name}" savings target.`,
              type: "savings",
              read: false,
              date: new Date().toISOString(),
            });
          }

          if (goal.deadline && !isCompleted) {
            const deadline = new Date(`${goal.deadline}T00:00:00`);

            if (!Number.isNaN(deadline.getTime())) {
              const daysRemaining = Math.round(
                (deadline.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
              );

              if (daysRemaining >= 0 && daysRemaining <= 7) {
                alerts.push({
                  id: `goal-${goal.id}-deadline-7`,
                  title: "Savings Goal Deadline Approaching",
                  message:
                    daysRemaining === 0
                      ? `Your "${goal.name}" savings goal deadline is today.`
                      : `Your "${goal.name}" savings goal deadline is in ${daysRemaining} day${daysRemaining === 1 ? "" : "s"}.`,
                  type: "savings",
                  read: false,
                  date: new Date().toISOString(),
                });
              }
            }
          }
        });

        if (alerts.length > 0) {
          setNotifications((previous) => {
            const existingIds = new Set(
              previous.map((notification) => notification.id)
            );
            const newAlerts = alerts.filter(
              (alert) => !existingIds.has(alert.id)
            );

            return newAlerts.length > 0
              ? [...newAlerts, ...previous]
              : previous;
          });
        }
      } catch (error) {
        console.error("Unable to check savings reminders:", error);
      }
    }

    checkSavingsReminders();
    window.addEventListener(
      "finwise-savings-goals-updated",
      checkSavingsReminders
    );

    return () => {
      window.removeEventListener(
        "finwise-savings-goals-updated",
        checkSavingsReminders
      );
    };
  }, []);

  // Generate previous month's financial summary when app opens in a new month
  useEffect(() => {
    function generateMonthlySummary() {
      try {
        const savedSettings = JSON.parse(
          (settingsStorageKey ? localStorage.getItem(settingsStorageKey) : null) || "{}"
        );

        if (savedSettings.monthlySummary === false) return;

        const today = new Date();

        // Calculate the previous month
        const previousMonth = new Date(
          today.getFullYear(),
          today.getMonth() - 1,
          1
        );

        const year = previousMonth.getFullYear();
        const month = String(
          previousMonth.getMonth() + 1
        ).padStart(2, "0");

        const monthKey = `${year}-${month}`;
        const summaryId = `monthly-summary-${monthKey}`;

        const income = transactions
          .filter(
            (t) =>
              t.date?.slice(0, 7) === monthKey &&
              t.type?.toLowerCase() === "income"
          )
          .reduce(
            (total, t) => total + Number(t.amount || 0),
            0
          );

        const expenses = transactions
          .filter(
            (t) =>
              t.date?.slice(0, 7) === monthKey &&
              t.type?.toLowerCase() === "expense"
          )
          .reduce(
            (total, t) => total + Number(t.amount || 0),
            0
          );

        const netSavings = income - expenses;

        const savingsRate =
          income > 0
            ? ((netSavings / income) * 100).toFixed(1)
            : "0.0";

        const money = new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: currency || "INR",
          maximumFractionDigits: 2,
        });

        const monthName = previousMonth.toLocaleString("en-IN", {
          month: "long",
          year: "numeric",
        });

        setNotifications((previous) => {
          const alreadyExists = previous.some(
            (notification) => notification.id === summaryId
          );

          if (alreadyExists) return previous;

          return [
            {
              id: summaryId,
              type: "summary",
              title: `${monthName} Financial Summary`,
              message:
                `Income: ${money.format(income)} | ` +
                `Expenses: ${money.format(expenses)} | ` +
                `Net Savings: ${money.format(netSavings)} | ` +
                `Savings Rate: ${savingsRate}%`,
              read: false,
              date: new Date().toISOString(),
            },
            ...previous,
          ];
        });
      } catch (error) {
        console.error(
          "Unable to generate monthly summary:",
          error
        );
      }
    }

    generateMonthlySummary();
  }, [transactions, currency, activePage, userId, settingsStorageKey]);


  const [selectedTransactionMonth, setSelectedTransactionMonth] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  });

  const [form, setForm] = useState({
    title: "",
    amount: "",
    type: "expense",
    category: "Food",
    date: new Date().toLocaleDateString("en-CA"),
  });

  // Save transactions without changing their stored amounts
useEffect(() => {
  if (!financeLoaded || !transactionStorageKey) return;

  localStorage.setItem(
    transactionStorageKey,
    JSON.stringify(transactions)
  );
}, [transactions, transactionStorageKey, financeLoaded]);

const financeSaveQueue = useRef(Promise.resolve());

useEffect(() => {
  if (!financeLoaded || !userId || !authToken) return;

  const financeSnapshot = {
    transactions,
    budgets: JSON.parse(
      localStorage.getItem(budgetsStorageKey) || "{}"
    ),
    savingsGoals: JSON.parse(
      localStorage.getItem(savingsGoalsStorageKey) || "[]"
    ),
    settings: JSON.parse(
      localStorage.getItem(settingsStorageKey) || "{}"
    ),
  };

  financeSaveQueue.current = financeSaveQueue.current
    .catch(() => {})
    .then(() => saveFinanceData(authToken, financeSnapshot))
    
    .catch((error) => {
      console.error("MongoDB save error:", error);
      setFinanceSyncError(error.message);
    });
}, [
  transactions,
  financeLoaded,
  userId,
  authToken,
  budgetsStorageKey,
  savingsGoalsStorageKey,
  settingsStorageKey,
]);
useEffect(() => {
  if (!financeLoaded || !userId || !authToken) return;

  const handleFinanceDataUpdate = () => {
    const financeSnapshot = {
      transactions,
      budgets: JSON.parse(
        localStorage.getItem(budgetsStorageKey) || "{}"
      ),
      savingsGoals: JSON.parse(
        localStorage.getItem(savingsGoalsStorageKey) || "[]"
      ),
      settings: JSON.parse(
        localStorage.getItem(settingsStorageKey) || "{}"
      ),
    };

    financeSaveQueue.current = financeSaveQueue.current
      .catch(() => {})
      .then(() => saveFinanceData(authToken, financeSnapshot))
      .catch((error) => {
        console.error("MongoDB save error:", error);
        setFinanceSyncError(error.message);
      });
  };

  window.addEventListener(
    "finwise-finance-data-updated",
    handleFinanceDataUpdate
  );

  return () => {
    window.removeEventListener(
      "finwise-finance-data-updated",
      handleFinanceDataUpdate
    );
  };
}, [
  financeLoaded,
  userId,
  authToken,
  transactions,
  budgetsStorageKey,
  savingsGoalsStorageKey,
  settingsStorageKey,
]);

  const totalIncome = transactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const totalExpenses = transactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const balance = totalIncome - totalExpenses;

  const filteredTransactions = transactions
    .filter(
      (t) =>
        t.date.startsWith(selectedTransactionMonth) &&
        `${t.title} ${t.category}`
          .toLowerCase()
          .includes(search.toLowerCase())
    )
    .sort((a, b) => b.date.localeCompare(a.date));

  const monthlyIncome = filteredTransactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const monthlyExpenses = filteredTransactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + Number(t.amount), 0);

  function openAddForm() {
    setEditingId(null);
    setForm({
      title: "",
      amount: "",
      type: "expense",
      category: "Food",
      date: new Date().toLocaleDateString("en-CA"),
    });
    setShowForm(true);
  }

  function openEditForm(transaction) {
    setEditingId(transaction.id);
    setForm({
      title: transaction.title,
      amount: String(transaction.amount),
      type: transaction.type,
      category: transaction.category,
      date: transaction.date,
    });
    setShowForm(true);
  }

  
function handleSubmit(e) {
  e.preventDefault();

  const transactionData = {
    ...form,
    amount: Number(form.amount),
    id: editingId || Date.now(),
  };

  // Check whether transaction alerts are enabled
  const savedSettings = JSON.parse(
    (settingsStorageKey ? localStorage.getItem(settingsStorageKey) : null) || "{}"
  );

  const transactionAlertsEnabled =
    savedSettings.transactionAlerts !== false;

  if (editingId) {
    setTransactions((prev) =>
      prev.map((t) =>
        t.id === editingId ? transactionData : t
      )
    );

    if (transactionAlertsEnabled) {
      setNotifications((prev) => [
        {
          id: `transaction-edited-${Date.now()}`,
          type: "transaction",
          title: "Transaction Updated",
          message: `${transactionData.title} was updated successfully.`,
          read: false,
          date: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  } else {
    setTransactions((prev) => [transactionData, ...prev]);

    if (transactionAlertsEnabled) {
      setNotifications((prev) => [
        {
          id: `transaction-added-${Date.now()}`,
          type: "transaction",
          title: "New Transaction Added",
          message: `${transactionData.title} - ${transactionData.amount} was added successfully.`,
          read: false,
          date: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  }

  setSelectedTransactionMonth(transactionData.date.slice(0, 7));
  setSearch("");
  setShowForm(false);
  setEditingId(null);
}

 
function deleteTransaction(id) {
  const confirmed = window.confirm(
    "Are you sure you want to delete this transaction?"
  );

  if (confirmed) {
    const transactionToDelete = transactions.find(
      (t) => t.id === id
    );

    setTransactions((prev) =>
      prev.filter((t) => t.id !== id)
    );

    const savedSettings = JSON.parse(
      (settingsStorageKey ? localStorage.getItem(settingsStorageKey) : null) || "{}"
    );

    const transactionAlertsEnabled =
      savedSettings.transactionAlerts !== false;

    if (transactionAlertsEnabled && transactionToDelete) {
      setNotifications((prev) => [
        {
          id: `transaction-deleted-${Date.now()}`,
          type: "transaction",
          title: "Transaction Deleted",
          message: `${transactionToDelete.title} was deleted successfully.`,
          read: false,
          date: new Date().toISOString(),
        },
        ...prev,
      ]);
    }
  }
}


  // Export transactions as CSV (opens in Microsoft Excel)
  function exportTransactionsCSV() {
    if (transactions.length === 0) {
      alert("No transactions available to export.");
      return;
    }

    const headers = [
      "Date",
      "Title",
      "Category",
      "Type",
      "Amount (INR)",
    ];

    const rows = transactions.map((t) => [
      t.date,
      t.title,
      t.category,
      t.type,
      Number(t.amount),
    ]);

    const escapeCSV = (value) => {
      let cell = String(value ?? "");

      // Prevent spreadsheet formula injection in text values.
      if (/^[=+@\\t\\r]/.test(cell)) {
        cell = "'" + cell;
      }

      return `"${cell.replace(/"/g, '""')}"`;
    };

    const csvContent = [
      headers.map(escapeCSV).join(","),
      ...rows.map((row) => row.map(escapeCSV).join(",")),
    ].join("\r\n");

    const blob = new Blob(
      ["\uFEFF" + csvContent],
      { type: "text/csv;charset=utf-8;" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "FinWise_Transactions.csv";

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

function exportBackup() {
  const backupData = {
    appName: "FinWise AI",
    version: 2,
    createdAt: new Date().toISOString(),
    data: {},
  };

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);

    if (!key || !userId || !key.startsWith(`finwise-${userId}-`)) continue;

    const rawValue = localStorage.getItem(key);

    try {
      backupData.data[key] = JSON.parse(rawValue);
    } catch {
      backupData.data[key] = rawValue;
    }
  }

  const blob = new Blob(
    [JSON.stringify(backupData, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "FinWise_Backup.json";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}

async function restoreBackup(event) {
  const file = event.target.files?.[0];

  if (!file) return;

  const readBackupFile = () =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Unable to read backup file."));
      reader.readAsText(file);
    });

  const parseBackupValue = (value, key) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      throw new Error(`The backup contains invalid ${key} data.`);
    }
  };

  try {
    const backupText = await readBackupFile();
    const backup = JSON.parse(backupText);

    if (
      backup.appName !== "FinWise AI" ||
      ![1, 2].includes(backup.version) ||
      !backup.data ||
      typeof backup.data !== "object" ||
      Array.isArray(backup.data)
    ) {
      throw new Error("Invalid FinWise AI backup file.");
    }

    if (!userId || !authToken) {
      throw new Error("Please sign in before restoring a backup.");
    }

    const accountPrefix = `finwise-${userId}-`;
    const allowedKeys = [
      "transactions",
      "notifications",
      "monthly-budgets",
      "savings-goals",
      "settings",
      "ai-chat-history",
      "mongo-migrated",
    ].map((key) => getUserStorageKey(userId, key));

    const entries = Object.entries(backup.data).filter(
      ([key]) => allowedKeys.includes(key) && key.startsWith(accountPrefix)
    );

    if (entries.length === 0) {
      throw new Error(
        "This backup does not contain data for the currently signed-in account."
      );
    }

    const backupValues = Object.fromEntries(
      entries.map(([key, value]) => [
        key,
        parseBackupValue(value, key.slice(accountPrefix.length)),
      ])
    );

    const transactionsKey = getUserStorageKey(userId, "transactions");
    const budgetsKey = getUserStorageKey(userId, "monthly-budgets");
    const savingsGoalsKey = getUserStorageKey(userId, "savings-goals");
    const settingsKey = getUserStorageKey(userId, "settings");
    const notificationsKey = getUserStorageKey(userId, "notifications");

    const requiredFinanceKeys = [
      transactionsKey,
      budgetsKey,
      savingsGoalsKey,
      settingsKey,
    ];
    if (requiredFinanceKeys.some((key) => !(key in backupValues))) {
      throw new Error(
        "This backup is missing required financial data. Nothing was changed."
      );
    }

    const restoredTransactions = backupValues[transactionsKey];
    const restoredBudgets = backupValues[budgetsKey];
    const restoredSavingsGoals = backupValues[savingsGoalsKey];
    const restoredSettings = backupValues[settingsKey];

    if (!Array.isArray(restoredTransactions)) {
      throw new Error("The backup contains invalid transactions data.");
    }
    if (
      !restoredBudgets ||
      typeof restoredBudgets !== "object" ||
      Array.isArray(restoredBudgets)
    ) {
      throw new Error("The backup contains invalid monthly budgets data.");
    }
    if (!Array.isArray(restoredSavingsGoals)) {
      throw new Error("The backup contains invalid savings goals data.");
    }
    if (
      !restoredSettings ||
      typeof restoredSettings !== "object" ||
      Array.isArray(restoredSettings)
    ) {
      throw new Error("The backup contains invalid settings data.");
    }
    if (
      notificationsKey in backupValues &&
      !Array.isArray(backupValues[notificationsKey])
    ) {
      throw new Error("The backup contains invalid notifications data.");
    }

    const confirmed = window.confirm(
      "Restore this backup to your account? This will replace the matching financial data in MongoDB and this browser. Your current data will be replaced by the contents of this backup."
    );

    if (!confirmed) return;

    // Save core finance data to MongoDB first. Do not change browser storage
    // unless the server confirms that the restore succeeded.
    await saveFinanceData(authToken, {
      transactions: restoredTransactions,
      budgets: restoredBudgets,
      savingsGoals: restoredSavingsGoals,
      settings: restoredSettings,
    });

    // After MongoDB succeeds, restore the account-scoped browser data.
    entries.forEach(([key, value]) => {
      localStorage.setItem(key, JSON.stringify(value));
    });

    alert(
      "Backup restored to MongoDB and this browser successfully. The app will now reload."
    );
    window.location.reload();
  } catch (error) {
    console.error("Backup restore error:", error);
    alert(
      error.message ||
        "Could not restore backup. Please select a valid JSON file and try again."
    );
  } finally {
    event.target.value = "";
  }
}

  // Show Login/Register when no user is logged in
  if (!authUser) {
  return <Auth onAuthSuccess={handleAuthSuccess} />;
}

if (!financeLoaded) {
  return (
    <div className="min-h-screen bg-[#080b12] text-white flex flex-col items-center justify-center p-6">
      <h1 className="text-3xl font-bold">
        FinWise<span className="text-emerald-400"> AI.</span>
      </h1>

      {financeSyncError ? (
        <>
          <p className="mt-5 text-red-400 text-center">
            Unable to load your financial data.
          </p>
          <p className="mt-2 text-sm text-slate-400 text-center">
            {financeSyncError}
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-5 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-black"
          >
            Try Again
          </button>
        </>
      ) : (
        <p className="mt-5 text-slate-400">
          Loading your financial data from MongoDB...
        </p>
      )}
    </div>
  );
}

return (
    <div className="min-h-screen bg-[#080b12] text-slate-100 flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-white/10 p-6 hidden md:flex flex-col shrink-0">
        <h1 className="text-2xl font-bold">
          FinWise<span className="text-emerald-400"> AI.</span>
        </h1>

        <p className="text-xs text-slate-500 mt-1">
          SMART MONEY. BETTER FUTURE.
        </p>

        <p className="text-xs text-slate-500 uppercase mt-12 mb-4">
          Workspace
        </p>

        <nav className="space-y-2">
          {navigation.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                onClick={() => setActivePage(item.name)}
                className={`w-full flex items-center gap-3 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                  activePage === item.name
                    ? "bg-emerald-500/10 text-emerald-400"
                    : "text-slate-400 hover:bg-white/5"
                }`}
              >
                <Icon size={19} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="mt-8 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
          <Bot className="text-emerald-400 mb-3" size={25} />
          <h3 className="font-semibold">AI Money Assistant</h3>
          <p className="text-xs text-slate-400 mt-2">
            Get smart insights about your spending.
          </p>

          <button
            onClick={() => setActivePage("AI Assistant")}
            className="text-emerald-400 text-sm mt-4"
          >
            Explore AI →
          </button>
        </div>

        <div className="mt-auto flex items-center gap-3 pt-8">
          <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold">
            RK
          </div>
          <button
  onClick={handleLogout}
  className="w-full mt-5 flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
>
  <LogOut size={19} />
  Logout
</button>

          <div>
            <p className="text-sm font-medium">My Account</p>
            <p className="text-xs text-slate-500">Personal Finance</p>
          </div>
        </div>
      </aside>

      {/* Main Dashboard */}
      <main className="flex-1 min-w-0 p-5 md:p-9">
        {/* Mobile Navigation */}
        <div className="md:hidden mb-5">
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111722] p-3">
            <h1 className="text-lg font-bold">
              FinWise<span className="text-emerald-400"> AI.</span>
            </h1>
            <button
              type="button"
              onClick={() => setShowMobileMenu((previous) => !previous)}
              className="rounded-lg border border-white/10 p-2 text-slate-300"
              aria-label={showMobileMenu ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={showMobileMenu}
            >
              {showMobileMenu ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>

          {showMobileMenu && (
            <nav className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#111722] p-3">
              {navigation.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => {
                      setActivePage(item.name);
                      setShowMobileMenu(false);
                    }}
                    className={`flex items-center gap-2 rounded-lg px-3 py-3 text-left text-sm ${
                      activePage === item.name
                        ? "bg-emerald-500/10 text-emerald-400"
                        : "text-slate-300 hover:bg-white/5"
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.name}</span>
                  </button>
                );
              })}
            </nav>
          )}
        </div>
        {activePage === "Budgets" ? (
          <BudgetManagement
            transactions={transactions}
            currency={currency}
            userId={userId}
          />
        ) : activePage === "Savings Goals" ? (
          <SavingsGoals
            transactions={transactions}
            currency={currency}
           userId={userId}
          />
        ) : activePage === "Analytics" ? (
          <Analytics
            transactions={transactions}
            currency={currency}
          />
        ) : activePage === "AI Assistant" ? (
          <AIAssistant
            transactions={transactions}
            currency={currency}
            userId={userId}
            authToken={authToken}
          />
        ) : activePage === "Settings" ? (
          <Settings
            currency={currency}
            onCurrencyChange={setCurrency}
            theme={theme}
            onThemeChange={setTheme}
            userId={userId}
          />
        ) : (
          <>
            {/* Dashboard Header */}
            <header className="flex flex-wrap justify-between items-center gap-4 mb-10">
              <div>
                <p className="text-slate-400 text-sm">
                  Personal Finance Dashboard
                </p>

                <h2 className="text-2xl md:text-3xl font-bold mt-1">
                  Financial Overview
                </h2>

                <p className="text-slate-500 text-sm mt-2">
                  Manage your money in one place.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setShowNotifications((previous) => !previous)}
                  className="relative rounded-xl border border-white/10 p-3 text-slate-400"
                  title="Notifications"
                  aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                  aria-expanded={showNotifications}
                >
                  <Bell size={19} />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-xs text-white">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={openAddForm}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-semibold px-4 py-3 rounded-xl flex items-center gap-2"
                >
                  <Plus size={18} />
                  Add Transaction
                </button>

                <button
                  type="button"
                  onClick={exportTransactionsCSV}
                  className="border border-white/10 hover:bg-white/5 text-slate-300 font-medium px-4 py-3 rounded-xl flex items-center gap-2"
                >
                  <Download size={18} />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={exportBackup}
                  className="border border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-400 font-medium px-4 py-3 rounded-xl flex items-center gap-2"
                >
                  <Download size={18} />
                  Backup Data
                </button>

                <button
                  type="button"
                  onClick={() => document.getElementById("backup-file").click()}
                  className="border border-blue-500/30 hover:bg-blue-500/10 text-blue-400 font-medium px-4 py-3 rounded-xl flex items-center gap-2"
                >
                  <Download size={18} />
                  Restore Data
                </button>

                <input
                  id="backup-file"
                  type="file"
                  accept=".json,application/json"
                  onChange={restoreBackup}
                  className="hidden"
                />
              </div>
            </header>

            {/* Notification Panel */}
            {showNotifications && (
              <section className="mb-6 rounded-2xl border border-white/10 bg-[#111722] p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-semibold">Notifications</h3>
                    <p className="mt-1 text-xs text-slate-500">
                      {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setNotifications((previous) =>
                            previous.map((item) => ({ ...item, read: true }))
                          )
                        }
                        className="text-sm text-emerald-400 hover:text-emerald-300"
                      >
                        Mark all as read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowNotifications(false)}
                      className="text-slate-400 hover:text-white"
                      aria-label="Close notifications"
                    >
                      <X size={19} />
                    </button>
                  </div>
                </div>

                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    No notifications yet. Budget alerts will appear here when spending reaches a threshold.
                  </p>
                ) : (
                  <div className="max-h-96 space-y-3 overflow-y-auto">
                    {notifications.map((item) => (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-4 ${
                          item.read
                            ? "border-white/5 bg-white/5"
                            : "border-emerald-500/30 bg-emerald-500/10"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="font-medium">{item.title}</h4>
                            <p className="mt-1 text-sm text-slate-400">
                              {item.message}
                            </p>
                            <p className="mt-2 text-xs text-slate-500">
                              {item.date
                                ? new Date(item.date).toLocaleString()
                                : ""}
                            </p>
                          </div>

                          {!item.read && (
                            <button
                              type="button"
                              onClick={() =>
                                setNotifications((previous) =>
                                  previous.map((notification) =>
                                    notification.id === item.id
                                      ? { ...notification, read: true }
                                      : notification
                                  )
                                )
                              }
                              className="shrink-0 text-xs text-emerald-400 hover:text-emerald-300"
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Currency Notice */}
            <p className="text-xs text-slate-500 mb-5">
              Display currency: {currency}. No exchange-rate conversion is applied.
            </p>

            {/* Summary Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
              <StatCard
                title="Total Balance"
                amount={formatMoney(balance, currency)}
                icon={Wallet}
              />

              <StatCard
                title="Total Income"
                amount={formatMoney(totalIncome, currency)}
                icon={TrendingUp}
              />

              <StatCard
                title="Total Expenses"
                amount={formatMoney(totalExpenses, currency)}
                icon={ArrowLeftRight}
              />

              <StatCard
                title="Net Savings"
                amount={formatMoney(balance, currency)}
                icon={Target}
              />
            </section>

            {/* Cash Flow Chart */}
            <section className="bg-[#111722] border border-white/10 rounded-2xl p-6 mt-6">
              <h3 className="font-semibold text-lg">Cash Flow</h3>

              <p className="text-slate-500 text-sm mt-1">
                Sample historical income vs expenses
              </p>

              <div className="h-64 mt-5 w-full min-w-0 overflow-hidden">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chartData}
                    margin={{ top: 10, right: 10, left: 0, bottom: 5 }}
                  >
                    <CartesianGrid
                      stroke="#263244"
                      strokeDasharray="3 3"
                      vertical={false}
                    />

                    <XAxis dataKey="month" stroke="#64748b" />

                    <YAxis
                      stroke="#64748b"
                      tickFormatter={(value) =>
                        `${currencySymbol}${value / 1000}k`
                      }
                    />

                    <Tooltip
                      formatter={(value) => formatMoney(value, currency)}
                      contentStyle={{
                        background: "#111722",
                        border: "1px solid #334155",
                        borderRadius: 12,
                      }}
                    />

                    <Area
                      type="monotone"
                      dataKey="income"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.12}
                    />

                    <Area
                      type="monotone"
                      dataKey="expenses"
                      stroke="#f59e0b"
                      fill="#f59e0b"
                      fillOpacity={0.12}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Monthly Transaction History */}
            <section className="bg-[#111722] border border-white/10 rounded-2xl p-6 mt-6">
              <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
                <div>
                  <h3 className="font-semibold text-lg">
                    Monthly Transaction History
                  </h3>

                  <p className="text-slate-500 text-sm mt-1">
                    View, search, edit and manage your monthly transactions.
                  </p>
                </div>

                <button
                  onClick={openAddForm}
                  className="bg-emerald-500/10 text-emerald-400 px-4 py-2 rounded-xl text-sm flex items-center gap-2"
                >
                  <Plus size={16} />
                  Add New
                </button>
              </div>

              {/* Month Selector */}
              <div className="mb-6">
                <label className="block text-sm text-slate-400 mb-2">
                  Select Month
                </label>

                <input
                  type="month"
                  value={selectedTransactionMonth}
                  onChange={(e) =>
                    setSelectedTransactionMonth(e.target.value)
                  }
                  className="bg-[#080b12] border border-white/10 rounded-xl px-4 py-3 text-slate-200 outline-none focus:border-emerald-500"
                />
              </div>

              {/* Monthly Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div className="bg-[#080b12] rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Transactions</p>
                  <h3 className="text-xl font-bold mt-2">
                    {filteredTransactions.length}
                  </h3>
                </div>

                <div className="bg-[#080b12] rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Monthly Income</p>
                  <h3 className="text-xl font-bold text-emerald-400 mt-2">
                    {formatMoney(monthlyIncome, currency)}
                  </h3>
                </div>

                <div className="bg-[#080b12] rounded-xl p-4">
                  <p className="text-slate-400 text-sm">Monthly Expenses</p>
                  <h3 className="text-xl font-bold text-orange-400 mt-2">
                    {formatMoney(monthlyExpenses, currency)}
                  </h3>
                </div>
              </div>

              {/* Search */}
              <div className="relative mb-6">
                <Search
                  size={18}
                  className="absolute left-4 top-3.5 text-slate-500"
                />

                <input
                  type="text"
                  placeholder="Search transactions..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full bg-[#080b12] border border-white/10 rounded-xl py-3 pl-11 pr-4 outline-none focus:border-emerald-500"
                />
              </div>

              {/* Transaction Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left min-w-[650px]">
                  <thead>
                    <tr className="text-slate-500 text-xs border-b border-white/10">
                      <th className="pb-4 font-medium">TRANSACTION</th>
                      <th className="pb-4 font-medium">CATEGORY</th>
                      <th className="pb-4 font-medium">DATE</th>
                      <th className="pb-4 font-medium">TYPE</th>
                      <th className="pb-4 font-medium">AMOUNT</th>
                      <th className="pb-4 font-medium">ACTIONS</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredTransactions.map((t) => (
                      <tr
                        key={t.id}
                        className="border-b border-white/5 text-sm"
                      >
                        <td className="py-5 font-medium">{t.title}</td>
                        <td className="py-5 text-slate-400">{t.category}</td>
                        <td className="py-5 text-slate-400">{t.date}</td>

                        <td className="py-5">
                          <span
                            className={`px-3 py-1 rounded-full text-xs ${
                              t.type === "income"
                                ? "bg-emerald-500/10 text-emerald-400"
                                : "bg-orange-500/10 text-orange-400"
                            }`}
                          >
                            {t.type}
                          </span>
                        </td>

                        <td
                          className={`py-5 font-semibold ${
                            t.type === "income"
                              ? "text-emerald-400"
                              : "text-orange-400"
                          }`}
                        >
                          {t.type === "income" ? "+" : "-"}
                          {formatMoney(t.amount, currency)}
                        </td>

                        <td className="py-5">
                          <div className="flex gap-3">
                            <button
                              onClick={() => openEditForm(t)}
                              title="Edit transaction"
                              className="text-slate-400 hover:text-emerald-400"
                            >
                              <Pencil size={17} />
                            </button>

                            <button
                              onClick={() => deleteTransaction(t.id)}
                              title="Delete transaction"
                              className="text-slate-400 hover:text-red-400"
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}

                    {filteredTransactions.length === 0 && (
                      <tr>
                        <td
                          colSpan="6"
                          className="text-center py-10 text-slate-500"
                        >
                          No transactions found for this month.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <footer className="text-center text-xs text-slate-600 mt-8">
              FinWise AI · Your money, managed intelligently.
            </footer>
          </>
        )}
      </main>

      {/* Add/Edit Transaction Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#111722] border border-white/10 rounded-2xl p-6 w-full max-w-lg shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-xl font-bold">
                  {editingId ? "Edit Transaction" : "Add Transaction"}
                </h3>

                <p className="text-slate-500 text-sm mt-1">
                  Enter your transaction details.
                </p>
              </div>

              <button
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-white"
              >
                <X size={22} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="text-sm text-slate-400">
                  Transaction Title
                </label>

                <input
                  required
                  maxLength={60}
                  placeholder="e.g. Grocery Shopping"
                  value={form.title}
                  onChange={(e) =>
                    setForm({ ...form, title: e.target.value })
                  }
                  className="w-full mt-2 bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-sm text-slate-400">
                  Amount ({currencySymbol})
                </label>

                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Enter amount"
                  value={form.amount}
                  onChange={(e) =>
                    setForm({ ...form, amount: e.target.value })
                  }
                  className="w-full mt-2 bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-slate-400">Type</label>

                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        type: e.target.value,
                        category:
                          e.target.value === "income" ? "Salary" : "Food",
                      })
                    }
                    className="w-full mt-2 bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none"
                  >
                    <option value="expense">Expense</option>
                    <option value="income">Income</option>
                  </select>
                </div>

                <div>
                  <label className="text-sm text-slate-400">Category</label>

                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full mt-2 bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none"
                  >
                    {(form.type === "income"
                      ? ["Salary", "Freelance", "Business", "Investment", "Other"]
                      : ["Food", "Shopping", "Transport", "Entertainment", "Bills", "Health", "Education", "Other"]
                    ).map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-sm text-slate-400">Date</label>

                <input
                  required
                  type="date"
                  value={form.date}
                  onChange={(e) =>
                    setForm({ ...form, date: e.target.value })
                  }
                  className="w-full mt-2 bg-[#080b12] border border-white/10 rounded-xl p-3 outline-none"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="flex-1 border border-white/10 rounded-xl py-3 text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl py-3"
                >
                  {editingId ? "Update Transaction" : "Save Transaction"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );

}

function StatCard({ title, amount, icon: Icon }) {
  return (
    <div className="bg-[#111722] border border-white/10 rounded-2xl p-5">
      <div className="flex justify-between items-center">
        <p className="text-slate-400 text-sm">{title}</p>

        <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
          <Icon size={19} />
        </div>
      </div>

      <h3 className="text-2xl font-bold mt-5">{amount}</h3>

      <p className="text-xs text-slate-500 mt-2">
        Based on recorded transactions
      </p>
    </div>
  );
}

export default App;