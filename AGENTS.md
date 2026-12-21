# Architecture rules

- PayNow uses timestamp/raw-body HMAC callbacks and authenticated paid-order verification matching reference, MZN amount and non-test provenance before atomic settlement; unprocessed deliveries remain retryable.

- International sale side effects read verified LIVE ledger rows; a unique notification event index gates webhook/poll push duplication, and payloads retain ledger currency without conversion.
- Offer countdowns use seller-configured minutes and a session-persisted deadline; expiration never resets or changes price/payment authorization.
- Admin finance reports persisted fees as accounting, never invented processor costs or profit; global admin navigation stays available under every currency.

- Checkout style is stored in product config independently of currency/provider; opted-in offer checkouts share a scoped presentation shell and reuse existing payment/capability flows so changing style cannot change financial behavior. Optional international phone is persisted for owner-only customer records and payment metadata, never anonymous analytics.

- All SMS callers share the legacy SMS adapter routed through the linked MozeSMS gateway connection; credentials remain server-only and the approved sender is enforced centrally to avoid rejected custom senders.
- Post-payment SMS templates are account-wide in integration_settings.mozesms; saving and delivery consult protected user_roles, with default fallback after privilege revocation, so product legacy fields cannot override authorized settings.

- Scope the professional SaaS visual system to the authenticated shell and its portals; public checkouts must remain visually isolated.
- International checkout typography uses locally scoped font tokens; loading its font families must not change the authenticated workspace or national checkout fonts.
- Dashboard visualizations consume existing transaction and stats functions; presentation changes must not alter payment or balance logic.
- Workspace currency selection scopes read-only finance and activity views to one ledger currency; never converts or mixes amounts, and international provider receipts must not be presented as a withdrawable national balance. Privileged finance reads verify protected roles before loading the admin client.
- International checkout analytics link payments only to matching owner/product sessions with verified capabilities; anonymous analytics never receive buyer field contents. Leaf routes own page metadata through a shared helper.
- All authenticated pages use the full desktop workspace width through the shared shell and page-wrapper CSS, with aligned header gutters; modal and individual control widths remain independent.
- New national payments use the linked PayNow server-only gateway through the legacy adapter without automatic charge retries; pending Pagar/VendusPay references remain reconcilable and TEST operations never settle as real sales.
- Product checkout currency/provider combinations are validated centrally; international products have zero legacy MZN price to prevent national callers from charging foreign prices as MT.
- Paystack uses the builder-designated saved provider secret directly server-side and its hosted card popup; capability-protected verification checks reference, amount, currency and environment before releasing delivery, never browser success claims.
- International payments use a separate owner-readable ledger, never MZN balances; every Paystack initialization centrally enforces the approved global split without client overrides. Recorded platform fees are accounting-only unless the provider split reserves them.
- Paystack callbacks validate SHA512 against the same builder-designated saved LIVE secret used for API requests, then independently verify with the provider; callback claims alone never settle a payment.
- Gateway settlement (PayNow, Pagar and VendusPay, webhook, polling and reconciliation) uses the restricted atomic settlement function so webhook retries and polling cannot credit a seller twice.
- Pagar webhooks prefer the dedicated webhook secret and fall back to the previously saved PagAja webhook secret, preserving signature validation without copying secret values.
- App notifications send synchronously through the managed template helper; kept email tables are audit-only, and signed outcome events preserve their legacy status contract without gating sends.
- Purchase email delivery reads persisted LIVE paid ledger rows, uses event-specific managed idempotency keys and signed private-file links; welcome targets newly created confirmed accounts only, and test emails target the authenticated account only to prevent arbitrary sends.
- Premium product approval is enforced by a database trigger using protected user_roles entries, never editable profile fields; automatically approved products do not request admin approval.
- Checkout operation uses anonymous capability-protected sessions and owner-only RLS aggregates; payment outcomes come from existing non-test transactions, not browser claims, to preserve financial truth and seller privacy.
- External funnel analytics use a public domain-scoped installation identifier and hashed session capabilities; owner-only reports link to same-owner checkout sessions, never infer sales from browser events, and do not collect form contents.
- Checkout language preferences live in product config and are resolved independently of prices and ledger currencies; visitor country uses edge geolocation, stores only a two-letter country, and falls back to browser language only in automatic mode.
- Dashboard cash-flow filters share the workspace currency and calendar-period helper; outgoing values use paid national withdrawals only, while unavailable international settlement outflows remain unknown, never inferred from accounting fees.
- ZAR manual requests use locked LIVE-ledger limits, not provider balances; admin paid decisions require a transfer reference. Meta sends product-approved, consented LIVE purchases with stable event IDs; encrypted tokens and delivery results stay private.
