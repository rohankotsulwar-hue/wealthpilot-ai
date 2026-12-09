
const API_BASE_URL = "https://wealthpilot-ai-m71n.onrender.com/api";

export async function getFinanceData(token) {
  const response = await fetch(`${API_BASE_URL}/finance`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to load financial data.");
  }

  return result.data;
}

export async function saveFinanceData(token, data) {
  const response = await fetch(`${API_BASE_URL}/finance`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(data),
  });

  const result = await response.json();

  if (!response.ok) {
    throw new Error(result.message || "Failed to save financial data.");
  }

  return result.data;
}