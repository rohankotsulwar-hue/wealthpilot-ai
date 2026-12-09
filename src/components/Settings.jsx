
import { useEffect, useState } from "react";
import {
  User,
  Bell,
  Palette,
  IndianRupee,
  ShieldCheck,
  Save,
  CheckCircle2,
} from "lucide-react";

const LEGACY_STORAGE_KEY = "finwise-settings";

const getStorageKey = (userId) =>
  userId
    ? `finwise-${userId}-settings`
    : LEGACY_STORAGE_KEY;

const defaultSettings = {
  name: "FinWise User",
  email: "",
  currency: "INR",
  theme: "Dark",
  budgetAlerts: true,
  savingsReminders: true,
  transactionAlerts: true,
  monthlySummary: true,
};

function Settings({
  currency = "INR",
  onCurrencyChange,
  theme = "Dark",
  onThemeChange,
  userId,
}) {
  const STORAGE_KEY = getStorageKey(userId);
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      return saved
        ? { ...defaultSettings, ...JSON.parse(saved) }
        : { ...defaultSettings, currency };
    } catch {
      return { ...defaultSettings, currency };
    }
  });

  const [savedMessage, setSavedMessage] = useState(false);

  // Keep settings synchronized with the main application
  useEffect(() => {
    setSettings((previous) => ({
      ...previous,
      currency,
      theme,
    }));
  }, [currency, theme]);

  // Automatically save settings
  useEffect(() => {
  if (!userId) return;

  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));

  window.dispatchEvent(
    new Event("finwise-finance-data-updated")
  );
}, [settings, STORAGE_KEY, userId]);

  const updateSetting = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    // Immediately update global currency
    if (key === "currency" && onCurrencyChange) {
      onCurrencyChange(value);
    }

    // Immediately update global theme
    if (key === "theme" && onThemeChange) {
      onThemeChange(value);
    }

    setSavedMessage(false);
  };

  const handleSave = () => {
    if (!userId) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    setSavedMessage(true);
  };

  const sections = [
    {
      title: "Notifications",
      description: "Choose which financial updates you want to receive.",
      icon: Bell,
      options: [
        {
          key: "budgetAlerts",
          label: "Budget Alerts",
          description: "Get notified when spending approaches your budget.",
        },
        {
          key: "savingsReminders",
          label: "Savings Reminders",
          description: "Receive reminders about your savings goals.",
        },
        {
          key: "transactionAlerts",
          label: "Transaction Alerts",
          description: "Stay informed about recorded transactions.",
        },
        {
          key: "monthlySummary",
          label: "Monthly Summary",
          description: "Show a summary of your monthly financial activity.",
        },
      ],
    },
  ];

  return (
    <div className="space-y-7">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage your profile and FinWise preferences.
        </p>
      </div>

      {/* Profile Settings */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/10 p-3">
            <User className="text-emerald-400" size={21} />
          </div>
          <div>
            <h2 className="font-semibold text-white">Profile Information</h2>
            <p className="text-xs text-slate-400">
              Manage your personal details.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm text-slate-400">
              Display Name
            </label>
            <input
              type="text"
              value={settings.name}
              onChange={(event) =>
                updateSetting("name", event.target.value)
              }
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm text-slate-400">
              Email Address
            </label>
            <input
              type="email"
              value={settings.email}
              onChange={(event) =>
                updateSetting("email", event.target.value)
              }
              placeholder="Enter your email"
              className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500"
            />
          </div>
        </div>
      </section>

      {/* Currency Settings */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-blue-500/10 p-3">
            <IndianRupee className="text-blue-400" size={21} />
          </div>
          <div>
            <h2 className="font-semibold text-white">Currency</h2>
            <p className="text-xs text-slate-400">
              Choose your preferred display currency.
            </p>
          </div>
        </div>

        <select
          value={settings.currency}
          onChange={(event) =>
            updateSetting("currency", event.target.value)
          }
          className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white outline-none focus:border-emerald-500 sm:max-w-sm"
        >
          <option value="INR">Indian Rupee (₹ INR)</option>
          <option value="USD">US Dollar ($ USD)</option>
          <option value="EUR">Euro (€ EUR)</option>
          <option value="GBP">British Pound (£ GBP)</option>
        </select>

        <p className="mt-2 text-xs text-slate-500">
          Currency formatting updates across the dashboard immediately.
          Existing transaction amounts remain unchanged in INR.
          No exchange-rate conversion is applied.
        </p>
      </section>

      {/* Theme Settings */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="mb-5 flex items-center gap-3">
          <div className="rounded-xl bg-purple-500/10 p-3">
            <Palette className="text-purple-400" size={21} />
          </div>
          <div>
            <h2 className="font-semibold text-white">Appearance</h2>
            <p className="text-xs text-slate-400">
              Choose your dashboard theme.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          {["Dark", "Light"].map((theme) => (
            <button
              key={theme}
              onClick={() => updateSetting("theme", theme)}
              className={`rounded-xl border px-6 py-3 text-sm font-medium transition ${
                settings.theme === theme
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-400"
                  : "border-slate-700 bg-slate-800 text-slate-300 hover:border-slate-500"
              }`}
            >
              {theme} Mode
            </button>
          ))}
        </div>

        <p className="mt-2 text-xs text-slate-500">
           Theme changes apply across the dashboard immediately and remain saved
           after refreshing the page.
        </p>
      </section>

      {/* Notification Settings */}
      {sections.map((section) => {
        const Icon = section.icon;

        return (
          <section
            key={section.title}
            className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
          >
            <div className="mb-5 flex items-center gap-3">
              <div className="rounded-xl bg-amber-500/10 p-3">
                <Icon className="text-amber-400" size={21} />
              </div>
              <div>
                <h2 className="font-semibold text-white">
                  {section.title}
                </h2>
                <p className="text-xs text-slate-400">
                  {section.description}
                </p>
              </div>
            </div>

            <div className="space-y-5">
              {section.options.map((option) => (
                <div
                  key={option.key}
                  className="flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-white">
                      {option.label}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {option.description}
                    </p>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings[option.key]}
                    onClick={() =>
                      updateSetting(option.key, !settings[option.key])
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      settings[option.key]
                        ? "bg-emerald-500"
                        : "bg-slate-700"
                    }`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${
                        settings[option.key]
                          ? "left-6"
                          : "left-1"
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {/* Privacy Information */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-1 text-emerald-400" size={22} />
          <div>
            <h2 className="font-semibold text-white">Privacy & Security</h2>
            <p className="mt-1 text-sm leading-6 text-slate-400">
              Your current app preferences are stored locally in your
              browser. This section does not provide account authentication
              or cloud backup.
            </p>
          </div>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex flex-wrap items-center gap-4">
        <button
          onClick={handleSave}
          className="flex items-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          <Save size={18} />
          Save Settings
        </button>

        {savedMessage && (
          <p className="flex items-center gap-2 text-sm text-emerald-400">
            <CheckCircle2 size={18} />
            Settings saved successfully!
          </p>
        )}
      </div>
    </div>
  );
}

export default Settings;