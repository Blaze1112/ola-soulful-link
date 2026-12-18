import { describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import { merchantSignature, publicWebhookAddress, validateMerchantWebhookUrl } from "./merchant-webhook";
describe("merchant webhook safety", () => {
  it("requires a public HTTPS domain without credentials or alternate ports", () => {
    for (const url of ["http://seller.com/hook", "https://localhost", "https://a.local", "https://127.1/hook", "https://10.0.0.1", "https://172.16.2.3", "https://192.168.1.2", "https://[::1]", "https://[fc00::1]", "https://user:pass@seller.com", "https://seller.com:8080"]) expect(validateMerchantWebhookUrl(url)).toBe(false);
    expect(validateMerchantWebhookUrl("https://seller.example.com/payments")).toBe(true);
  });
  it("rejects internal DNS answers, including IPv6 mapped and link local addresses", () => {
    for (const ip of ["10.0.0.1", "127.0.0.1", "169.254.1.1", "172.31.0.1", "192.168.1.1", "100.64.0.1", "::ffff:127.0.0.1", "fc00::1", "fe80::1", "::1"]) expect(publicWebhookAddress(ip)).toBe(false);
    expect(publicWebhookAddress("8.8.8.8")).toBe(true);
    expect(publicWebhookAddress("2606:4700:4700::1111")).toBe(true);
  });
  it("signs the exact raw body with the merchant key", async () => {
    const body = '{"event":"payment.paid","amount":300}';
    const signature = await merchantSignature(body, "test-merchant-key");
    expect(signature).toBe(createHmac("sha256", "test-merchant-key").update(body).digest("hex"));
    expect(await merchantSignature(body + " ", "test-merchant-key")).not.toBe(signature);
  });
});