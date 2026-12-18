import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "@/integrations/supabase/types";
import { merchantSignature, publicWebhookAddress, validateMerchantWebhookUrl } from "./merchant-webhook";
export { validateMerchantWebhookUrl } from "./merchant-webhook";

async function publicDns(url: string, transport: typeof fetch) {
  const host = new URL(url).hostname;
  const addresses: string[] = [];
  for (const type of ["A", "AAAA"]) {
    const response = await transport(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`, { headers: { Accept: "application/dns-json" }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return false;
    const result = await response.json() as { Status?: number; Answer?: { type: number; data: string }[] };
    if (result.Status !== 0) return false;
    for (const answer of result.Answer ?? []) {
      if (answer.type === 1 || answer.type === 28) addresses.push(answer.data);
      if (answer.type === 5 && !validateMerchantWebhookUrl(`https://${answer.data.replace(/\.$/, "")}`)) return false;
    }
  }
  return addresses.length > 0 && addresses.every(publicWebhookAddress);
}

export async function forwardMerchantWebhook(client: SupabaseClient<Database>, txId: string, transport: typeof fetch = fetch) {
  const { data: tx, error } = await client.from("transactions").select("id,user_id,status,external_ref,amount_mzn,metadata,updated_at,is_test").eq("id", txId).maybeSingle();
  if (error) throw new Error("Merchant transaction lookup failed");
  const meta = tx?.metadata && typeof tx.metadata === "object" && !Array.isArray(tx.metadata) ? tx.metadata : {};
  if (!tx || tx.status !== "paid" || tx.is_test || meta["test_mode"] || meta["source"] !== "merchant_api" || !meta["webhook_url"] || meta["merchant_webhook_sent_at"]) return;
  const url = String(meta["webhook_url"]);
  const merge = async (patch: Record<string, Json>) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data: latest } = await client.from("transactions").select("metadata,updated_at").eq("id", txId).single();
      if (!latest) throw new Error("Merchant metadata lookup failed");
      const old = latest.metadata && typeof latest.metadata === "object" && !Array.isArray(latest.metadata) ? latest.metadata : {};
      const { data: changed, error: updateError } = await client.from("transactions").update({ metadata: { ...old, ...patch } }).eq("id", txId).eq("updated_at", latest.updated_at).select("id").maybeSingle();
      if (updateError) throw new Error("Merchant metadata update failed");
      if (changed) return;
    }
    throw new Error("Merchant metadata changed concurrently");
  };
  if (!validateMerchantWebhookUrl(url) || !await publicDns(url, transport)) {
    await merge({ merchant_webhook_error: "Public HTTPS destination required" });
    return;
  }
  if (Number(meta["merchant_webhook_sending_until"] ?? 0) > Date.now()) return;
  // Optimistic claim serializes concurrent deliveries without replacing newer metadata.
  const { data: claim, error: claimError } = await client.from("transactions").update({ metadata: { ...meta, merchant_webhook_sending_until: Date.now() + 30000 } }).eq("id", txId).eq("updated_at", tx.updated_at).select("id").maybeSingle();
  if (claimError) throw new Error("Merchant delivery claim failed");
  if (!claim) return;
  try {
    const { data: profile } = await client.from("profiles").select("api_key").eq("id", tx.user_id).single();
    if (!profile?.api_key) throw new Error("Merchant signing key unavailable");
    const body = JSON.stringify({ event: "payment.paid", status: "paid", partner_transaction_id: tx.external_ref, amount: Number(tx.amount_mzn), paid_at: tx.updated_at });
    const response = await transport(url, { method: "POST", headers: { "Content-Type": "application/json", "X-Redox-Signature": `sha256=${await merchantSignature(body, profile.api_key)}`, "X-Redox-Timestamp": String(Math.floor(Date.now() / 1000)) }, body, redirect: "manual", signal: AbortSignal.timeout(5000) });
    await merge({ merchant_webhook_status: response.status, merchant_webhook_sending_until: 0, ...(response.ok ? { merchant_webhook_sent_at: new Date().toISOString() } : { merchant_webhook_error: "Delivery not accepted; retry remains available" }) });
  } catch {
    await merge({ merchant_webhook_sending_until: 0, merchant_webhook_error: "Delivery failed; retry remains available" });
  }
}