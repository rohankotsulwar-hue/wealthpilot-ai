
import { useState, useEffect } from "react";
import {
  Bot,
  Send,
  User,
  Sparkles,
  TrendingUp,
  Wallet,
  PiggyBank,
  Loader2,
  Trash2,
} from "lucide-react";

const getStorageKey = (userId) => `finwise-${userId}-ai-chat-history`;

const INITIAL_MESSAGE = {
  role: "assistant",
  content:
    "Hello! I'm your FinWise Money Assistant, powered by AI. Ask me about your spending, income, savings, or budgeting. How can I help you today?",
};

function AIAssistant({ transactions = [], currency = "INR", userId, authToken }) {
  const STORAGE_KEY = getStorageKey(userId);
  // Restore saved conversation
  const [messages, setMessages] = useState(() => {
    try {
      const savedMessages = userId ? localStorage.getItem(STORAGE_KEY) : null;

      if (savedMessages) {
        const parsed = JSON.parse(savedMessages);

        if (
          Array.isArray(parsed) &&
          parsed.every(
            (item) =>
              item &&
              ["user", "assistant"].includes(item.role) &&
              typeof item.content === "string"
          )
        ) {
          return parsed.length > 0 ? parsed : [INITIAL_MESSAGE];
        }
      }
    } catch (error) {
      console.error("Unable to load chat history:", error);
    }

    return [INITIAL_MESSAGE];
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Automatically save conversation
  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-100))
      );
    } catch (error) {
      console.error("Unable to save chat history:", error);
    }
  }, [messages, STORAGE_KEY, userId]);

  const suggestions = [
    "Analyse my expenses",
    "How much did I save?",
    "Where am I spending the most?",
    "Give me saving tips",
  ];

  // Clear conversation
  const handleClearChat = () => {
    if (loading) return;

    setMessages([INITIAL_MESSAGE]);
    setInput("");
    if (userId) localStorage.removeItem(STORAGE_KEY);
  };

  // Send message to AI
  const handleSend = async (message = input) => {
    const question = message.trim();

    if (!question || loading) return;

    const updatedHistory = [
      ...messages,
      { role: "user", content: question },
    ].slice(-20);

    setMessages(updatedHistory);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("https://wealthpilot-ai-m71n.onrender.com/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          message: question,
          transactions: transactions,
          history: updatedHistory,
          currency: currency,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "AI request failed.");
      }

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: data.reply,
        },
      ]);
    } catch (error) {
      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content:
            "Sorry, I couldn't connect to the AI service. Please check that your backend is running and try again. Error: " +
            error.message,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-emerald-500/10 p-3">
            <Bot className="text-emerald-400" size={25} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-white">
              AI Money Assistant
            </h1>
            <p className="text-sm text-slate-400">
              Your personal financial companion
            </p>
          </div>
        </div>

        {/* Clear Chat Button */}
        <button
          onClick={handleClearChat}
          disabled={loading}
          title="Clear conversation"
          className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-300 transition hover:border-red-500/50 hover:text-red-400 disabled:opacity-40"
        >
          <Trash2 size={17} />
          <span className="hidden sm:inline">Clear Chat</span>
        </button>
      </div>

      {/* Assistant Overview */}
      <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-r from-emerald-500/10 to-slate-900 p-5">
        <div className="flex items-center gap-2 text-emerald-400">
          <Sparkles size={19} />
          <span className="text-sm font-semibold">
            Groq AI Money Insights
          </span>
        </div>

        <p className="mt-2 text-sm leading-6 text-slate-300">
          Ask questions about your finances and get AI-powered insights
          based on your recorded transactions.
        </p>
        <p className="mt-2 text-xs text-slate-400">
          Selected display currency: {currency}. No exchange-rate conversion is applied.
        </p>
      </div>

      {/* Quick Questions */}
      <div>
        <h2 className="mb-3 text-sm font-semibold text-slate-300">
          Suggested Questions
        </h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {suggestions.map((suggestion, index) => {
            const icons = [TrendingUp, PiggyBank, Wallet, Sparkles];
            const Icon = icons[index];

            return (
              <button
                key={suggestion}
                onClick={() => handleSend(suggestion)}
                disabled={loading}
                className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-left text-sm text-slate-300 transition hover:border-emerald-500/50 hover:bg-slate-800 disabled:opacity-40"
              >
                <Icon size={19} className="text-emerald-400" />
                {suggestion}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat Area */}
      <div className="flex h-[480px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70">
        <div className="flex items-center gap-3 border-b border-slate-800 p-4">
          <div className="rounded-full bg-emerald-500/10 p-2">
            <Bot size={20} className="text-emerald-400" />
          </div>

          <div>
            <p className="text-sm font-semibold text-white">
              FinWise Assistant
            </p>
            <p className="text-xs text-emerald-400">
              {loading ? "Thinking..." : "Groq AI connected"}
            </p>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-3 ${
                message.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              {message.role === "assistant" && (
                <div className="h-fit rounded-full bg-emerald-500/10 p-2">
                  <Bot size={17} className="text-emerald-400" />
                </div>
              )}

              <div
                className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-6 ${
                  message.role === "user"
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-800 text-slate-200"
                }`}
              >
                {message.content}
              </div>

              {message.role === "user" && (
                <div className="h-fit rounded-full bg-slate-700 p-2">
                  <User size={17} className="text-white" />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-emerald-500/10 p-2">
                <Bot size={17} className="text-emerald-400" />
              </div>

              <div className="flex items-center gap-2 rounded-2xl bg-slate-800 px-4 py-3 text-sm text-slate-300">
                <Loader2 size={16} className="animate-spin" />
                FinWise AI is thinking...
              </div>
            </div>
          )}
        </div>

        {/* Message Input */}
        <div className="border-t border-slate-800 p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask something about your finances..."
              disabled={loading}
              className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-emerald-500 disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="rounded-xl bg-emerald-500 px-4 text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? (
                <Loader2 size={19} className="animate-spin" />
              ) : (
                <Send size={19} />
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default AIAssistant;