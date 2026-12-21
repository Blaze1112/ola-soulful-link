# Security, premium workspace and consented Meta signals

- [x] Protect profile financial fields and withdrawal inserts; existing rollback-only checks and browser profile protection passed.
- [x] Remove debug sales exposure, sanitize the public widget and correct its API origin.
- [x] Apply atomic legacy settlement and withdrawal approval, signed centralized merchant callbacks, protected reconciliation and named-secret fallbacks.
- [x] Verify debug 404, invalid poll 400, reconciliation GET 405 and unauthorized POST 401; managed reconciliation schedule remains active every ten minutes.
- [x] Apply premium workspace tokens, grouped protected navigation, command search, overview and consistent headers/surfaces across the ten requested pages without changing financial calculations.
- [x] Verify the ten pages at desktop and 390px, dark/light, separate MZN/ZAR views and the existing English 599 ZAR checkout; no runtime errors or horizontal overflow in these checks. Before/after screenshot files from earlier work are unavailable; no pixel-identical comparison is claimed.
- [x] Add encrypted per-product Meta configuration, explicit product eligibility declaration, optional buyer advertising consent, withdrawal evidence and owner-only delivery results.
- [x] Wire verified LIVE national/international Purchase events with persisted values/currency, shared browser/server event IDs, atomic delivery claims and one bounded retry; never backfill unconsented historical sales or send TEST purchases.
- [x] Verify default denial, accepted-only Pixel loading, revocation and Global Privacy Control in browser using blocked external requests; remove the exact temporary product, settings and visits afterwards.
- [x] 67 Vitest tests and 43 legacy Bun tests pass; latest preview compilation is green.
- [ ] Publish the updated app; then verify an authorized LIVE purchase and actual Meta receipt/attribution. No real purchase, withdrawal or Meta event was sent in these checks.
- [ ] Sellers must declare each product eligible under their Meta dataset restrictions and save a valid Pixel/token. Existing products remain off until declared; token validity and external Meta receipt cannot be claimed from simulated transport tests.
- [ ] Verify actual admin withdrawal approval/rejection with an authorized pending request; no real withdrawal was processed.
- [ ] Configure front-matue's actual deliverable URL/file, provided by its seller, before claiming product delivery links.
- [x] Fix published Meta delivery: the runtime rejected the fetch redirect mode before any request left, so every consented sale failed with no HTTP status; now uses manual redirects, records the failing stage, covered by tests.
- [ ] Buyer consent uptake is low (1 of 5 paid sales for the reporting seller); waiting on the owner's choice of consent prompt.
- [ ] The reporting seller's token decrypts and reaches Meta, but a read of the Pixel returns "Missing Permission"; whether it may post events is only known after the next consented LIVE sale post-publish.
