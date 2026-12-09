
import { useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PiggyBank,
  ChartNoAxesCombined,
  Target,
  Lightbulb,
  Award,
  Download,
} from "lucide-react";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = [
  "#10b981", "#3b82f6", "#f59e0b", "#a78bfa",
  "#f43f5e", "#06b6d4", "#f97316", "#84cc16",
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

const formatCurrency = (amount, currency = "INR") =>
  new Intl.NumberFormat(CURRENCY_LOCALES[currency] || "en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);

const getLocalMonth = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

const getMonthKey = (date) => {
  if (!date) return "";
  return String(date).slice(0, 7);
};

const getMonthLabel = (monthKey) => {
  const [year, month] = monthKey.split("-");
  return new Date(Number(year), Number(month) - 1).toLocaleDateString(
    "en-IN",
    { month: "short", year: "numeric" }
  );
};

function Analytics({ transactions = [], currency = "INR" }) {
  const currentMonth = getLocalMonth();
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const currencySymbol = CURRENCY_SYMBOLS[currency] || "₹";

  const availableMonths = useMemo(() => {
    const months = transactions
      .map((transaction) => getMonthKey(transaction.date))
      .filter(Boolean);

    return [...new Set([currentMonth, ...months])].sort().reverse();
  }, [transactions, currentMonth]);

  const monthlyTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) => getMonthKey(transaction.date) === selectedMonth
      ),
    [transactions, selectedMonth]
  );

  const income = monthlyTransactions
    .filter((item) => item.type === "income")
    .reduce((total, item) => total + (Number(item.amount) || 0), 0);

  const expenses = monthlyTransactions
    .filter((item) => item.type === "expense")
    .reduce((total, item) => total + (Number(item.amount) || 0), 0);

  const savings = income - expenses;
  const savingsRate = income > 0 ? (savings / income) * 100 : 0;

  const previousDate = useMemo(() => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const date = new Date(year, month - 2, 1);

    return `${date.getFullYear()}-${String(
      date.getMonth() + 1
    ).padStart(2, "0")}`;
  }, [selectedMonth]);

  const previousTransactions = useMemo(
    () =>
      transactions.filter(
        (item) => getMonthKey(item.date) === previousDate
      ),
    [transactions, previousDate]
  );

  const previousExpenses = previousTransactions
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const expenseChange =
    previousExpenses > 0
      ? ((expenses - previousExpenses) / previousExpenses) * 100
      : null;

  const categoryData = useMemo(() => {
    const totals = {};

    monthlyTransactions
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        const category = item.category || "Other";
        totals[category] =
          (totals[category] || 0) + (Number(item.amount) || 0);
      });

    return Object.entries(totals)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [monthlyTransactions]);

  const topCategory = categoryData[0] || null;

const savingsRecommendations = categoryData.slice(0, 3).map((item) => {
  const potentialSavings = item.value * 0.10;

  const tips = {
    Food: "Plan meals, reduce food delivery, and track grocery purchases.",
    Shopping: "Set a shopping limit and avoid unnecessary purchases.",
    Transport: "Compare travel options and combine nearby trips.",
    Entertainment: "Review subscriptions and cancel services you rarely use.",
    Bills: "Review electricity usage and compare available plans.",
    Health: "Plan healthcare expenses and review recurring costs.",
    Education: "Compare learning resources and plan study purchases.",
    Other: "Review miscellaneous purchases and identify avoidable expenses.",
  };

  return {
    category: item.name,
    spending: item.value,
    potentialSavings,
    tip: tips[item.name] || "Review this category and identify expenses you can reduce.",
  };
});

const totalPotentialSavings = savingsRecommendations.reduce(
  (total, item) => total + item.potentialSavings,
  0
);

  const monthlyChartData = useMemo(() => {
    const [year, month] = selectedMonth.split("-").map(Number);

    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(year, month - 1 - (5 - index), 1);
      const monthKey = `${date.getFullYear()}-${String(
        date.getMonth() + 1
      ).padStart(2, "0")}`;

      const items = transactions.filter(
        (item) => getMonthKey(item.date) === monthKey
      );

      return {
        month: getMonthLabel(monthKey),
        income: items
          .filter((item) => item.type === "income")
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
        expenses: items
          .filter((item) => item.type === "expense")
          .reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
      };
    });
  }, [transactions, selectedMonth]);

  const insights = [];

  if (monthlyTransactions.length === 0) {
    insights.push("No transactions are recorded for this month yet.");
  } else {
    if (savings < 0) {
      insights.push("Your expenses exceed your income. Review non-essential spending.");
    } else if (income > 0) {
      insights.push(
        `You saved ${formatCurrency(savings, currency)} this month, a savings rate of ${savingsRate.toFixed(1)}%.`
      );
    }

    if (topCategory) {
      const percentage = expenses > 0
        ? (topCategory.value / expenses) * 100
        : 0;

      insights.push(
        `${topCategory.name} is your highest spending category at ${formatCurrency(topCategory.value, currency)} (${percentage.toFixed(1)}% of expenses).`
      );
    }

    if (expenseChange !== null) {
      if (expenseChange > 0) {
        insights.push(
          `Your expenses increased by ${expenseChange.toFixed(1)}% compared with the previous month.`
        );
      } else if (expenseChange < 0) {
        insights.push(
          `Your expenses decreased by ${Math.abs(expenseChange).toFixed(1)}% compared with the previous month.`
        );
      } else {
        insights.push("Your expenses are unchanged compared with the previous month.");
      }
    } else {
      insights.push("There is not enough previous-month expense data for comparison.");
    }
  }

  const summaryCards = [
    
    {
      title: "Total Income",
      amount: income,
      icon: TrendingUp,
      color: "text-emerald-400",
      background: "bg-emerald-500/10",
    },
    {
      title: "Total Expenses",
      amount: expenses,
      icon: TrendingDown,
      color: "text-rose-400",
      background: "bg-rose-500/10",
    },
    {
      title: "Net Savings",
      amount: savings,
      icon: PiggyBank,
      color: savings >= 0 ? "text-blue-400" : "text-rose-400",
      background: "bg-blue-500/10",
    },
    {
      title: "Savings Rate",
      amount: `${savingsRate.toFixed(1)}%`,
      icon: Target,
      color: "text-amber-400",
      background: "bg-amber-500/10",
      isText: true,
    },
  ];
    // Automatic Monthly Financial Summary
  const monthlySummary = useMemo(() => {
    if (monthlyTransactions.length === 0) {
      return `No transactions are recorded for ${getMonthLabel(selectedMonth)}. Add transactions to generate your monthly financial summary.`;
    }

    const monthLabel = getMonthLabel(selectedMonth);

    let summary = `In ${monthLabel}, your total income was ${formatCurrency(income, currency)} and your total expenses were ${formatCurrency(expenses, currency)}. `;

    if (savings >= 0) {
      summary += `You saved ${formatCurrency(savings, currency)}, achieving a savings rate of ${savingsRate.toFixed(1)}%. `;
    } else {
      summary += `You spent ${formatCurrency(Math.abs(savings), currency)} more than your income. Review your spending to improve your financial position. `;
    }

    if (topCategory) {
      summary += `${topCategory.name} was your highest spending category, accounting for ${formatCurrency(topCategory.value, currency)}. `;
    }

    if (expenseChange !== null) {
      summary += expenseChange > 0
        ? `Expenses increased by ${expenseChange.toFixed(1)}% compared with the previous month.`
        : expenseChange < 0
          ? `Expenses decreased by ${Math.abs(expenseChange).toFixed(1)}% compared with the previous month.`
          : "Expenses remained unchanged compared with the previous month.";
    }

    return summary;
  }, [
    monthlyTransactions,
    selectedMonth,
    income,
    expenses,
    savings,
    savingsRate,
    topCategory,
    expenseChange,
    currency,
  ]);

  const exportMonthlyReport = () => {
    const rows = [
      ["FinWise AI Monthly Financial Report"],
      ["Month", getMonthLabel(selectedMonth)],
      ["Currency", currency],
      ["Income", income],
      ["Expenses", expenses],
      ["Net Savings", savings],
      ["Savings Rate", `${savingsRate.toFixed(1)}%`],
      ["Top Spending Category", topCategory?.name || "No data"],
      ["Top Category Spending", topCategory?.value || 0],
      [],
      ["Category", "Amount"],
      ...categoryData.map((item) => [item.name, item.value]),
    ];

    const escapeCSV = (value) => {
      let text = String(value ?? "");
      if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
      return `"${text.replace(/"/g, '""')}"`;
    };

    const csv = rows.map((row) => row.map(escapeCSV).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `FinWise_Report_${selectedMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const exportMonthlyPDF = () => {
    const doc = new jsPDF();

    const formatPdfCurrency = (amount) => {
      const formattedAmount = new Intl.NumberFormat("en-IN", {
        maximumFractionDigits: 0,
      }).format(Number(amount) || 0);

      return `INR ${formattedAmount}`;
    };

    const cleanPdfText = (text) =>
      String(text)
        .replace(/₹\s*/g, "INR ")
        .replace(/¹\s*/g, "INR ");

    // Report heading
    doc.setFontSize(20);
    doc.setTextColor(16, 185, 129);
    doc.text("FinWise AI", 14, 20);

    doc.setFontSize(15);
    doc.setTextColor(30, 41, 59);
    doc.text("Monthly Financial Report", 14, 30);

    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Month: ${getMonthLabel(selectedMonth)}`, 14, 39);
    doc.text(`Currency: ${currency}`, 14, 45);

    // Financial summary
    autoTable(doc, {
      startY: 53,
      head: [["Financial Metric", "Amount"]],
      body: [
        ["Total Income", formatPdfCurrency(income, currency)],
        ["Total Expenses", formatPdfCurrency(expenses, currency)],
        ["Net Savings", formatPdfCurrency(savings, currency)],
        ["Savings Rate", `${savingsRate.toFixed(1)}%`],
      ],
      theme: "grid",
      headStyles: { fillColor: [16, 185, 129] },
    });

    // Category breakdown
    const categoryStartY = doc.lastAutoTable.finalY + 12;

    doc.setFontSize(13);
    doc.setTextColor(30, 41, 59);
    doc.text("Expense Breakdown", 14, categoryStartY);

    autoTable(doc, {
      startY: categoryStartY + 5,
      head: [["Category", "Amount"]],
      body: categoryData.length
        ? categoryData.map((item) => [
            item.name,
            formatPdfCurrency(item.value, currency),
          ])
        : [["No expense data", "-"]],
      theme: "striped",
      headStyles: { fillColor: [59, 130, 246] },
    });

    // Financial insights
    let finalY = doc.lastAutoTable.finalY + 12;

    if (finalY > 250) {
      doc.addPage();
      finalY = 20;
    }

    doc.setFontSize(13);
    doc.setTextColor(30, 41, 59);
    doc.text("Monthly Financial Insights", 14, finalY);

    autoTable(doc, {
      startY: finalY + 5,
      body: [
        [cleanPdfText(monthlySummary)],
        ...insights.map((item) => [cleanPdfText(item)]),
      ],
      theme: "plain",
      styles: {
        fontSize: 9,
        cellPadding: 3,
        overflow: "linebreak",
      },
    });

    // Savings recommendations
    let recommendationY = doc.lastAutoTable.finalY + 12;

    if (recommendationY > 250) {
      doc.addPage();
      recommendationY = 20;
    }

    doc.setFontSize(13);
    doc.setTextColor(30, 41, 59);
    doc.text("Personalized Savings Recommendations", 14, recommendationY);

    autoTable(doc, {
      startY: recommendationY + 5,
      head: [["Category", "Current Spending", "Potential Savings"]],
      body: savingsRecommendations.length
        ? savingsRecommendations.map((item) => [
            item.category,
            formatPdfCurrency(item.spending, currency),
            formatPdfCurrency(item.potentialSavings, currency),
          ])
        : [["No recommendations available", "-", "-"]],
      theme: "striped",
      headStyles: { fillColor: [16, 185, 129] },
    });

    // Footer with page numbers
    const pageCount = doc.internal.getNumberOfPages();

    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text(
        `FinWise AI | Page ${page} of ${pageCount}`,
        14,
        287
      );
    }

    doc.save(`FinWise_Monthly_Report_${selectedMonth}.pdf`);
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Smart Financial Insights
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Your monthly financial performance and spending report.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <select
            value={selectedMonth}
            onChange={(event) => setSelectedMonth(event.target.value)}
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-white outline-none focus:border-emerald-500"
          >
            {availableMonths.map((month) => (
              <option key={month} value={month}>
                {getMonthLabel(month)}
              </option>
            ))}
          </select>

          <button
            onClick={exportMonthlyReport}
            className="flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
          >
            <Download size={17} />
            Export Report
          </button>
          <button
            onClick={exportMonthlyPDF}
              className="flex items-center gap-2 rounded-xl border border-emerald-500 px-4 py-3 text-sm font-semibold text-emerald-400 hover:bg-emerald-500/10"
          >
            <Download size={17} />
             Download PDF
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => {
          const Icon = card.icon;

          return (
            <div
              key={card.title}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">{card.title}</p>
                <div className={`rounded-xl p-3 ${card.background}`}>
                  <Icon size={20} className={card.color} />
                </div>
              </div>

              <h2 className="mt-4 text-2xl font-bold text-white">
                {card.isText
                  ? card.amount
                  : formatCurrency(card.amount, currency)}
              </h2>
            </div>
          );
        })}
      </div>
      {/* Automatic Monthly Financial Summary */}
        <section className="rounded-2xl border border-blue-500/20 bg-slate-900/70 p-5">
         <div className="flex items-center gap-3 mb-4">
            <div className="rounded-xl bg-blue-500/10 p-3">
             <Wallet className="text-blue-400" size={23} />
            </div>
          <div>
            <h2 className="font-semibold text-white">
              Monthly Financial Summary
              </h2>
              <p className="text-xs text-slate-400">
              Automatically generated overview for {getMonthLabel(selectedMonth)}
              </p>
             </div>
            </div>
              <p className="text-sm leading-7 text-slate-300">
              {monthlySummary}
              </p>
            </section>

      {/* Smart insights */}
      <section className="rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/10 to-slate-900 p-5">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/10 p-3">
            <Lightbulb className="text-emerald-400" size={22} />
          </div>
          <div>
            <h2 className="font-semibold text-white">Smart Financial Insights</h2>
            <p className="text-xs text-slate-400">
              Automatically calculated from your transactions
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {insights.map((insight, index) => (
            <div key={index} className="flex gap-3 text-sm text-slate-300">
              <span className="text-emerald-400">•</span>
              <p>{insight}</p>
            </div>
          ))}
        </div>
      </section>

{/* Personalized Savings Recommendations */}
<section className="rounded-2xl border border-emerald-500/20 bg-slate-900/70 p-5">
  <div className="flex items-center gap-3 mb-2">
    <div className="rounded-xl bg-emerald-500/10 p-3">
      <PiggyBank className="text-emerald-400" size={23} />
    </div>
    <div>
      <h2 className="font-semibold text-white">
        Personalized Savings Recommendations
      </h2>
      <p className="text-xs text-slate-400">
        Practical suggestions based on your actual spending
      </p>
    </div>
  </div>

  {savingsRecommendations.length > 0 ? (
    <>
      <div className="mt-5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4">
        <p className="text-sm text-slate-400">
          Estimated Monthly Savings Opportunity
        </p>
        <h3 className="mt-1 text-3xl font-bold text-emerald-400">
          {formatCurrency(totalPotentialSavings, currency)}
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Potential savings if you reduce spending by 10% in the
          categories below.
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {savingsRecommendations.map((item) => (
          <div
            key={item.category}
            className="rounded-xl border border-slate-800 bg-slate-800/40 p-4"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <h3 className="font-semibold text-white">
                {item.category}
              </h3>
              <span className="text-sm font-semibold text-emerald-400">
                Save {formatCurrency(item.potentialSavings, currency)}
              </span>
            </div>

            <p className="mt-2 text-xs text-slate-400">
              Current spending: {formatCurrency(item.spending, currency)}
            </p>

            <p className="mt-2 text-sm text-slate-300">
              {item.tip}
            </p>
          </div>
        ))}
      </div>
    </>
  ) : (
    <p className="mt-5 text-sm text-slate-400">
      Add some expense transactions to receive personalized savings recommendations.
    </p>
  )}
</section>

      {/* Top category and comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-3">
            <Award className="text-amber-400" size={23} />
            <h2 className="font-semibold text-white">Top Spending Category</h2>
          </div>

          {topCategory ? (
            <>
              <p className="mt-5 text-sm text-slate-400">{topCategory.name}</p>
              <h3 className="mt-1 text-3xl font-bold text-white">
                {formatCurrency(topCategory.value, currency)}
              </h3>
              <p className="mt-2 text-xs text-slate-400">
                {expenses > 0
                  ? `${((topCategory.value / expenses) * 100).toFixed(1)}% of your monthly expenses`
                  : "No expenses recorded"}
              </p>
            </>
          ) : (
            <p className="mt-5 text-sm text-slate-500">
              No spending data available.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <div className="flex items-center gap-3">
            <ChartNoAxesCombined className="text-blue-400" size={23} />
            <h2 className="font-semibold text-white">Month-over-Month Comparison</h2>
          </div>

          <p className="mt-5 text-sm text-slate-400">
            Previous month expenses
          </p>
          <h3 className="mt-1 text-3xl font-bold text-white">
            {formatCurrency(previousExpenses, currency)}
          </h3>

          <p className="mt-3 text-sm">
            {expenseChange === null
              ? "Not enough previous-month data to compare."
              : expenseChange > 0
              ? <span className="text-rose-400">Expenses increased by {expenseChange.toFixed(1)}%.</span>
              : expenseChange < 0
              ? <span className="text-emerald-400">Expenses decreased by {Math.abs(expenseChange).toFixed(1)}%.</span>
              : <span className="text-slate-400">Expenses remained unchanged.</span>}
          </p>
        </div>
      </div>

      {/* Income vs Expenses */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-6 flex items-center gap-3">
          <ChartNoAxesCombined className="text-emerald-400" size={22} />
          <div>
            <h2 className="font-semibold text-white">Income vs Expenses</h2>
            <p className="text-xs text-slate-400">
              Monthly comparison for the last six months
            </p>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#263244" vertical={false} />
              <XAxis dataKey="month" stroke="#94a3b8" tickLine={false} axisLine={false} />
              <YAxis
                stroke="#94a3b8"
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => `${currencySymbol}${value / 1000}k`}
              />
              <Tooltip
                formatter={(value) => formatCurrency(value, currency)}
                contentStyle={{
                  backgroundColor: "#0f172a",
                  border: "1px solid #334155",
                  borderRadius: "12px",
                  color: "#fff",
                }}
              />
              <Bar dataKey="income" name="Income" fill="#10b981" radius={[5, 5, 0, 0]} />
              <Bar dataKey="expenses" name="Expenses" fill="#f43f5e" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Expense breakdown */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="font-semibold text-white">Expense Breakdown</h2>
          <p className="mt-1 text-xs text-slate-400">
            Spending by category for the selected month
          </p>

          {categoryData.length > 0 ? (
            <>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      innerRadius={55}
                      paddingAngle={3}
                    >
                      {categoryData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={COLORS[index % COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(value, currency)}
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid #334155",
                        borderRadius: "12px",
                        color: "#fff",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-3">
                {categoryData.map((item, index) => (
                  <div key={item.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2 text-slate-300">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      {item.name}
                    </div>
                    <span className="font-medium text-white">
                      {formatCurrency(item.value, currency)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex h-64 items-center justify-center text-sm text-slate-500">
              No expense data for this month.
            </div>
          )}
        </section>

        {/* Savings analysis */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
          <h2 className="font-semibold text-white">Savings Analysis</h2>
          <p className="mt-1 text-xs text-slate-400">
            Your financial position for the selected month
          </p>

          <div className="mt-6 rounded-xl bg-slate-800/60 p-5">
            <p className="text-sm text-slate-400">Net Savings</p>
            <h3 className={`mt-2 text-3xl font-bold ${savings >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {formatCurrency(savings, currency)}
            </h3>
            <p className="mt-2 text-xs text-slate-400">
              {savings >= 0
                ? "Your income is higher than your expenses."
                : "Your expenses are higher than your income."}
            </p>
          </div>

          <div className="mt-5 space-y-5">
            <div>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-slate-400">Savings Rate</span>
                <span className="text-emerald-400">{savingsRate.toFixed(1)}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500"
                  style={{ width: `${Math.max(0, Math.min(savingsRate, 100))}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-2 flex justify-between text-sm">
                <span className="text-slate-400">Expenses / Income</span>
                <span className="text-rose-400">
                  {income > 0 ? `${((expenses / income) * 100).toFixed(1)}%` : "N/A"}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-rose-500"
                  style={{
                    width: `${income > 0 ? Math.min((expenses / income) * 100, 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default Analytics; 