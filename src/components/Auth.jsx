
import { useState } from "react";
import { Wallet, Eye, EyeOff, Loader2 } from "lucide-react";

const API_URL = "https://wealthpilot-ai-m71n.onrender.com/api/auth";

export default function Auth({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = isLogin ? "login" : "register";

      const response = await fetch(`${API_URL}/${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          isLogin
            ? { email, password }
            : { name, email, password }
        ),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Something went wrong.");
      }

      onAuthSuccess(data);
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot connect to server. Make sure your backend is running."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080d18] flex items-center justify-center px-4 py-8 text-white">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-400 mb-4">
            <Wallet size={32} />
          </div>

          <h1 className="text-3xl font-bold">
            FinWise <span className="text-emerald-400">AI</span>
          </h1>

          <p className="text-gray-400 mt-2">
            Your personal AI finance assistant
          </p>
        </div>

        <div className="bg-[#111827] border border-gray-800 rounded-2xl p-7 shadow-xl">
          <h2 className="text-2xl font-semibold mb-2">
            {isLogin ? "Welcome Back!" : "Create Account"}
          </h2>

          <p className="text-gray-400 text-sm mb-6">
            {isLogin
              ? "Sign in to continue to your dashboard."
              : "Create your account to get started."}
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            {!isLogin && (
              <div>
                <label className="block text-sm text-gray-300 mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your name"
                  required
                  className="w-full bg-[#080d18] border border-gray-700 rounded-xl px-4 py-3 outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                required
                className="w-full bg-[#080d18] border border-gray-700 rounded-xl px-4 py-3 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-300 mb-2">
                Password
              </label>

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  minLength={8}
                  required
                  className="w-full bg-[#080d18] border border-gray-700 rounded-xl px-4 py-3 pr-12 outline-none focus:border-emerald-500"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-400 rounded-lg p-3 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-black font-semibold rounded-xl py-3 flex items-center justify-center gap-2 transition"
            >
              {loading ? (
                <>
                  <Loader2 size={19} className="animate-spin" />
                  Please wait...
                </>
              ) : (
                isLogin ? "Sign In" : "Create Account"
              )}
            </button>
          </form>

          <div className="text-center text-sm text-gray-400 mt-6">
            {isLogin
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setIsLogin(!isLogin);
                setError("");
              }}
              className="text-emerald-400 hover:text-emerald-300 font-semibold ml-2"
            >
              {isLogin ? "Register" : "Login"}
            </button>
          </div>
        </div>

        <p className="text-center text-gray-600 text-xs mt-6">
          Securely manage your finances with FinWise AI.
        </p>
      </div>
    </div>
  );
}