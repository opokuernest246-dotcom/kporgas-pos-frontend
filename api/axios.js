import axios from "axios";

const rawApiUrl = (import.meta.env.VITE_API_URL || "").trim().replace(/\/+$/, "");

// Use VITE_API_URL when set (e.g. production); append /api if not already present.
// Falls back to "/api" for local Vite dev proxy setups.
const baseURL = rawApiUrl
  ? rawApiUrl.endsWith("/api")
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : "/api";

// All pages call the backend through this one object.
export const api = axios.create({
  baseURL,
  withCredentials: true, // sends the login cookie
  headers: {
    "X-Requested-With": "XMLHttpRequest", // required by the backend's CSRF check
  },
});

// Turns an error into a message people can read.
export function errorMessage(err) {
  if (err?.response?.data?.error?.message) return err.response.data.error.message;
  if (err?.response?.data?.message) return err.response.data.message;
  if (err?.code === "ERR_NETWORK") {
    return "Cannot reach the server. Check your connection and try again.";
  }
  return "Something went wrong. Please try again.";
}
