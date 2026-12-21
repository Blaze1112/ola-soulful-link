// @ts-nocheck
import { metaConsentFields } from "./meta-conversions";
import { nationalEmailSchema } from "./national-email";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireNationalProduct } from "./checkout-currency";

export const checkApiStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { netshopStatus } = await import("@/lib/netshop.server");
  return netshopStatus();
});

// Aquece o token do gateway assim que o checkout abre, para o clique em "Pagar" ser rápido.
export const warmGateway = createServerFn({ method: "GET" }).handler(async () => {
  try {
    const { netshopStatus } = await import("@/lib/netshop.server");
    await netshopStatus();
  } catch { /* ignora — é só aquecimento */ }
  return { ok: true };
});





const checkoutSchema = z.object({
  ...metaConsentFields,
  product_id: z.string().uuid().optional(),
  amount_mzn: z.number().min(50, "Valor mínimo é 50 MT").max(1_000_000).optional(),
  customer_name: z.string().trim().min(2).max(120),
  customer_email: nationalEmailSchema,
  customer_phone: z.string().trim().regex(/^\+?\d{8,15}$/, "Telefone inválido"),
  method: z.enum(["mpesa", "emola", "card"]).optional().default("mpesa"),
  tracking: z.object({
    operation_session_id: z.string().uuid().optional(),
    src: z.string().max(200).optional(),
    sck: z.string().max(200).optional(),
    utm_source: z.string().max(200).optional(),
    utm_campaign: z.string().max(200).optional(),
    utm_medium: z.string().max(200).optional(),
    utm_content: z.string().max(200).optional(),
    utm_term: z.string().max(200).optional(),
    fbp: z.string().max(200).optional(),
    fbc: z.string().max(200).optional(),
  }).partial().optional(),
});

// Taxa cobrada ao vendedor: 8%.
// Aplicada para calcular o líquido a creditar ao vendedor.
function calcFee(amount: number) {
  const seller_fee = Math.round(amount * 0.08 * 100) / 100;
  const seller_net = Math.round((amount - seller_fee) * 100) / 100;
  return { seller_fee, seller_net };
}

async function creditSellerIfPending(supabaseAdmin: any, txId: string, userId: string, sellerNet: number, updates: Record<string, unknown>) {
  const { data: changed, error } = await supabaseAdmin.rpc("settle_pagar_payment", { p_transaction_id: txId, p_event_id: `query:${txId}` });
  if (error) throw error;
  if (!changed) return false;
  try {
    const { notifyNewSale } = await import("@/lib/sale-notify.server");
    await notifyNewSale(supabaseAdmin, txId);
  } catch (e) {
    console.log("[creditSellerIfPending] notifyNewSale error", e);
  }
  return true;
}

export const createCheckout = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => checkoutSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: product, error: pErr } = await supabaseAdmin
      .from("products")
      .select("id,user_id,price_mzn,active,name,delivery_url,checkout_provider")
      .eq("id", data.product_id).maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!product || !product.active) throw new Error("Produto indisponível");
    requireNationalProduct(product);

    const amount = data.amount_mzn ?? Number(product.price_mzn);
    if (amount < 50) throw new Error("Valor mínimo é 50 MT");
    const { seller_fee, seller_net } = calcFee(amount);

    const trackingClean = data.tracking
      ? Object.fromEntries(Object.entries(data.tracking).filter(([_, v]) => v != null && v !== ""))
      : null;
    const { data: tx, error: tErr } = await supabaseAdmin.from("transactions").insert({
      user_id: product.user_id,
      product_id: product.id,
      customer_name: data.customer_name,
      customer_email: data.customer_email || null,
      customer_phone: data.customer_phone,
      method: data.method,
      amount_mzn: amount,
      fee_mzn: seller_fee,
      net_mzn: seller_net,
      status: "pending",
      external_ref: null,
      metadata: trackingClean && Object.keys(trackingClean).length ? { tracking: trackingClean } : null,
    }).select().single();
    if (tErr) throw new Error(tErr.message);
    const { bindMetaConsent } = await import('./meta-conversions.server');
    await bindMetaConsent(supabaseAdmin, product.user_id, product.id, 'national', tx.id, data);

    // Inicia cobrança no gateway ativo (PayNow).
    let gatewayPaid = false;
    let checkoutUrl: string | undefined;
    let testMode = false;
    let gatewayStatus = "pending";
    try {
      const { netshopCharge } = await import("@/lib/netshop.server");
      const r = await netshopCharge({
        amount,
        customer_name: data.customer_name,
        customer_email: data.customer_email || undefined,
        customer_phone: data.customer_phone,
        description: product.name ?? "Pagamento",
        method: data.method === "card" ? "card" : data.method,
        idempotencyKey: tx.id,
      });
      // Guardar SEMPRE a referência — é o que permite reconciliar por webhook/polling.
      testMode = r.test_mode;
      gatewayStatus = r.status;
      await supabaseAdmin.from("transactions").update({ external_ref: r.reference,
        metadata: { ...(tx.metadata ?? {}), gateway: r.gateway ?? "paynow", test_mode: r.test_mode, gateway_status: r.status },
        ...(r.test_mode && r.status !== "pending" ? { status: "failed" } : {}),
      }).eq("id", tx.id);
      gatewayPaid = r.paid;
      checkoutUrl = r.checkout_url;

      if (r.status === "failed" && !r.test_mode) {
        const reason = r.failed_reason || "Pagamento não confirmado no telemóvel";
        await supabaseAdmin.from("transactions").update({
          status: "failed",
          metadata: {
            ...(trackingClean && Object.keys(trackingClean).length ? { tracking: trackingClean } : {}),
            failed_reason: reason,
            response_code: r.response_code ?? null,
            failed_at: new Date().toISOString(),
          },
        }).eq("id", tx.id).eq("status", "pending");
        throw new Error(reason);
      }
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : "Falha ao iniciar pagamento";
      const { data: cur } = await supabaseAdmin
        .from("transactions").select("external_ref,status").eq("id", tx.id).maybeSingle();
      // Timeout: a PayNow pode ter enviado o push e o cliente pagar. Fica pendente e é recuperado.
      if (!cur?.external_ref && /timeout|aborted/i.test(errMsg)) {
        await supabaseAdmin.from("transactions").update({
          metadata: { ...(tx.metadata ?? {}), gateway: "paynow", test_mode: false, awaiting_ref: true },
        }).eq("id", tx.id).eq("status", "pending");
        return { id: tx.id, status: "pending", test_mode: false, gateway_status: "pending", amount, fee: seller_fee, net: seller_net, delivery_url: undefined, checkout_url: undefined, message: "Confirme o pagamento no telemóvel" };
      }
      // Só marcar como falhada quando não existe referência no gateway.
      // Com referência, fica pendente e é resolvida por webhook/polling (o cliente pode ter pago).
      if (!cur?.external_ref) {
        await supabaseAdmin.from("transactions").update({
          status: "failed",
          metadata: {
            ...(trackingClean && Object.keys(trackingClean).length ? { tracking: trackingClean } : {}),
            error_message: errMsg,
            failed_at: new Date().toISOString(),
          },
        }).eq("id", tx.id).eq("status", "pending");
      }
      throw new Error(errMsg);
    }
    if (gatewayPaid) {
      await creditSellerIfPending(supabaseAdmin, tx.id, product.user_id, seller_net, {});
    }
    return { id: tx.id, status: testMode ? (gatewayStatus === "pending" ? "pending" : "failed") : (gatewayPaid ? "paid" : "pending"), test_mode: testMode, gateway_status: gatewayStatus, amount, fee: seller_fee, net: seller_net, delivery_url: (product as any).delivery_url ?? undefined, checkout_url: checkoutUrl, message: testMode ? "Modo TESTE: pagamento simulado, sem cobrança real e sem crédito de saldo." : "Confirme o pagamento no telemóvel" };
  });



// Polling — devolve estado actual da transacção.
export const checkTransactionStatus = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ transaction_id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: tx } = await supabaseAdmin
      .from("transactions").select("*").eq("id", data.transaction_id).maybeSingle();
    if (!tx) throw new Error("Transacção não encontrada");

    if (tx.metadata?.test_mode && tx.status !== "pending") {
      return { status: "failed", test_mode: true, gateway_status: tx.metadata.gateway_status };
    }
    if (tx.metadata?.gateway === "paynow" && tx.status === "pending" && !tx.external_ref && !tx.is_test) {
      try {
        const { recoverPaynowTx } = await import("@/lib/paynow.server");
        const st = await recoverPaynowTx(tx.id);
        if (st) tx.status = st;
        if (tx.status === "pending" && Date.now() - Date.parse(tx.created_at) > 6 * 60_000) {
          await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", tx.id).eq("status", "pending").is("external_ref", null);
          tx.status = "failed";
        }
      } catch { /* keep pending */ }
    }
    if (tx.metadata?.gateway === "paynow" && tx.status === "pending" && tx.external_ref) {
      try {
        const { settlePaynow } = await import("@/lib/paynow.server");
        tx.status = await settlePaynow(String(tx.external_ref), `poll:${tx.id}`);
      } catch { /* Keep pending when provider verification is unavailable. */ }
    }
    if (tx.metadata?.gateway === "pagar" && tx.status === "pending" && tx.external_ref) {
      try {
        const { pagarPayment, paymentState } = await import("@/lib/pagar.server");
        const state = paymentState(await pagarPayment(String(tx.external_ref)));
        if (state.test_mode) {
          await supabaseAdmin.from("transactions").update({
            status: state.status === "pending" ? "pending" : "failed",
            metadata: { ...tx.metadata, test_mode: true, gateway_status: state.status },
          }).eq("id", tx.id).eq("status", "pending");
          return { status: state.status === "pending" ? "pending" : "failed", test_mode: true, gateway_status: state.status };
        }
        const st = state.status;
        if (st === "failed") {
          await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", tx.id).eq("status", "pending");
          tx.status = "failed";
        }
        if (st === "paid") {
          await creditSellerIfPending(supabaseAdmin, tx.id, tx.user_id, Number(tx.net_mzn), {});
          tx.status = "paid";
        }
      } catch (e) { console.log("[checkTransactionStatus] netshopCheck error", e); }
    }
    if (tx.metadata?.gateway === "venduspay" && tx.status === "pending" && tx.external_ref) {
      try {
        const { vendusStatus } = await import("@/lib/venduspay.server");
        const st = await vendusStatus(String(tx.external_ref));
        if (st === "failed") {
          await supabaseAdmin.from("transactions").update({ status: "failed" }).eq("id", tx.id).eq("status", "pending");
          tx.status = "failed";
        }
        if (st === "paid") {
          await creditSellerIfPending(supabaseAdmin, tx.id, tx.user_id, Number(tx.net_mzn), {});
          tx.status = "paid";
        }
      } catch (e) { console.log("[checkTransactionStatus] venduspay error", e); }
    }

    if (tx.status === "paid" && tx.product_id) {
      const { data: prod } = await supabaseAdmin
        .from("products").select("name,delivery_url,product_type,digital_file_path,thank_you_url").eq("id", tx.product_id).maybeSingle();
      let download_url: string | undefined;
      if (prod?.product_type === "digital" && prod?.digital_file_path) {
        const { data: signed } = await supabaseAdmin.storage
          .from("product-digital")
          .createSignedUrl(prod.digital_file_path, 60 * 60 * 24 * 7, { download: true });
        download_url = signed?.signedUrl ?? undefined;
      }
      return {
        status: tx.status,
        delivery_url: prod?.delivery_url ?? undefined,
        thank_you_url: prod?.thank_you_url ?? undefined,
        product_type: prod?.product_type ?? undefined,
        product_name: prod?.name ?? undefined,
        download_url,
      };
    }
    return { status: tx.status };
  });




export const listMyTransactions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("transactions").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);

    try {
      const paid = (data ?? []).filter((t: any) => t.status === "paid").slice(0, 20);
      if (paid.length) {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: notified } = await supabaseAdmin
          .from("notifications")
          .select("data")
          .eq("user_id", context.userId)
          .eq("type", "sale")
          .order("created_at", { ascending: false })
          .limit(200);
        const notifiedSet = new Set(
          (notified ?? []).map((n: any) => n?.data?.transaction_id).filter(Boolean),
        );
        const missing = paid.filter((t: any) => !notifiedSet.has(t.id));
        if (missing.length) {
          const { notifyNewSale } = await import("@/lib/sale-notify.server");
          Promise.all(
            missing.map((t: any) =>
              notifyNewSale(supabaseAdmin, t.id).catch((e) =>
                console.log(`[listMyTransactions] notifyNewSale(${t.id}) failed`, e),
              ),
            ),
          );
        }
      }
    } catch (e) {
      console.log("[listMyTransactions] safety-net error", e);
    }

    return data ?? [];
  });

export const getDashboardStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: txs } = await context.supabase
      .from("transactions").select("amount_mzn,net_mzn,status,created_at,method");
    const { data: prof } = await context.supabase
      .from("profiles").select("balance_mzn,full_name,business_name").eq("id", context.userId).maybeSingle();
    const paid = (txs ?? []).filter(t => t.status === "paid");
    const total = paid.reduce((s, t) => s + Number(t.amount_mzn), 0);
    const count = (txs ?? []).length;
    const conv = count ? Math.round((paid.length / count) * 100) : 0;
    return {
      balance: Number(prof?.balance_mzn ?? 0),
      total_volume: total,
      total_tx: count,
      paid_tx: paid.length,
      conversion: conv,
      profile: prof,
      recent: (txs ?? []).slice(0, 30),
    };
  });

export const createWithdrawal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    amount_mzn: z.number().positive().max(10_000_000),
    method: z.enum(["mpesa", "emola", "bank"]),
    destination: z.string().trim().min(3).max(120),
  }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: prof, error: pErr } = await context.supabase
      .from("profiles").select("balance_mzn").eq("id", context.userId).maybeSingle();
    if (pErr) throw new Error(pErr.message);
    const bal = Number(prof?.balance_mzn ?? 0);
    if (data.amount_mzn > bal) throw new Error(`Saldo insuficiente. Disponível: ${bal.toFixed(0)} MT`);
    if (data.amount_mzn < 600) throw new Error("Valor mínimo de saque: 600 MT");

    const { error } = await context.supabase.from("withdrawals").insert({
      user_id: context.userId,
      amount_mzn: data.amount_mzn,
      method: data.method,
      destination: data.destination,
    });
    if (error) throw new Error(error.message);

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: admins } = await supabaseAdmin
        .from("user_roles").select("user_id").eq("role", "admin");
      const { data: reqProfile } = await supabaseAdmin
        .from("profiles").select("full_name,business_name").eq("id", context.userId).maybeSingle();
      const who = reqProfile?.business_name || reqProfile?.full_name || "Utilizador";
      const fmt = new Intl.NumberFormat("pt-MZ", { maximumFractionDigits: 0 }).format(data.amount_mzn);
      const title = "Novo pedido de saque";
      const message = `${who} solicitou saque de ${fmt} MT via ${data.method.toUpperCase()}`;
      const ids = (admins ?? []).map((a: any) => a.user_id);
      if (ids.length) {
        const { sendPushToUser } = await import("@/lib/push.functions");
        await Promise.all(ids.map((uid: string) =>
          sendPushToUser(supabaseAdmin, uid, title, message, "/dashboard/admin").catch(() => {})
        ));
      }
    } catch (e) { console.log("[withdrawal] notify admins failed", e); }

    return { ok: true };
  });

export const listMyWithdrawals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("withdrawals")
      .select("id, amount_mzn, method, destination, status, created_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return data ?? [];
  });
