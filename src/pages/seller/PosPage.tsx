import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "../../components/Modal";
import { ReceiptModal } from "../../components/ReceiptModal";
import { useToast } from "../../components/Toast";
import { btnGhost, btnPrimary, inputCls } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { useDebounce } from "../../hooks/useDebounce";
import { api, errorMessage } from "../../services/api";
import type { DiscountRule, PaymentsConfig, Quote, Sale, StockItem } from "../../types";
import { formatGHS } from "../../utils/format";
import { toCents, uuid } from "../../utils/uuid";

type Method = "CASH" | "MOBILE_MONEY" | "CARD" | "OTHER";
interface CartLine { productId: number; name: string; quantity: number; available: number }
interface Pending { paymentId: number; method: Method; checkoutUrl: string | null; total: string; phone: string | null; startedAt: number }

const PHONE_RE = /^(?:\+233|233|0)\d{9}$/;
/** Only a suggestion: numbers can be ported between networks, so the Seller can change it. */
const suggestChannel = (p: string) => {
  const m = /^(?:\+233|233|0)(\d{2})\d{7}$/.exec(p.replace(/[\s-]/g, ""));
  const k = m?.[1];
  if (!k) return null;
  if (["24", "25", "53", "54", "55", "59"].includes(k)) return "mtn-gh";
  if (["20", "50"].includes(k)) return "vodafone-gh";
  if (["26", "27", "56", "57"].includes(k)) return "tigo-gh";
  return null;
};
const METHOD_NAME: Record<Method, string> = { CASH: "Cash", MOBILE_MONEY: "Mobile Money", CARD: "Card", OTHER: "Other" };

export function PosPage() {
  const toast = useToast();
  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const q = useDebounce(search, 200);
  const results = useApi<{ items: StockItem[] }>("/inventory", { search: q || undefined, pageSize: 12 });
  const rules = useApi<{ rules: DiscountRule[] }>("/discount-rules");
  const cfg = useApi<PaymentsConfig>("/payments/config");

  const [selected, setSelected] = useState<StockItem | null>(null);
  const [qty, setQty] = useState("1");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [discountRuleId, setDiscountRuleId] = useState("");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<Method>("CASH");
  const [tendered, setTendered] = useState("");
  const [momoPhone, setMomoPhone] = useState("");
  const [channel, setChannel] = useState("mtn-gh");
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [otherLabel, setOtherLabel] = useState("");
  const [otherRef, setOtherRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [receipt, setReceipt] = useState<number | null>(null);
  const requestId = useRef(uuid());

  const otherMethods = cfg.data?.otherMethods ?? [];
  const requireOtp = cfg.data?.requirePhoneOtp ?? true;

  // The server prices the cart. The browser never calculates what the customer owes.
  const cartKey = JSON.stringify([cart.map(l => [l.productId, l.quantity]), discountRuleId]);
  const debouncedKey = useDebounce(cartKey, 250);
  useEffect(() => { requestId.current = uuid(); }, [cartKey]); // a changed cart is a new checkout attempt
  useEffect(() => {
    if (cart.length === 0) { setQuote(null); return; }
    let alive = true;
    setQuoting(true);
    api.post<Quote>("/sales/preview", { items: cart.map(l => ({ productId: l.productId, quantity: l.quantity })), discountRuleId: discountRuleId ? Number(discountRuleId) : null })
      .then(r => { if (alive) setQuote(r.data); })
      .catch(e => { if (alive) { toast(errorMessage(e), "error"); setQuote(null); } })
      .finally(() => { if (alive) setQuoting(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedKey]);

  // A new Mobile Money number needs a new code.
  useEffect(() => {
    setOtpToken(null); setOtpSent(false); setOtpCode("");
    const c = suggestChannel(momoPhone);
    if (c) setChannel(c);
  }, [momoPhone]);

  const clearAfterSale = () => {
    setCart([]); setPhone(""); setTendered(""); setDiscountRuleId(""); setQuote(null); setMomoPhone(""); setOtherRef(""); setPending(null);
    requestId.current = uuid();
    results.reload();
  };

  // While waiting for the customer: poll our own server. The server decides success only after Hubtel confirms it.
  useEffect(() => {
    if (!pending) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await api.get<{ payment: { status: string; failureReason: string | null; saleId: number; saleStatus: string } }>(`/payments/${pending.paymentId}`);
        if (!alive) return;
        const p = r.data.payment;
        if (p.status === "SUCCESSFUL") {
          if (p.saleStatus === "COMPLETED") { clearAfterSale(); setReceipt(p.saleId); }
          else { setPending(null); toast("Payment was received but this sale had already been cancelled. Tell the Manager now.", "error"); }
        } else if (p.status === "FAILED" || p.status === "CANCELLED") {
          setPending(null); requestId.current = uuid(); results.reload();
          toast(p.failureReason ?? "The payment did not go through.", "error");
        }
      } catch { /* keep waiting; the next tick will retry */ }
    };
    const poll = setInterval(tick, 3000);
    const clock = setInterval(() => setElapsed(Math.floor((Date.now() - pending.startedAt) / 1000)), 1000);
    void tick();
    return () => { alive = false; clearInterval(poll); clearInterval(clock); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.paymentId]);

  const addToCart = () => {
    if (!selected) return;
    const n = Number(qty);
    if (!Number.isInteger(n) || n < 1) return toast("Enter a whole quantity of 1 or more.", "error");
    const existing = cart.find(l => l.productId === selected.productId)?.quantity ?? 0;
    if (existing + n > selected.available) return toast(`Only ${selected.available} available at your branch.`, "error");
    setCart(c => c.some(l => l.productId === selected.productId)
      ? c.map(l => l.productId === selected.productId ? { ...l, quantity: l.quantity + n, available: selected.available } : l)
      : [...c, { productId: selected.productId, name: selected.productName, quantity: n, available: selected.available }]);
    setSelected(null); setQty("1"); setSearch("");
    searchRef.current?.focus();
  };
  const setLineQty = (id: number, n: number) => setCart(c => c.map(l => l.productId === id ? { ...l, quantity: Math.max(1, Math.min(n, l.available)) } : l));
  const removeLine = (id: number) => setCart(c => c.filter(l => l.productId !== id));

  const sendOtp = async () => {
    setBusy(true);
    try {
      const r = await api.post<{ devCode?: string }>("/payments/phone-otp/send", { phone: momoPhone.trim() });
      setOtpSent(true);
      toast(r.data.devCode ? `Test mode code: ${r.data.devCode}` : "Code sent to the customer's phone.");
    } catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };
  const verifyOtp = async () => {
    setBusy(true);
    try { const r = await api.post<{ otpToken: string }>("/payments/phone-otp/verify", { phone: momoPhone.trim(), code: otpCode.trim() }); setOtpToken(r.data.otpToken); toast("Number confirmed"); }
    catch (e) { toast(errorMessage(e), "error"); }
    setBusy(false);
  };

  const totalCents = quote ? toCents(quote.total) : 0;
  const tenderedCents = toCents(tendered);
  const short = quote?.lines.some(l => l.insufficient) ?? false;
  const ready = !!quote && !quoting && !short && !busy;
  const momoOk = PHONE_RE.test(momoPhone.replace(/[\s-]/g, "")) && (!requireOtp || !!otpToken);
  const canComplete = ready && (
    method === "CASH" ? tenderedCents >= totalCents && /^\d+(\.\d{1,2})?$/.test(tendered.trim())
    : method === "MOBILE_MONEY" ? momoOk && totalCents > 0
    : method === "CARD" ? totalCents > 0
    : otherLabel !== "");

  const complete = async () => {
    if (!quote) return;
    const payment = method === "CASH" ? { method, amountTendered: tendered.trim() }
      : method === "MOBILE_MONEY" ? { method, phone: momoPhone.trim(), channel, otpToken: otpToken ?? undefined }
      : method === "CARD" ? { method }
      : { method, methodLabel: otherLabel, reference: otherRef.trim() || undefined };
    setBusy(true);
    try {
      const r = await api.post<{ sale: Sale }>("/sales", {
        clientRequestId: requestId.current, items: cart.map(l => ({ productId: l.productId, quantity: l.quantity })),
        discountRuleId: discountRuleId ? Number(discountRuleId) : null, customerPhone: phone.trim() || undefined, payment,
      });
      const sale = r.data.sale;
      if (sale.status === "COMPLETED") { clearAfterSale(); setReceipt(sale.id); }
      else {
        const p = sale.payments[0]!;
        setElapsed(0);
        setPending({ paymentId: p.id, method, checkoutUrl: p.checkoutUrl, total: sale.total, phone: method === "MOBILE_MONEY" ? momoPhone.trim() : null, startedAt: Date.now() });
      }
    } catch (e) {
      toast(errorMessage(e), "error");
      requestId.current = uuid(); // a refused attempt must not block the next one
      results.reload();
    }
    setBusy(false);
  };

  const cancelPending = async () => {
    if (!pending) return;
    try { await api.post(`/payments/${pending.paymentId}/cancel`); } catch (e) { toast(errorMessage(e), "error"); }
    setConfirmCancel(false); setPending(null); requestId.current = uuid(); results.reload();
  };

  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0"), ss = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      {/* ---- find products ---- */}
      <section className={`lg:col-span-3 ${pending ? "pointer-events-none opacity-50" : ""}`} aria-label="Products">
        <h1 className="text-xl font-semibold">Sell</h1>
        {cfg.data?.mode === "mock" && <p className="mt-1 rounded bg-marigold/20 px-3 py-1 text-xs">Test mode: Mobile Money and card payments are simulated. No real money moves.</p>}
        <input ref={searchRef} autoFocus aria-label="Search products by name" placeholder="Type a product name" className={inputCls}
          value={search} onChange={e => { setSearch(e.target.value); setSelected(null); }} />
        {results.error && <p role="alert" className="mt-2 text-danger">{results.error}</p>}
        <ul className="mt-3 max-h-[26rem] overflow-y-auto divide-y divide-rule border border-rule bg-white" aria-busy={results.loading}>
          {results.data?.items.map(i => {
            const out = i.available <= 0;
            return (
              <li key={i.id}>
                <button disabled={out} onClick={() => { setSelected(i); setQty("1"); }}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left ${selected?.id === i.id ? "bg-marigold/20" : "hover:bg-paper"} disabled:opacity-50`}>
                  <span><span className="block font-medium">{i.productName}</span><span className="text-sm text-ink-soft">{formatGHS(i.sellingPrice)}</span></span>
                  <span className={`text-sm ${out ? "text-danger" : i.state === "LOW" ? "font-medium" : "text-ink-soft"}`}>{out ? "Out of stock" : `${i.available} in stock`}</span>
                </button>
              </li>
            );
          })}
          {results.data && results.data.items.length === 0 && <li className="px-4 py-3 text-sm text-ink-soft">{q ? `No product named “${q}” at your branch.` : "Your branch has no stock yet. Ask the Manager to add stock."}</li>}
        </ul>
        {selected && (
          <div className="mt-3 flex flex-wrap items-end gap-3 border border-leaf bg-white p-3">
            <div className="min-w-0 flex-1"><div className="font-semibold">{selected.productName}</div>
              <div className="text-sm text-ink-soft">{formatGHS(selected.sellingPrice)} · {selected.available} available</div></div>
            <label className="text-sm">Quantity
              <input autoFocus inputMode="numeric" className={`${inputCls} w-24`} value={qty} onChange={e => setQty(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addToCart(); }} /></label>
            <button className={btnPrimary} onClick={addToCart}>Add to cart</button>
          </div>
        )}
      </section>

      {/* ---- cart and payment ---- */}
      <section className="lg:col-span-2 lg:sticky lg:top-4 self-start border border-rule bg-white p-4" aria-label="Cart">
        {pending ? (
          <div role="status" aria-live="polite">
            <h2 className="text-lg font-semibold">Waiting for payment</h2>
            <p className="mt-1 text-3xl font-bold">{formatGHS(pending.total)}</p>
            {pending.method === "MOBILE_MONEY" ? (
              <p className="mt-3 text-sm">A payment prompt was sent to <strong>{pending.phone}</strong>. Ask the customer to approve it on their phone and enter their PIN.</p>
            ) : (
              <>
                <p className="mt-3 text-sm">Ask the customer to scan this code with their phone, or open the link, and pay by card or Mobile Money.</p>
                {pending.checkoutUrl && (<>
                  <div className="mt-3 inline-block border border-rule bg-white p-3"><QRCodeSVG value={pending.checkoutUrl} size={176} /></div>
                  <p className="mt-2 break-all text-xs"><a className="underline" href={pending.checkoutUrl} target="_blank" rel="noreferrer">{pending.checkoutUrl}</a></p>
                </>)}
              </>
            )}
            <p className="mt-3 text-sm text-ink-soft">Waiting {mm}:{ss}. This screen updates by itself when Hubtel confirms the payment. Do not hand over goods until it does.</p>
            <button className={`${btnGhost} mt-4`} onClick={() => setConfirmCancel(true)}>Cancel payment</button>
          </div>
        ) : (<>
          <h2 className="text-lg font-semibold">Cart</h2>
          {cart.length === 0 ? <p className="mt-2 text-sm text-ink-soft">Search for a product and add it to start a sale.</p> : (
            <ul className="mt-2 divide-y divide-rule">
              {cart.map(l => {
                const line = quote?.lines.find(x => x.productId === l.productId);
                return (
                  <li key={l.productId} className="py-2">
                    <div className="flex justify-between gap-2"><span className="font-medium">{l.name}</span><span>{line ? formatGHS(line.lineTotal) : "…"}</span></div>
                    <div className="mt-1 flex items-center justify-between text-sm">
                      <span className="text-ink-soft">{line ? `${formatGHS(line.unitPrice)} each` : ""}</span>
                      <span className="flex items-center gap-1">
                        <button aria-label={`Decrease ${l.name}`} className={btnGhost} onClick={() => setLineQty(l.productId, l.quantity - 1)}>−</button>
                        <input aria-label={`Quantity of ${l.name}`} inputMode="numeric" className="w-14 rounded border border-rule px-2 py-1 text-center"
                          value={l.quantity} onChange={e => { const n = Number(e.target.value); if (Number.isInteger(n)) setLineQty(l.productId, n); }} />
                        <button aria-label={`Increase ${l.name}`} className={btnGhost} onClick={() => setLineQty(l.productId, l.quantity + 1)}>+</button>
                        <button aria-label={`Remove ${l.name}`} className="ml-2 text-danger underline" onClick={() => removeLine(l.productId)}>Remove</button>
                      </span>
                    </div>
                    {line?.insufficient && <p className="mt-1 text-sm text-danger">Only {line.available} left at your branch.</p>}
                  </li>
                );
              })}
            </ul>
          )}

          {(rules.data?.rules.length ?? 0) > 0 && cart.length > 0 && (
            <label className="mt-3 block text-sm font-medium">Discount
              <select className={inputCls} value={discountRuleId} onChange={e => setDiscountRuleId(e.target.value)}>
                <option value="">No discount</option>
                {rules.data?.rules.map(r => <option key={r.id} value={r.id}>{r.name} ({r.type === "PERCENT" ? `${Number(r.value)}%` : formatGHS(r.value)})</option>)}
              </select></label>
          )}

          {quote && (
            <dl className="mt-3 space-y-1 text-sm" aria-busy={quoting}>
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatGHS(quote.subtotal)}</dd></div>
              {Number(quote.discountAmount) > 0 && <div className="flex justify-between"><dt>Discount</dt><dd>-{formatGHS(quote.discountAmount)}</dd></div>}
              {quote.taxName && <div className="flex justify-between"><dt>{quote.taxName} {quote.taxRatePercent}%{quote.taxMode === "INCLUSIVE" ? " (included)" : ""}</dt><dd>{formatGHS(quote.taxAmount)}</dd></div>}
              <div className="flex justify-between border-t border-rule pt-2 text-xl font-bold"><dt>Total</dt><dd>{formatGHS(quote.total)}</dd></div>
            </dl>
          )}

          {cart.length > 0 && (
            <div className="mt-4 border-t border-rule pt-3">
              <div role="group" aria-label="Payment method" className="flex flex-wrap gap-2 text-sm">
                {(["CASH", "MOBILE_MONEY", "CARD", ...(otherMethods.length ? ["OTHER"] : [])] as Method[]).map(m => (
                  <button key={m} aria-pressed={method === m} onClick={() => setMethod(m)}
                    className={`rounded px-3 py-1.5 font-medium ${method === m ? "bg-ink text-white" : "border border-rule hover:bg-paper"}`}>{METHOD_NAME[m]}</button>
                ))}
              </div>

              {method === "CASH" && (<>
                <label className="mt-3 block text-sm font-medium">Amount received (GH₵)
                  <input inputMode="decimal" className={inputCls} value={tendered} onChange={e => setTendered(e.target.value)} /></label>
                {quote && <button className="mt-1 text-sm underline" onClick={() => setTendered((totalCents / 100).toFixed(2))}>Exact amount</button>}
                {quote && tendered && (tenderedCents >= totalCents
                  ? <p className="mt-1 text-sm">Change to give: <strong>{formatGHS(((tenderedCents - totalCents) / 100).toFixed(2))}</strong></p>
                  : <p className="mt-1 text-sm text-danger">Amount received is less than the total.</p>)}
              </>)}

              {method === "MOBILE_MONEY" && (<div className="mt-3">
                <label className="block text-sm font-medium">Customer's Mobile Money number
                  <input inputMode="tel" placeholder="024 123 4567" className={inputCls} value={momoPhone} onChange={e => setMomoPhone(e.target.value)} /></label>
                <label className="mt-2 block text-sm font-medium">Network
                  <select className={inputCls} value={channel} onChange={e => setChannel(e.target.value)}>
                    <option value="mtn-gh">MTN</option><option value="vodafone-gh">Telecel</option><option value="tigo-gh">AirtelTigo</option></select></label>
                {requireOtp && (otpToken ? <p className="mt-2 text-sm text-leaf-dark">✓ Number confirmed with a code.</p> : (
                  <div className="mt-2 border border-rule p-2">
                    <p className="text-xs text-ink-soft">Confirm the number first. We text a 6-digit code to the customer, who reads it to you.</p>
                    {!otpSent
                      ? <button className={`${btnGhost} mt-2`} disabled={busy || !PHONE_RE.test(momoPhone.replace(/[\s-]/g, ""))} onClick={sendOtp}>Send code</button>
                      : (<div className="mt-2 flex gap-2">
                          <input aria-label="6-digit code" inputMode="numeric" maxLength={6} placeholder="Code" className="w-28 rounded border border-rule px-2 py-1" value={otpCode} onChange={e => setOtpCode(e.target.value)} />
                          <button className={btnGhost} disabled={busy || otpCode.length !== 6} onClick={verifyOtp}>Confirm</button>
                          <button className="text-sm underline" disabled={busy} onClick={sendOtp}>Resend</button></div>)}
                  </div>))}
              </div>)}

              {method === "CARD" && <p className="mt-3 text-sm text-ink-soft">Next you will get a code the customer scans to pay by card (or Mobile Money) on their own phone.</p>}

              {method === "OTHER" && (<div className="mt-3">
                <label className="block text-sm font-medium">Method
                  <select className={inputCls} value={otherLabel} onChange={e => setOtherLabel(e.target.value)}><option value="">Choose…</option>
                    {otherMethods.map(m => <option key={m} value={m}>{m}</option>)}</select></label>
                <label className="mt-2 block text-sm font-medium">Reference (optional)
                  <input className={inputCls} value={otherRef} onChange={e => setOtherRef(e.target.value)} /></label>
                <p className="mt-1 text-xs text-ink-soft">You confirm this payment yourself. Make sure the money has arrived.</p>
              </div>)}

              <label className="mt-3 block text-sm font-medium">Customer phone for SMS receipt (optional)
                <input inputMode="tel" placeholder="024 123 4567" className={inputCls} value={phone} onChange={e => setPhone(e.target.value)} /></label>
              <button className={`${btnPrimary} mt-4 w-full py-3 text-base`} disabled={!canComplete} onClick={complete}>
                {busy ? "Working…" : method === "CASH" || method === "OTHER" ? "Complete sale" : "Request payment"}</button>
              <button className="mt-2 w-full text-sm underline" onClick={() => { setCart([]); setQuote(null); setTendered(""); }}>Clear cart</button>
            </div>
          )}
        </>)}
      </section>

      {confirmCancel && <ConfirmDialog title="Cancel this payment?" danger confirmLabel="Cancel payment"
        message="Only cancel if the customer has NOT approved the payment. If they approve after you cancel, tell the Manager so it can be matched or refunded."
        onConfirm={cancelPending} onCancel={() => setConfirmCancel(false)} />}
      {receipt !== null && <ReceiptModal saleId={receipt} justSold onClose={() => { setReceipt(null); searchRef.current?.focus(); }} />}
    </div>
  );
}
