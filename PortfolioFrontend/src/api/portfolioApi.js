const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080/api";

export async function getPortfolio() {
  const response = await fetch(`${API_BASE_URL}/portfolio`);

  if (!response.ok) {
    throw new Error("Unable to load portfolio data");
  }

  return response.json();
}

export async function sendContactMessage(payload) {
  const response = await fetch(`${API_BASE_URL}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (response.ok) {
    return { ok: true };
  }

  // The backend answers with RFC 7807 problem details: { title, detail, errors? }
  const problem = await response.json().catch(() => ({}));
  return {
    ok: false,
    status: response.status,
    message: problem.detail || "Could not send the message. Please try again.",
    fieldErrors: problem.errors || {},
  };
}
