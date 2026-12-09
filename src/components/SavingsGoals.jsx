
import { useEffect, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Target,
  Wallet,
  X,
  TrendingUp,
  CalendarDays,
} from "lucide-react";

const LEGACY_STORAGE_KEY = "finwise-savings-goals";

const getStorageKey = (userId) =>
  userId
    ? `finwise-${userId}-savings-goals`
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

export default function SavingsGoals({
  currency = "INR",
  userId,
}) {
  const STORAGE_KEY = getStorageKey(userId);
  const [goals, setGoals] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
      return [];
    }
  });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showAddMoney, setShowAddMoney] = useState(null);
  const [savingAmount, setSavingAmount] = useState("");

  const [form, setForm] = useState({
    name: "",
    target: "",
    saved: "",
    deadline: "",
  });

  useEffect(() => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(goals));

  window.dispatchEvent(
    new Event("finwise-finance-data-updated")
  );

  window.dispatchEvent(
    new Event("finwise-savings-goals-updated")
  );
}, [goals, STORAGE_KEY]);

  const totalTarget = goals.reduce(
    (sum, goal) => sum + Number(goal.target),
    0
  );

  const totalSaved = goals.reduce(
    (sum, goal) => sum + Number(goal.saved),
    0
  );

  const totalRemaining = Math.max(totalTarget - totalSaved, 0);

  function openAddForm() {
    setEditingId(null);
    setForm({
      name: "",
      target: "",
      saved: "",
      deadline: "",
    });
    setShowForm(true);
  }

  function openEditForm(goal) {
    setEditingId(goal.id);
    setForm({
      name: goal.name,
      target: String(goal.target),
      saved: String(goal.saved),
      deadline: goal.deadline,
    });
    setShowForm(true);
  }

  function handleSubmit(event) {
    event.preventDefault();

    const target = Number(form.target);
    const saved = Number(form.saved);

    if (
      !form.name.trim() ||
      !Number.isFinite(target) ||
      target <= 0 ||
      !Number.isFinite(saved) ||
      saved < 0 ||
      saved > target
    ) {
      alert(
        "Please enter valid goal details. Savings cannot exceed the target."
      );
      return;
    }

    const goalData = {
      id: editingId || Date.now(),
      name: form.name.trim(),
      target,
      saved,
      deadline: form.deadline,
    };

    if (editingId) {
      setGoals((previous) =>
        previous.map((goal) =>
          goal.id === editingId ? goalData : goal
        )
      );
    } else {
      setGoals((previous) => [...previous, goalData]);
    }

    setShowForm(false);
    setEditingId(null);
  }

  function addMoney(id) {
    const amount = Number(savingAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      alert("Please enter a valid saving amount.");
      return;
    }

    const goal = goals.find((item) => item.id === id);

    if (!goal || amount + Number(goal.saved) > Number(goal.target)) {
      alert("The amount exceeds the remaining goal target.");
      return;
    }

    setGoals((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, saved: Number(item.saved) + amount }
          : item
      )
    );

    setShowAddMoney(null);
    setSavingAmount("");
  }

  function deleteGoal(id) {
    if (!window.confirm("Are you sure you want to delete this goal?")) {
      return;
    }

    setGoals((previous) => previous.filter((goal) => goal.id !== id));
  }

  return (
    <div className="space-y-6 text-slate-100">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Savings Goals</h1>
          <p className="mt-1 text-sm text-slate-400">
            Plan your savings and achieve your financial dreams.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 hover:bg-emerald-400"
        >
          <Plus size={18} />
          Create Goal
        </button>
      </div>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Total Target"
          amount={totalTarget}
          currency={currency}
          icon={<Target size={20} />}
        />

        <SummaryCard
          title="Total Saved"
          amount={totalSaved}
          currency={currency}
          icon={<Wallet size={20} />}
        />

        <SummaryCard
          title="Remaining"
          amount={totalRemaining}
          currency={currency}
          icon={<TrendingUp size={20} />}
        />
      </div>

      {/* Goals */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <h2 className="mb-5 text-lg font-semibold">Your Goals</h2>

        {goals.length === 0 ? (
          <div className="py-12 text-center">
            <Target className="mx-auto mb-3 text-slate-500" size={38} />
            <p className="font-medium">No savings goals yet</p>
            <p className="mt-1 text-sm text-slate-400">
              Create your first goal and start saving.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-2">
            {goals.map((goal) => {
              const percentage = (goal.saved / goal.target) * 100;
              const remaining = Math.max(goal.target - goal.saved, 0);

              return (
                <div
                  key={goal.id}
                  className="space-y-4 rounded-2xl border border-slate-800 bg-[#080b12] p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-semibold">{goal.name}</h3>
                      <p className="mt-1 flex items-center gap-2 text-xs text-slate-400">
                        <CalendarDays size={14} />
                        {goal.deadline
                          ? `Target date: ${goal.deadline}`
                          : "No target date"}
                      </p>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={() => openEditForm(goal)}
                        className="text-slate-400 hover:text-emerald-400"
                        aria-label="Edit goal"
                      >
                        <Pencil size={17} />
                      </button>

                      <button
                        onClick={() => deleteGoal(goal.id)}
                        className="text-slate-400 hover:text-red-400"
                        aria-label="Delete goal"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-xs text-slate-400">Saved</p>
                      <p className="text-xl font-bold text-emerald-400">
                        {formatCurrency(goal.saved, currency)}
                      </p>
                    </div>

                    <p className="text-sm text-slate-400">
                      of {formatCurrency(goal.target, currency)}
                    </p>
                  </div>

                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{
                        width: `${Math.min(percentage, 100)}%`,
                      }}
                    />
                  </div>

                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-emerald-400">
                      {percentage.toFixed(1)}% completed
                    </span>

                    <span className="text-slate-400">
                      {formatCurrency(remaining, currency)} left
                    </span>
                  </div>

                  {showAddMoney === goal.id ? (
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        placeholder={`Enter amount (${CURRENCY_SYMBOLS[currency] || "₹"})`}
                        value={savingAmount}
                        onChange={(event) =>
                          setSavingAmount(event.target.value)
                        }
                        className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 p-3 text-white outline-none focus:border-emerald-500"
                      />

                      <button
                        onClick={() => addMoney(goal.id)}
                        className="rounded-xl bg-emerald-500 px-4 font-semibold text-slate-950"
                      >
                        Save
                      </button>

                      <button
                        onClick={() => {
                          setShowAddMoney(null);
                          setSavingAmount("");
                        }}
                        className="rounded-xl border border-slate-700 px-3 text-slate-300"
                        aria-label="Cancel adding money"
                      >
                        <X size={18} />
                      </button>
                    </div>
                  ) : goal.saved < goal.target ? (
                    <button
                      onClick={() => {
                        setShowAddMoney(goal.id);
                        setSavingAmount("");
                      }}
                      className="w-full rounded-xl bg-emerald-500/10 py-3 text-sm font-semibold text-emerald-400 hover:bg-emerald-500/20"
                    >
                      + Add Money
                    </button>
                  ) : (
                    <div className="rounded-xl bg-emerald-500/10 py-3 text-center text-sm font-semibold text-emerald-400">
                      Goal Achieved!
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create/Edit Goal Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md space-y-5 rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">
                {editingId ? "Edit Savings Goal" : "Create Savings Goal"}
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
                Goal Name
              </label>

              <input
                required
                maxLength={60}
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
                placeholder="e.g. Buy a Laptop"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Target Amount ({CURRENCY_SYMBOLS[currency] || "₹"})
              </label>

              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={form.target}
                onChange={(event) =>
                  setForm({ ...form, target: event.target.value })
                }
                placeholder="Enter target amount"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Already Saved ({CURRENCY_SYMBOLS[currency] || "₹"})
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.saved}
                onChange={(event) =>
                  setForm({ ...form, saved: event.target.value })
                }
                placeholder="Enter saved amount"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 p-3 text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm text-slate-300">
                Target Date
              </label>

              <input
                type="date"
                value={form.deadline}
                onChange={(event) =>
                  setForm({ ...form, deadline: event.target.value })
                }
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
                {editingId ? "Save Changes" : "Create Goal"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ title, amount, currency, icon }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-400">{title}</p>
        <span className="text-emerald-400">{icon}</span>
      </div>

      <p className="text-2xl font-bold text-white">
        {formatCurrency(amount, currency)}
      </p>
    </div>
  );
}