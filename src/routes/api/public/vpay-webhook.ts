import { createFileRoute } from "@tanstack/react-router";

// Webhook VPay — o estado é SEMPRE re-verificado na API VPay antes de creditar.
export const Route = createFileRoute("/api/public/vpay-webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body: any = await request.json().catch(() => ({}));
          const d = body?.data ?? body;
          const ref = d?.orderId || d?.order_id || d?.order?.id || d?.id;
          if (!ref) return Response.json({ ok: false, reason: "no_reference" });

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { netshopCheck } = await import("@/lib/netshop.server");
          const { data: tx } = await supabaseAdmin
            .from("transactions")
            .select("id,user_id,net_mzn,status,metadata,external_ref")
            .eq("external_ref", String(ref)).maybeSingle();
          if (!tx) return Response.json({ ok: false, reason: "tx_not_found" });
          if ((tx.metadata as any)?.gateway === "paynow") return Response.json({ ok: true, ignored: true });
          if (tx.status !== "pending") return Response.json({ ok: true, already: true });

          const st = await netshopCheck(String(ref));
          if (st === "failed") {
            await supabaseAdmin.from("transactions").update({
              status: "failed",
              metadata: { ...((tx.metadata ?? {}) as any), failed_reason: "Pagamento não concluído na VPay" },
            }).eq("id", tx.id).eq("status", "pending");
            return Response.json({ ok: true });
          }
          if (st !== "paid") return Response.json({ ok: true, pending: true });

          const { data: changed, error: settlementError } = await supabaseAdmin.rpc("credit_pending_transaction", { p_transaction_id: tx.id, p_event_id: `vpay:${ref}` });
          if (settlementError) return Response.json({ ok: false }, { status: 500 });
          if (!changed) return Response.json({ ok: true, already: true });

          try {
            const { notifyNewSale } = await import("@/lib/sale-notify.server");
            await notifyNewSale(supabaseAdmin, tx.id);
          } catch (e) { console.log("[vpay-webhook] notifyNewSale failed", e); }
          return Response.json({ ok: true });
        } catch (e) {
          console.log("[vpay-webhook] error", e);
          return Response.json({ ok: false }, { status: 200 });
        }
      },
    },
  },
});
