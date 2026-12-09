
import { useEffect, useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Wallet, X } from "lucide-react";

const CATEGORIES = [
  "Food",
  "Shopping",
  "Transport",
  "Entertainment",
  "Bills",
  "Health",
  "Education",
  "Other",
];

const LEGACY_STORAGE_KEY = "finwise-monthly-budgets";

const getStorageKey = (userId) =>
  userId
    ? `finwise-${userId}-monthly-budgets`
    : LEGACY_STORAGE_KEY;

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

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function formatCurrency(value, currency = "INR") {
  return new Intl.NumberFormat(
    CURRENCY_LOCALES[currency] || "en-IN",
    {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }
  ).format(value);
}

export default function BudgetManagement({
  transactions = [],
  currency = "INR",
  userId,
}) {
  const STORAGE_KEY = getStorageKey(userId);
  const [budgets, setBudgets] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());

  const [form, setForm] = useState({
    category: "Food",
    limit: "",
  });

  const currentMonth = selectedMonth;
  const monthBudgets = budgets[selectedMonth] || [];

 useEffect(() => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(budgets));

  window.dispatchEvent(
    new Event("finwise-finance-data-updated")
  );
}, [budgets, STORAGE_KEY]);
  const spendingByCategory = useMemo(() => {
    const spending = {};

    transactions.forEach((transaction) => {
      const transactionMonth = String(transaction.date || "").slice(0, 7);

      if (
        transaction.type === "expense" &&
        transactionMonth === currentMonth
      ) {
        const category = transaction.category || "Other";

        spending[category] =
          (spending[category] || 0) + Number(transaction.amount || 0);
      }
    });

    return spending;
  }, [transactions, currentMonth]);

  const totalBudget = monthBudgets.reduce(
    (sum, budget) => sum + Number(budget.limit),
    0
  );

  const totalSpent = monthBudgets.reduce(
    (sum, budget) => sum + (spendingByCategory[budget.category] || 0),
    0
  );

  const remaining = totalBudget - totalSpent;

const budgetStatusData = monthBudgets.map((budget) => {
  const limit = Number(budget.limit) || 0;
  const spent = spendingByCategory[budget.category] || 0;
  const percentage = limit > 0 ? (spent / limit) * 100 : 0;

  return {
    category: budget.category,
    limit,
    spent,
    percentage,
    remaining: limit - spent,
    status:
      percentage >= 100
        ? "Exceeded"
        : percentage >= 80
          ? "Warning"
          : "Healthy",
  };
});

const exceededBudgets = budgetStatusData.filter(
  (item) => item.status === "Exceeded"
);

const warningBudgets = budgetStatusData.filter(
  (item) => item.status === "Warning"
);


  function openAddForm() {
    setEditingId(null);
    setForm({ category: "Food", limit: "" });
    setShowForm(true);
  }

  function openEditForm(budget) {
    setEditingId(budget.id);
    setForm({
      category: budget.category,
      limit: String(budget.limit),
    });
    setShowForm(true);
  }

  function handleSubmit(event) {
    event.preventDefault();

    const limit = Number(form.limit);

    if (!form.category || !Number.isFinite(limit) || limit <= 0) {
      alert("Please enter a valid budget amount.");
      return;
    }

    const duplicate = monthBudgets.some(
      (budget) =>
        budget.category === form.category && budget.id !== editingId
    );

    if (duplicate) {
      alert("A budget for this category already exists this month.");
      return;
    }

    setBudgets((previous) => {
      const existing = previous[currentMonth] || [];

      const updated = editingId
        ? existing.map((budget) =>
            budget.id === editingId
              ? { ...budget, category: form.category, limit }
              : budget
          )
        : [
            ...existing,
            {
              id: Date.now(),
              category: form.category,
              limit,
            },
          ];

      return { ...previous, [currentMonth]: updated };
    });

    setShowForm(false);
    setEditingId(null);
  }

  function deleteBudget(id) {
    if (!window.confirm("Delete this budget?")) return;

    setBudgets((previous) => ({
      ...previous,
      [currentMonth]: (previous[currentMonth] || []).filter(
        (budget) => budget.id !== id
      ),
    }));
  }

  const monthName = new Date(
    Number(currentMonth.slice(0, 4)),
    Number(currentMonth.slice(5, 7)) - 1
  ).toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Budget Management</h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage your monthly spending limits · {monthName}
          </p>
        </div>

        <button
          type="button"
          onClick={openAddForm}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          <Plus size={18} />
          Add Budget
        </button>

        <input
          type="month"
          value={selectedMonth}
          onChange={(event) => setSelectedMonth(event.target.value)}
          className="rounded-xl border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Total Budget"
          amount={totalBudget}
          currency={currency}
          icon={<Wallet size={20} />}
        />

        <SummaryCard
          title="Total Spent"
          amount={totalSpent}
          currency={currency}
          icon={<Wallet size={20} />}
        />

        <SummaryCard
          title="Remaining"
          amount={remaining}
          currency={currency}
          icon={<Wallet size={20} />}
          positive={remaining >= 0}
        />
      </div>
      
{/* Smart Budget Alert Summary */}
<div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
  <h2 className="text-lg font-semibold text-white">
    Smart Budget Alerts
  </h2>

  <p className="mt-1 text-sm text-slate-400">
    Budget health overview for {monthName}
  </p>

  <div className="mt-5 grid gap-4 sm:grid-cols-3">
    <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4">
      <p className="text-sm text-emerald-300">Healthy</p>
      <p className="mt-2 text-2xl font-bold text-emerald-400">
        {budgetStatusData.filter((item) => item.status === "Healthy").length}
      </p>
      <p className="text-xs text-slate-400">Below 80% used</p>
    </div>

    <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
      <p className="text-sm text-amber-300">Approaching Limit</p>
      <p className="mt-2 text-2xl font-bold text-amber-400">
        {warningBudgets.length}
      </p>
      <p className="text-xs text-slate-400">80% to 99.9% used</p>
    </div>

    <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4">
      <p className="text-sm text-red-300">Budget Exceeded</p>
      <p className="mt-2 text-2xl font-bold text-red-400">
        {exceededBudgets.length}
      </p>
      <p className="text-xs text-slate-400">100% or more used</p>
    </div>
  </div>

  {exceededBudgets.length > 0 && (
    <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
      <p className="font-semibold text-red-400">
        Budget limit exceeded!
      </p>
      {exceededBudgets.map((item) => (
        <p key={item.category} className="mt-2 text-sm text-slate-300">
          {item.category}: exceeded by{" "}
          {formatCurrency(Math.abs(item.remaining), currency)}
        </p>
      ))}
    </div>
  )}

  {exceededBudgets.length === 0 && warningBudgets.length > 0 && (
    <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4">
      <p className="font-semibold text-amber-400">
        Spending alert: Approaching your budget limit
      </p>
      {warningBudgets.map((item) => (
        <p key={item.category} className="mt-2 text-sm text-slate-300">
          {item.category}: {item.percentage.toFixed(1)}% used.
        </p>
      ))}
    </div>
  )}

  {budgetStatusData.length > 0 &&
    warningBudgets.length === 0 &&
    exceededBudgets.length === 0 && (
      <p className="mt-5 text-sm text-emerald-400">
        All your category budgets are currently healthy. Keep it up!
      </p>
    )}
</div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="mb-5 text-lg font-semibold">Category Budgets</h2>

        {monthBudgets.length === 0 ? (
          <div className="py-12 text-center">
            <Wallet className="mx-auto mb-3 text-slate-500" size={36} />
            <p className="font-medium">No budgets created yet</p>
            <p className="mt-1 text-sm text-slate-400">
              Add your first category budget to start tracking spending.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {monthBudgets.map((budget) => {
              const spent = spendingByCategory[budget.category] || 0;
              const percentage = (spent / budget.limit) * 100;
              const progress = Math.min(percentage, 100);

              const status =
                percentage >= 100
                  ? "Budget exceeded"
                  : percentage >= 80
                    ? "Approaching limit"
                    : "Within budget";

              const statusColor =
                percentage >= 100
                  ? "text-red-400"
                  : percentage >= 80
                    ? "text-amber-400"
                    : "text-emerald-400";

              const barColor =
                percentage >= 100
                  ? "bg-red-500"
                  : percentage >= 80
                    ? "bg-amber-400"
                    : "bg-emerald-500";

              return (
                <div key={budget.id} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{budget.category}</h3>
                      <p className="mt-1 text-sm text-slate-400">
                        {formatCurrency(spent, currency)} spent of{" "}
                        {formatCurrency(budget.limit, currency)}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className={`text-xs font-medium ${statusColor}`}>
                        {status}
                      </span>

                      <button
                        type="button"
                        onClick={() => openEditForm(budget)}
                        className="text-slate-400 hover:text-white"
                        aria-label="Edit budget"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteBudget(budget.id)}
                        className="text-slate-400 hover:text-red-400"
                        aria-label="Delete budget"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full rounded-full transition-all ${barColor}`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="flex justify-between text-xs text-slate-400">
                    <span>{percentage.toFixed(1)}% used</span>
                    <span>
                      {formatCurrency(
                        Math.max(budget.limit - spent, 0),
                        currency
                      )}{" "}
                      left
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md space-y-5 rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {editingId ? "Edit Budget" : "Create Budget"}
              </h2>

              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="text-slate-400 hover:text-white"
                aria-label="Close form"
              >
                <X size={20} />
              </button>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Category
              </label>

              <select
                value={form.category}
                onChange={(event) =>
                  setForm({ ...form, category: event.target.value })
                }
                className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500"
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Monthly Limit ({CURRENCY_SYMBOLS[currency] || "₹"})
              </label>

              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={form.limit}
                onChange={(event) =>
                  setForm({ ...form, limit: event.target.value })
                }
                placeholder="Enter budget amount"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 rounded-xl border border-slate-700 py-3 text-slate-300 hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="flex-1 rounded-xl bg-emerald-500 py-3 font-semibold text-slate-950 hover:bg-emerald-400"
              >
                {editingId ? "Save Changes" : "Create Budget"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  title,
  amount,
  currency,
  icon,
  positive = true,
}) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className="text-emerald-400">{icon}</span>
      </div>

      <p
        className={`text-2xl font-bold ${
          title === "Remaining"
            ? positive
              ? "text-emerald-400"
              : "text-red-400"
            : "text-white"
        }`}
      >
        {formatCurrency(amount, currency)}
      </p>
    </div>
  );
}