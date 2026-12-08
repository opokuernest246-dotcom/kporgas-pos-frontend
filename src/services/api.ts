import axios, { AxiosError } from "axios";
import type { ApiErrorBody } from "../types";

export const api = axios.create({
  baseURL: "/api",
  withCredentials: true,
  headers: { "X-Requested-With": "XMLHttpRequest" }, // required by the backend CSRF guard
});

export function errorMessage(err: unknown): string {
  const e = err as AxiosError<ApiErrorBody>;
  if (e.response?.data?.error?.message) return e.response.data.error.message;
  if (e.code === "ERR_NETWORK") return "Cannot reach the server. Check your connection and try again.";
  return "Something went wrong. Please try again.";
}
