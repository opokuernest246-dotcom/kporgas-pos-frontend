import axios from "axios";

const configuredApiUrl = (import.meta.env.VITE_API_URL ?? "").trim();
const normalizedApiUrl = configuredApiUrl
  .replace(/\/+$/, "")
  .replace(/\/api$/i, "");

export const api = axios.create({
  baseURL: normalizedApiUrl ? `${normalizedApiUrl}/api` : "/api",
  withCredentials: true,
  headers: {
    "X-Requested-With": "XMLHttpRequest",
  },
});

export function errorMessage(error) {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data;
    const apiMessage =
      typeof data?.error?.message === "string"
        ? data.error.message
        : typeof data?.message === "string"
          ? data.message
          : null;

    if (apiMessage) return apiMessage;
    if (error.code === "ERR_NETWORK") {
      return "Cannot reach the server. Check your connection and try again.";
    }
    if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
      return "The request timed out. Please try again.";
    }
  }

  return "Something went wrong. Please try again.";
}

export default api;
