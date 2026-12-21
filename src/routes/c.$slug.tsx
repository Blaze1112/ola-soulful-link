// @ts-nocheck
import { useMetaConsent } from "@/hooks/use-meta-consent";
import { CheckoutMetaConsent } from "@/components/checkout-meta-consent";
import { metaPurchaseId } from "@/lib/meta-conversions";
import { createFileRoute, useParams, redirect } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery } from "@tanstack/react-query";
import { getProductBySlug, trackProductClick } from "@/lib/products.functions";
import { createCheckout, checkTransactionStatus } from "@/lib/transactions.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Lock, ShieldCheck, AlertTriangle, Smartphone } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { validNationalEmail } from "@/lib/national-email";
import { useCheckoutOperation } from "@/hooks/use-checkout-operation";
import { useCheckoutLanguage } from "@/hooks/use-checkout-language";
import { InternationalCheckout } from "@/components/international-checkout";
import { BuyTogether } from "@/components/buy-together";
import { OfferCheckout } from "@/components/offer-checkout";
import { resolveCheckoutStyle } from "@/lib/checkout-style";

// Slugs com checkout personalizado próprio
const CUSTOM_CHECKOUTS: Record<string, string> = {
  "txuna-mpesa": "/txuna-mpesa",
  "txuna-mpesa-erique": "/txuna-mpesa",
  "txuna-emola": "/txuna-emola",
};

export const Route = createFileRoute("/c/$slug")({
  head: () => ({ meta: [
    { title: "Checkout seguro | Redox Pay" }, { name: "description", content: "Pague o seu produto com segurança na Redox Pay." },
    { property: "og:title", content: "Checkout seguro | Redox Pay" }, { property: "og:description", content: "Pagamento seguro de produtos via Redox Pay." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  beforeLoad: ({ params, location }) => {
    const target = CUSTOM_CHECKOUTS[params.slug];
    if (target) throw redirect({ to: target, search: { ...location.search, p: params.slug } });
  },
  component: CheckoutPage,
});



const fmt = (n: number) => new Intl.NumberFormat("pt-MZ", { style: "currency", currency: "MZN" }).format(n);

function Countdown() {
  const [timeLeft, setTimeLeft] = useState(20 * 60);
  useEffect(() => {
    if (timeLeft <= 0) return;
    const t = setInterval(() => setTimeLeft((p) => p - 1), 1000);
    return () => clearInterval(t);
  }, [timeLeft]);
  const m = Math.floor(timeLeft / 60);
  const s = timeLeft % 60;
  return (
    <span className="tabular-nums">{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}</span>
  );
}

function PurchaseCounter() {
  const [count, setCount] = useState(() => Math.floor(Math.random() * 30) + 15);
  useEffect(() => {
    const t = setInterval(() => setCount((p) => p + Math.floor(Math.random() * 3)), 8000);
    return () => clearInterval(t);
  }, []);
  return <span>{count}</span>;
}

function CheckoutPage() {
  const { slug } = useParams({ from: "/c/$slug" });
  const fetchProduct = useServerFn(getProductBySlug);
  const trackClick = useServerFn(trackProductClick);
  const checkout = useServerFn(createCheckout);
  const cardRef = useRef<HTMLDivElement>(null);

  const { data: product, isLoading, error } = useQuery({
    queryKey: ["product", slug],
    queryFn: () => fetchProduct({ data: { slug } }),
    retry: false,
  });

  const { language, copy: t } = useCheckoutLanguage(product?.config?.checkout, product?.visitor_country);
  const clickedRef = useRef(false);
  useEffect(() => {
    if (!product?.id || clickedRef.current) return;
    clickedRef.current = true;
    trackClick({ data: {
      product_id: product.id,
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 500) : "",
      referrer: typeof document !== "undefined" ? document.referrer.slice(0, 500) : "",
    } }).catch(() => {});
  }, [product?.id]);


  const [form, setForm] = useState({ customer_name: "", customer_email: "", customer_phone: "" });
  const operation = useCheckoutOperation("product", slug, !!product?.id, form.customer_name, form.customer_phone);
  const [method, setMethod] = useState<"mpesa" | "emola">("mpesa");
  const [selectedBumps, setSelectedBumps] = useState<Record<string, boolean>>({});
  const [modal, setModal] = useState<{ status: "processing" | "paid" | "failed" | "pending"; id?: string; delivery_url?: string | null } | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollCountRef = useRef(0);
  const checkingRef = useRef(false);
  const trackingRef = useRef<Record<string, string>>({});
  const meta = useMetaConsent(product?.id, product?.checkout_provider === "national" ? product?.meta_pixel_id : null);
  const pixelFiredRef = useRef<{ pageview: boolean; init: boolean; purchase: boolean }>({ pageview: false, init: false, purchase: false });

  useEffect(() => {
    if (cardRef.current) {
      cardRef.current.style.opacity = "0";
      cardRef.current.style.transform = "translateY(12px)";
      requestAnimationFrame(() => {
        cardRef.current!.style.transition = "opacity 0.4s ease, transform 0.4s ease";
        cardRef.current!.style.opacity = "1";
        cardRef.current!.style.transform = "translateY(0)";
      });
    }
  }, [product]);

  // Capture tracking params (UTM, src/sck, fbp/fbc) from URL + cookies
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const t: Record<string, string> = {};
      ["utm_source","utm_campaign","utm_medium","utm_content","utm_term","src","sck"].forEach((k) => {
        const v = sp.get(k); if (v) t[k] = v;
      });
      trackingRef.current = t;
    } catch {}
  }, []);

  const m = useMutation({
    mutationFn: async () => {
      const operationTracking = await operation.attempt();
      const metaFields = await meta.forPayment();
      meta.track('InitiateCheckout', { value: Number(product.price_mzn), currency: 'MZN' });
      const bumps = (product as any)?.order_bumps ?? [];
      const bumpTotal = bumps.reduce((s: number, b: any) => selectedBumps[b.id] ? s + Number(b.price_mzn) : s, 0);
      const bumpIds = bumps.filter((b: any) => selectedBumps[b.id]).map((b: any) => b.id);
      const total = Number(product!.price_mzn) + bumpTotal;
      return checkout({
        data: {
          product_id: product?.id, method, ...form, ...metaFields,
          amount_mzn: total,
          tracking: { ...trackingRef.current, ...operationTracking, ...(bumpIds.length ? { order_bumps: bumpIds.join(",") } : {}) },
        },
      });
    },
    onMutate: () => {
      setModal({ status: "processing", id: undefined });
    },
    onSuccess: (r) => {
      if (r.test_mode && r.gateway_status !== "pending") { setModal(null); toast.info(r.gateway_status === "paid" ? "Teste concluído com sucesso — sem cobrança real ou crédito de saldo." : "Teste de falha concluído — sem cobrança real."); return; }
      if ((r as any).checkout_url && r.status !== "paid") { window.location.href = (r as any).checkout_url; return; }
      if (r.status === "paid") {
        setModal({ status: "paid", id: r.id, delivery_url: r.delivery_url ?? null });
        toast.success(t.confirmed);
        return;
      }
      if (r.status === "failed") {
        setModal({ status: "failed", id: r.id });
        toast.error(r.message ?? t.rejected);
        return;
      }
      setModal({ status: "pending", id: r.id, delivery_url: undefined });
      toast(r.message || t.sent);
    },
    onError: (e) => {
      operation.error();
      setModal({ status: "failed", id: undefined });
      toast.error(e instanceof Error ? e.message : "Erro");
    },
  });

  useEffect(() => {
    if (modal?.status !== "pending" || !modal.id) return;
    pollCountRef.current = 0;
    let timer: ReturnType<typeof setInterval>;
    let stopped = false;

    async function check() {
      if (checkingRef.current || stopped) return;
      checkingRef.current = true;
      try {
        const result = await checkTransactionStatus({ data: { transaction_id: modal.id! } });
        if (stopped) return;
        if (result.test_mode && result.gateway_status !== "pending") { cleanup(); setModal(null); toast.info(result.gateway_status === "paid" ? "Teste concluído com sucesso — sem crédito de saldo." : "Teste de falha concluído."); }
        else if (result.status === "paid") {
          cleanup();
          toast.success(t.confirmed);
          setModal({ status: "paid", id: modal.id, delivery_url: result.delivery_url ?? null });
        } else if (result.status === "failed") {
          cleanup();
          setModal({ status: "failed", id: modal.id });
          toast.error(t.failed);
        }
      } catch { /* retry */ }
      checkingRef.current = false;
    }

    function onVisible() {
      if (document.visibilityState === "visible") check();
    }

    function cleanup() {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    }

    timer = setInterval(() => {
      pollCountRef.current++;
      if (pollCountRef.current > 60) {
        cleanup();
        toast.info("O pagamento ainda está a ser processado. Receberá uma notificação quando for confirmado.");
        return;
      }
      check();
    }, 12000);

    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);

    return cleanup;
  }, [modal?.status, modal?.id, slug]);

  // Redirect automático para a página de obrigado (ou link digital) ao confirmar pagamento
  useEffect(() => {
    if (modal?.status !== "paid" || !modal.id) return;
    if (!pixelFiredRef.current.purchase) {
      const bumpsTotal = ((product as any)?.order_bumps ?? []).reduce((sum: number, bump: any) => sum + (selectedBumps[bump.id] ? Number(bump.price_mzn) : 0), 0);
      meta.track('Purchase', { value: Number(product.price_mzn) + bumpsTotal, currency: 'MZN' }, metaPurchaseId('national', modal.id));
      pixelFiredRef.current.purchase = true;
    }
    const target = modal.delivery_url
      ? modal.delivery_url
      : `/obrigado?tx_id=${modal.id}&slug=${slug}`;
    const t = setTimeout(() => {
      window.location.href = target;
    }, 1500);
    return () => clearTimeout(t);
  }, [modal?.status, modal?.id, modal?.delivery_url, slug, product?.pixel_id, product?.id, product?.name, product?.price_mzn]);

  if (isLoading) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6" style={{ background: "linear-gradient(135deg, #f9fafc 0%, #f1f5f9 100%)" }}>
      <div className="flex gap-3">
        {[0, 0.16, 0.32].map((d, i) => (
          <div key={i} className="w-3 h-3 rounded-full"
            style={{
              background: "linear-gradient(135deg, #3b82f6, #2563eb)",
              animation: `bounce 1.4s ease-in-out ${d}s infinite both`,
            }}
          />
        ))}
      </div>
      <Loader2 role="status" aria-label="Loading" className="size-5 animate-spin text-muted-foreground" />
      <style>{`@keyframes bounce{0%,80%,100%{transform:scale(0)}40%{transform:scale(1)}}`}</style>
    </div>
  );

  if (error || !product) return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4" style={{ background: "linear-gradient(135deg, #f9fafc 0%, #f1f5f9 100%)" }}>
      <AlertTriangle className="h-12 w-12 text-gray-300" />
      <h1 className="text-xl font-bold text-gray-900">{t.missing}</h1>
      <p className="text-sm text-gray-400">{t.missingHint}</p>
    </div>
  );

  if (product.checkout_provider === "paystack" || product.checkout_provider === "stripe") return <InternationalCheckout product={product} />;

  const price = Number(product.price_mzn);
  const bumps: Array<{ id: string; name: string; description?: string | null; price_mzn: number; cover_url: string | null }> = (product as any).order_bumps ?? [];
  const bumpsTotal = bumps.reduce((s, b) => selectedBumps[b.id] ? s + Number(b.price_mzn) : s, 0);
  const total = price + bumpsTotal;
  if (resolveCheckoutStyle(product.config?.checkout) !== "normal") return <OfferCheckout variant={resolveCheckoutStyle(product.config?.checkout) === "escale" ? "escale" : "offer"} product={product} price={fmt(total)} language={language} t={t}>
    <form className="space-y-5" onSubmit={event => { event.preventDefault(); m.mutate(); }}>
      <div className="space-y-2"><Label htmlFor="offer-name">{t.name}</Label><Input id="offer-name" autoComplete="name" required minLength={2} maxLength={120} value={form.customer_name} onChange={event => setForm({ ...form, customer_name: event.target.value })} /></div>

      <div className="space-y-2"><Label htmlFor="offer-email">{t.email} *</Label><Input id="offer-email" type="email" autoComplete="email" required maxLength={160} value={form.customer_email} onChange={event => setForm({ ...form, customer_email: event.target.value })} /></div>
      <BuyTogether bumps={bumps.map(b => ({ ...b, price: Number(b.price_mzn) }))} selected={selectedBumps} onToggle={(id, value) => setSelectedBumps({ ...selectedBumps, [id]: value })} format={fmt} language={language} />
      <fieldset className="space-y-2"><legend className="text-sm font-medium mb-2">{t.payWith}</legend><div className="grid grid-cols-2 gap-2">{(["mpesa", "emola"] as const).map(value => <Button key={value} type="button" variant={method === value ? "default" : "outline"} aria-pressed={method === value} onClick={() => setMethod(value)} className="h-12"><img src={`/brands/${value}.png`} alt="" className="size-7 object-contain" />{value === "mpesa" ? "M-Pesa" : "e-Mola"}</Button>)}</div></fieldset>
      <div className="space-y-2"><Label htmlFor="offer-phone">{t.number} {method === "mpesa" ? "M-Pesa" : "e-Mola"}</Label><Input id="offer-phone" type="tel" autoComplete="tel" placeholder="+258" required maxLength={15} value={form.customer_phone} onChange={event => setForm({ ...form, customer_phone: event.target.value })} /></div>
      {modal && <div role="status" className="border border-border rounded-md p-4 text-sm">{modal.status === "processing" ? t.processing : modal.status === "pending" ? `${t.pin} ${method === "mpesa" ? "M-Pesa" : "e-Mola"}.` : modal.status === "paid" ? t.confirmed : t.retryHint}</div>}
      <CheckoutMetaConsent meta={meta} language={language} />
      <Button type="submit" disabled={m.isPending || modal?.status === "pending" || modal?.status === "paid"} className="offer-submit pay-pulse w-full whitespace-normal h-auto py-4 font-bold">{m.isPending ? <Loader2 className="size-5 animate-spin" /> : <Lock className="size-5" />}{t.pay} · {fmt(total)}</Button>
    </form>
  </OfferCheckout>;
  const methodColor = method === "emola" ? "#0284c7" : "#ef4444";
  const methodGradient = method === "emola" ? "linear-gradient(135deg, #0ea5e9, #0284c7)" : "linear-gradient(135deg, #ef4444, #dc2626)";

  return (
    <div lang={language} className="min-h-screen app-light" style={{ background: "linear-gradient(135deg, #f9fafc 0%, #f1f5f9 100%)" }}>
      <style>{`
        @keyframes fadeSlideUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes urgencySpin{0%,100%{transform:rotate(0deg)}25%{transform:rotate(12deg)}75%{transform:rotate(-12deg)}}
        @keyframes slideUp{from{opacity:0;transform:translateY(20px) scale(0.97)}to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes fadeIn{from{opacity:0}to{opacity:1}}
        @keyframes spin{to{transform:rotate(360deg)}}
        .checkout-card{animation:fadeSlideUp 0.4s ease forwards}
        .urgency-banner{animation:urgencySpin 1.5s ease-in-out infinite}
        .spinner-red{width:40px;height:40px;border:3px solid rgba(255,51,51,0.2);border-top-color:#ff3333;border-radius:50%;animation:spin 0.8s linear infinite;margin:0 auto}
      `}</style>

      {modal && (modal.status === "processing" || modal.status === "failed") && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(15,23,42,0.6)", backdropFilter: "blur(8px)", animation: "fadeIn 0.2s ease" }}
          onClick={() => modal.status !== "processing" && setModal(null)}>
          <div className="bg-white rounded-3xl p-10 max-w-sm w-full text-center relative overflow-hidden shadow-[0_25px_60px_rgba(0,0,0,0.15)]"
            style={{ animation: "slideUp 0.3s cubic-bezier(0.25,0.46,0.45,0.94)" }}>
            <div className="absolute inset-0 pointer-events-none"
              style={{ background: "radial-gradient(circle, rgba(59,130,246,0.06), transparent 70%)" }} />
            {modal.status === "processing" ? (
              <div className="relative space-y-4">
                <div className="mx-auto w-[56px] h-[56px] rounded-full flex items-center justify-center"
                  style={{ background: "rgba(255,51,51,0.12)" }}>
                  <Loader2 className="h-7 w-7" style={{ color: "#ff3333", animation: "spin 0.7s linear infinite" }} />
                </div>
                <h2 className="text-xl font-bold text-gray-900">{t.processing}</h2>
                <p className="text-sm text-gray-400">{t.confirmation}</p>
              </div>
            ) : (
              <div className="relative space-y-4">
                <AlertTriangle className="h-14 w-14 text-red-400 mx-auto" />
                <h2 className="text-xl font-bold text-gray-900">{t.failed}</h2>
                <p className="text-sm text-gray-400">{t.retryHint}</p>
                <Button className="w-full mt-4 rounded-xl" onClick={() => setModal(null)}>{t.retry}</Button>
              </div>
            )}
          </div>
        </div>
      )}


      <div className="sticky top-0 z-40 w-full py-2.5 px-4 flex items-center justify-center gap-2.5 text-sm font-medium"
        style={{ background: "linear-gradient(135deg, #8b0000, #a00000)", color: "#fff", boxShadow: "0 2px 16px rgba(139,0,0,0.3)" }}>
        <span className="urgency-banner" style={{ display: "inline-block" }}>⚡</span>
        <span>{t.limited} <Countdown /></span>
      </div>

      <div className="max-w-md mx-auto px-4 py-4" ref={cardRef} style={{ minHeight: "calc(100vh - 48px)" }}>
        <div className="bg-white rounded-2xl overflow-hidden border" style={{ borderColor: "rgba(148,163,184,0.15)", boxShadow: "0 2px 20px rgba(0,0,0,0.04)" }}>
          <div className="p-4 space-y-3">
            {product.cover_url && (
              <div className="flex items-center gap-3 pb-2">
                <img src={product.cover_url} alt={product.name} className="h-20 w-20 rounded-xl object-cover border border-gray-100" />
                <div className="min-w-0 flex-1">
                  <h1 className="text-lg font-extrabold tracking-tight leading-tight text-gray-900">{product.name}</h1>
                  {product.description && <p className="text-xs text-gray-400 truncate">{product.description}</p>}
                </div>
              </div>
            )}
            {!product.cover_url && (
              <div>
                <h1 className="text-lg font-extrabold tracking-tight text-gray-900">{product.name}</h1>
                {product.description && <p className="text-xs text-gray-400 mt-0.5">{product.description}</p>}
              </div>
            )}

            {bumps.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1">🎁 {t.offers}</p>
                {bumps.map((b) => {
                  const on = !!selectedBumps[b.id];
                  return (
                    <label key={b.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl border-[1.5px] cursor-pointer transition-all"
                      style={on
                        ? { borderColor: "#f59e0b", background: "linear-gradient(135deg, #fffbeb, #fef3c7)", boxShadow: "0 0 0 3px rgba(245,158,11,0.12)" }
                        : { borderColor: "rgba(245,158,11,0.35)", background: "#fffdf5", borderStyle: "dashed" }}>
                      <input type="checkbox" checked={on}
                        onChange={(e) => setSelectedBumps({ ...selectedBumps, [b.id]: e.target.checked })}
                        className="h-5 w-5 accent-amber-500 shrink-0" />
                      {b.cover_url
                        ? <img src={b.cover_url} alt="" className="h-11 w-11 rounded-lg object-cover shrink-0" />
                        : <div className="h-11 w-11 rounded-lg bg-amber-100 shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-gray-900 truncate">{b.name}</p>
                        <p className="text-[11px] text-amber-700 font-semibold">✓ {t.add}</p>
                      </div>
                      <span className="text-sm font-black text-gray-900 shrink-0">+ {fmt(Number(b.price_mzn))}</span>
                    </label>
                  );
                })}
              </div>
            )}

            <div className="rounded-lg px-3.5 py-2.5 flex items-center justify-between" style={{ background: "linear-gradient(135deg, rgba(34,197,94,0.04), rgba(34,197,94,0.08))" }}>
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">{t.total}</span>
              <span className="text-xl font-black tracking-tight text-gray-900">{fmt(total)}</span>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t.name} *</Label>
              <Input value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                maxLength={120} placeholder={t.yourName}
                className="border-[1.5px] border-gray-200 rounded-xl py-2.5 px-3 text-sm font-medium placeholder:text-gray-300 focus:border-blue-500 focus:ring-[3px] focus:ring-blue-500/10 transition-all" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="buyer-email">{t.email} *</Label>
              <Input id="buyer-email" type="email" autoComplete="email" required maxLength={160} placeholder="nome@exemplo.com" value={form.customer_email} onChange={e => setForm({ ...form, customer_email: e.target.value })} />
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t.payWith}</p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  { id: "mpesa" as const, label: "M-Pesa", logo: "/brands/mpesa.png", color: "#ef4444", bg: "#fef2f2", text: "#dc2626" },
                  { id: "emola" as const, label: "e-Mola", logo: "/brands/emola.png", color: "#0ea5e9", bg: "#f0f9ff", text: "#0284c7" },
                ]).map((opt) => {
                  const sel = method === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMethod(opt.id)}
                      className="relative py-4 px-3 rounded-xl border-[1.5px] font-semibold text-base flex items-center justify-center gap-2 transition-all"
                      style={sel
                        ? { borderColor: opt.color, background: opt.bg, color: opt.text, boxShadow: `0 0 0 3px ${opt.color}14` }
                        : { borderColor: "#e5e7eb", background: "#fff", color: "#6b7280" }}>
                      {sel && (
                        <span className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center" style={{ background: opt.color }}>
                          <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                        </span>
                      )}
                      <img src={opt.logo} alt={opt.label} className="w-8 h-8 shrink-0" />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">{t.number} {method === "emola" ? "e-Mola" : "M-Pesa"} *</Label>
              <div className="flex rounded-xl overflow-hidden border-[1.5px] border-gray-200 focus-within:border-blue-500 focus-within:ring-[3px] focus-within:ring-blue-500/10 transition-all">
                <div className="flex items-center px-3 text-sm font-medium text-gray-500 bg-gray-50 border-r border-gray-200">+258</div>
                <input value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                  placeholder="84 000 0000" maxLength={15}
                  className="flex-1 px-3 py-2.5 text-sm font-medium outline-none placeholder:text-gray-300 bg-white" />
              </div>
            </div>

            {modal?.status === "pending" && (
              <div className="rounded-xl border-[1.5px] p-4 flex items-start gap-3"
                style={{ borderColor: `${methodColor}33`, background: `${methodColor}0d`, animation: "fadeIn 0.3s ease" }}>
                <div className="shrink-0 mt-0.5">
                  <div className="w-6 h-6 rounded-full border-2" style={{ borderColor: `${methodColor}40`, borderTopColor: methodColor, animation: "spin 0.8s linear infinite" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-900">{t.waiting}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{t.pin} {method === "emola" ? "e-Mola" : "M-Pesa"} ({form.customer_phone}).</p>
                  {modal.id && <p className="text-[10px] text-gray-300 mt-1">Ref: {modal.id}</p>}
                </div>
              </div>
            )}

            <CheckoutMetaConsent meta={meta} language={language} />
            {modal?.status === "paid" ? (
              <div className="space-y-3" style={{ animation: "slideUp 0.4s cubic-bezier(0.25,0.46,0.45,0.94)" }}>
                <div className="rounded-xl border-[1.5px] p-4 flex items-start gap-3"
                  style={{ borderColor: "rgba(34,197,94,0.35)", background: "linear-gradient(135deg, rgba(34,197,94,0.08), rgba(34,197,94,0.14))" }}>
                  <div className="shrink-0 mt-0.5 w-7 h-7 rounded-full flex items-center justify-center" style={{ background: "#22c55e" }}>
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-green-700">{t.confirmed}</p>
                    <p className="text-xs text-gray-600 mt-0.5">{t.thanks}</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (modal.delivery_url) window.open(modal.delivery_url, "_blank", "noopener,noreferrer");
                    else window.location.href = `/obrigado?tx_id=${modal.id}&slug=${slug}`;
                  }}
                  className="w-full py-5 rounded-xl text-base font-bold text-white transition-all"
                  style={{ background: "linear-gradient(135deg, #16a34a, #15803d)", boxShadow: "0 8px 24px rgba(34,197,94,0.35)" }}
                  onMouseEnter={(e) => (e.currentTarget.style.transform = "translateY(-2px)")}
                  onMouseLeave={(e) => (e.currentTarget.style.transform = "translateY(0)")}>
                  {t.access}
                </button>
              </div>
            ) : (
              <button onClick={() => m.mutate()} disabled={m.isPending || modal?.status === "pending" || !form.customer_name || !form.customer_phone || !validNationalEmail(form.customer_email)}
                className="w-full py-5 rounded-xl text-base font-bold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  background: methodGradient,
                  boxShadow: m.isPending ? "none" : `0 8px 24px ${methodColor}33`,
                }}
                onMouseEnter={(e) => !m.isPending && form.customer_name && form.customer_phone && (e.currentTarget.style.transform = "translateY(-2px)")}
                onMouseLeave={(e) => e.currentTarget.style.transform = "translateY(0)"}>
                {m.isPending || modal?.status === "pending" ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-[18px] h-[18px] rounded-full border-2 border-white/25 border-t-white" style={{ animation: "spin 0.8s linear infinite" }} />
                    {modal?.status === "pending" ? t.waiting : t.processing}
                  </div>
                ) : (
                  `${t.pay} ${fmt(total)}`
                )}
              </button>
            )}

            <div className="flex items-center justify-center gap-2 text-[11px] font-medium text-green-600">
              <ShieldCheck className="h-3.5 w-3.5" />
              Garantia incondicional 7 dias
            </div>

            <div className="flex items-center justify-center gap-4 text-[10px] font-medium text-gray-400">
              <span className="flex items-center gap-1"><Lock className="h-2.5 w-2.5" /> {t.secure}</span>
              <span className="flex items-center gap-1"><ShieldCheck className="h-2.5 w-2.5" /> {t.protected}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}