import { api } from "../services/api";

/** Downloads a protected file (Excel/PDF) using the signed-in session. */
export async function downloadFile(path: string, params: Record<string, unknown>, filename: string) {
  const res = await api.get(path, { params, responseType: "blob" });
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
