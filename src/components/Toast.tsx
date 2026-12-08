import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

interface T { id: number; text: string; kind: "ok" | "error" }
const Ctx = createContext<(text: string, kind?: T["kind"]) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([]);
  const push = useCallback((text: string, kind: T["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setItems(s => [...s, { id, text, kind }]);
    setTimeout(() => setItems(s => s.filter(i => i.id !== id)), 4000);
  }, []);
  return (
    <Ctx.Provider value={push}>
      {children}
      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
        {items.map(i => (
          <div key={i.id} className={`rounded px-4 py-2 text-sm shadow-lg text-white ${i.kind === "ok" ? "bg-leaf-dark" : "bg-danger"}`}>{i.text}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
