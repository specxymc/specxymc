# SpecxyMC Admin Portal integration contract

This is the REST interface the frontend expects the central backend to implement. No API, mail server, game bridge, or payment processor runs in this app. The mock responses demonstrate the contract. They do not establish that production endpoints exist.

## Local verification

From `apps/admin/` with Node 22.12+ or 24, run `npm install`, then `npm run dev`. Use localhost or HTTPS for secure browser APIs. Run `npm run lint`, `npm run typecheck`, `npm run build` and `npm run test:e2e` (installed Google Chrome, or set CHROME_CHANNEL to an installed Playwright channel). Tests use a dedicated localhost port and fresh browser contexts.

Only public build-time variables belong in Vite. See [.env.example](../.env.example). Builds default to real API mode (fail-closed) when `VITE_USE_MOCK_API` is unset; set `VITE_USE_MOCK_API=true` explicitly (or copy `.env.example` to `.env.local`) for local demo mode. Playwright already passes `VITE_USE_MOCK_API=true`. **Use only fictional data here.** Demo accounts, records, password verifiers and simulated sessions live in the browser. Clear site data for this local origin to reseed. Remember me uses local storage for the mock session reference, otherwise it lives in tab storage. OTP codes appear only in a temporary demo toast. No demo actions send email, move money, contact the live API, or operate real servers.

| Demo role | Email | Development-only password |
| --- | --- | --- |
| Owner | owner@example.test | Crystal!2026 |
| Moderator (Mod) | mod@example.test | Crystal!2026 |

Use `DEMO-STAFF` at registration for immediate Helper access after verification. A blank or unrecognized invite goes to pending approval. Sign in as Owner in the same browser, open Staff → Approvals, approve and assign a role or reject with a reason. Sign out to try the new account. Enable email verification at sign-in in Settings. Demo shortcuts use the original passwords, so after changing a password use the form.

For the actual deployment explicitly set `VITE_USE_MOCK_API=false` and `VITE_API_URL=https://api.specxy.net/api` before building (omitting `VITE_USE_MOCK_API` also builds in real API mode and omits mock bundles). Serve `dist/` at `https://admin.specxy.net` with HTTPS and an index.html fallback for deep links. Do not deploy the demo as an internal access control system. All `VITE_*` variables are public.

## Transport and errors

All paths below are relative to that base URL. Axios sends credentialed requests with `X-Requested-With: SpecxyAdmin`. Use JSON request and response bodies without a data envelope. No request body for GET, DELETE, or an operation marked “—”. Success means HTTP 200 with the specified JSON, 201 for created resources, or 204 with no body for void. Lists are JSON arrays ordered newest first unless specified. This version filters, pages and exports on the client, so return the complete authorized set for the agreed retention window. IDs are opaque path-safe strings, player IDs are UUIDs, template IDs are percent-encoded names. Timestamps are ISO 8601 UTC strings, calendar dates are YYYY-MM-DD, challenge times are Unix milliseconds. Amounts are INR in rupees with up to two decimals. Use integer paise internally.

On error return the following structure, with retryAfter in seconds only when applicable.

```json
{"code":"RATE_LIMIT","message":"Please wait before requesting another code.","retryAfter":30}
```

| HTTP | code | Meaning |
| --- | --- | --- |
| 400 / 422 | INVALID | Invalid body, state transition, or unsupported field |
| 401 | INVALID_LOGIN, INVALID_OTP | Generic credential or verification failure |
| 401 | SESSION_EXPIRED | Missing or revoked session on a protected request. Client clears the active identity |
| 403 | FORBIDDEN | Role, resource, account, or origin check failed |
| 404 | NOT_FOUND | Missing or inaccessible record |
| 409 | CONFLICT | Duplicate registration/code/version, already reviewed or incompatible state |
| 410 | EXPIRED | Expired challenge, consumed code, or expired reset grant |
| 429 | RATE_LIMIT | Login, resend or verification throttle. Include Retry-After and retryAfter |
| 502 / 503 | DELIVERY_FAILED, UNAVAILABLE | Dependency failed or command could not be queued |

All protected routes can return SESSION_EXPIRED, FORBIDDEN, RATE_LIMIT or UNAVAILABLE. Reads by ID can return NOT_FOUND. Writes also accept INVALID and CONFLICT. Delivery actions can return DELIVERY_FAILED. Messages must be safe to display. Never include stack traces, cookies or submitted secrets. Network failures become NETWORK locally.

Use host-only Secure, HttpOnly session cookies on api.specxy.net with SameSite=Lax or stricter for the same-site portal. Rotate the session on login and privilege changes. Honor remember with a bounded lifetime. Return a non-secret device identifier in session listings. Restrict credentialed CORS to the exact admin origin, handle OPTIONS for GET/POST/PUT/DELETE and the two request headers Content-Type and X-Requested-With. Validate Origin and require the custom header on mutations. Prevent credentialed wildcard origins and cache of private responses. See [OWASP CSRF prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html).

## Auth and OTP

| Method and path | Request JSON | Response |
| --- | --- | --- |
| GET /auth/me | — | Session or JSON null for a signed-out browser |
| POST /auth/login | `{"email":"a@example.test","password":"<input>","remember":false}` | Outcome. INVALID_LOGIN on failure |
| POST /auth/logout | — | void, revoke session and expire cookie |
| POST /auth/register | `{"name":"Ada Roy","username":"Aster","email":"a@example.test","password":"<input>","invite":""}` | Verify outcome. Duplicate registration can return CONFLICT |
| POST /auth/forgot-password | `{"email":"a@example.test"}` | Uniform verify outcome even for an unknown address |
| POST /auth/otp/resend | `{"challengeId":"c1"}` | Replacement Challenge, invalidate predecessor |
| POST /auth/otp/verify | `{"challengeId":"c1","code":"<six digits>"}` | Outcome, INVALID_OTP or EXPIRED |
| POST /auth/reset-password | `{"resetToken":"<one-time grant>","password":"<new input>"}` | void, consume grant and revoke sessions, or EXPIRED |

Outcome is exactly one of the following objects. The nested challenge is also the resend response. Only the browser simulator may supply an additional demoCode. Production must never send it to the browser.

```json
[
  {"status":"verify","challenge":{"challengeId":"c1","email":"a@example.test","expires":1800000300000,"resendAt":1800000030000}},
  {"status":"pending"},
  {"status":"rejected"},
  {"status":"active"},
  {"status":"reset","resetToken":"<one-time grant>"}
]
```

Bind purpose (signup, login second factor or password recovery), identity, remember flag and expiry server-side. Never issue a session before all checks pass. Validate Minecraft names against `^[a-zA-Z0-9_]{3,16}$`. Require at least ten characters including mixed case and a digit for new passwords. Confirmation stays in the form. Only a valid backend-issued scoped invite can bypass owner review after signup OTP. Consume it atomically. Unverified users must finish verification. Pending and rejected accounts get no session. A reset grant can only update its owner's password and must never elevate the account. The backend should require a fresh challenge for high-risk security changes.

Session shape, with illustrative grants shortened here. Return all effective grants for the actual user. Config.links is also the Links object below.

```json
{
  "user":{"name":"Ada Roy","username":"Aster","email":"a@example.test","role":"Mod","twoFactor":true,"notifications":true},
  "permissions":["players","moderate","support","reply","staff","servers"],
  "devices":[{"id":"device1","agent":"Chrome on Windows","created":"2026-10-01T10:00:00Z","current":true}],
  "config":{"links":{"Home":"https://specxy.net","Store":"https://store.specxy.net","Map":"https://map.specxy.net","Support":"https://support.specxy.net","Staff":"https://staff.specxy.net","Logs":"https://logs.specxy.net"},"maintenance":false,"banner":"Scheduled downtime","rules":"Play fair","faq":"Contact support"}
}
```

## Dashboard and permissions

**Enforce all RBAC on the server, on every request.** RoleRoute and usePermissions are presentation controls. Derive actor and grants from the session. Never trust role names submitted as identity. A permission to edit the staff website does not grant the ability to change login roles.

GET /admin/dashboard returns this object. Return 14 daily points oldest first. Send null for revenue without store, tickets and appeals without support, and approvals without approvals. Restrict realms to servers and activity to logs. Those arrays contain Realm and Event objects defined below. Return online and average TPS across available realms to all approved users.

```json
{"online":844,"revenue":90851,"tickets":8,"appeals":5,"approvals":2,"tps":19.93,"series":[{"date":"2026-10-01","players":790,"revenue":8240}],"realms":[],"activity":[]}
```

GET /admin/roles returns Matrix. PUT /admin/roles accepts the complete Matrix and returns void. Owner alone has roles permission and immutable full access. Only Owner and Manager can have approvals. Managers cannot grant Manager or Owner. Enforce the parent reads for moderate, catalog, payments, reply, appeals, directory, publish and operate. The initial Matrix lists all valid keys and roles.

```json
{
  "Owner":["players","moderate","store","catalog","payments","support","reply","appeals","staff","directory","approvals","content","publish","roles","logs","servers","operate","config"],
  "Manager":["players","moderate","store","catalog","payments","support","reply","appeals","staff","directory","approvals","content","publish","logs","servers","operate","config"],
  "Admin":["players","support","reply","staff","servers","moderate","logs","store","catalog","appeals","content","publish","operate"],
  "Dev":["servers","operate","logs","players","staff","content"],
  "Sr. Mod":["players","support","reply","staff","servers","moderate","appeals","logs"],
  "Mod":["players","support","reply","staff","servers","moderate"],
  "Helper":["players","support","reply","staff","servers"]
}
```

## Players and punishments

GET /admin/players returns Player[]. GET /admin/players/{id} returns all Player fields plus `{"history":[],"orderCount":2,"spent":998}`, where history is Penalty[]. GET /admin/punishments returns Penalty[]. These reads require players. The following examples are Player and Penalty.

```json
{"id":"46d666ef-56ea-45ee-b331-eac10baa2b85","username":"Aster","edition":"Java","rank":"VIP","realm":"Earth","balance":2000,"alts":["Aster2"],"notes":["Mira · Checked"]}
```
```json
{"id":"p1","playerId":"46d666ef-56ea-45ee-b331-eac10baa2b85","username":"Aster","action":"Temp Ban","hours":24,"reason":"Repeated harassment","actor":"Mira","created":"2026-10-01T10:00:00Z","status":"Active"}
```

POST /admin/players/{id}/notes takes `{"body":"Checked"}`. POST /admin/players/{id}/punishments takes `{"action":"Mute","hours":2,"reason":"Repeated spam"}`. Both require moderate and return void. Edition is Java or Bedrock. Use Offline for disconnected players. Actions are Warn, Mute, Kick, Temp Ban, Perm Ban, Unban. Require integer hours 1–8760 for Mute and Temp Ban, zero otherwise. Penalty status is Active, Expired, Revoked or Logged. Reject duplicate bans and unban without an active ban. Append immutable audit events.

## Reusable resource operations

For each path below use GET collection → array of the row shape shown, POST collection → created row, PUT collection/{id} → updated row and DELETE collection/{id} → void. Bodies for POST are exactly the example row minus the server fields. PUT accepts the same editable fields, including partial objects for single-field toggles. The staff contributions array is also present on the parent. Realms only use GET, POST and PUT. All identifiers are generated by the API.

| Collection | Read / write grants | Server fields |
| --- | --- | --- |
| /admin/products | store / catalog | id |
| /admin/coupons | store / catalog | id, used |
| /admin/staff | staff / directory | id, contributions |
| /admin/staff/{staffId}/contributions | staff / directory | id |
| /admin/announcements | content / publish | id |
| /admin/changelogs | content / publish | id |
| /admin/servers | servers / operate | id, players, tps, ram, cpu, uptime, status |

### Store admin

Product categories are Ranks, Crates, Keys, Cosmetics, Bundles and Special Offers. Discount is an integer percentage. Commands and perks are newline-delimited text. Enforce allowlisted command templates and safe player substitution on the server. Recompute price, discount, usage and availability there. Coupon kind is `Percent` or `Flat` (flat INR rupees). Codes must be unique. Reject expired, exhausted and disabled coupons at redemption.

```json
{"id":"pr1","title":"Mythic","category":"Ranks","price":999,"discount":10,"commands":"rewards grant {player} mythic","perks":"Flight","active":true}
```
```json
{"id":"cp1","code":"WELCOME","kind":"Percent","discount":10,"minimum":100,"expiry":"2027-01-01","limit":100,"used":0,"active":true}
```

GET /admin/orders requires store and returns an array of these rows.

```json
{"id":"order_DEMO1","username":"Aster","product":"Mythic","total":999,"created":"2026-10-01T10:00:00Z","payment":"Verified","paymentId":"pay_DEMO1","delivery":"Delivered","refund":"None","deliveries":1}
```

POST /admin/orders/{id}/redeliver and POST /admin/orders/{id}/refund have no body, require payments and return void. Queue a delivery attempt or refund review only for verified orders with no refund in progress. Serialize attempts, deduplicate retries, check Razorpay server-side and record the result. Payment is Pending, Verified or Failed. Delivery is Waiting, Delivered or Failed. Refund is None, Requested or Refunded. Only the central service can settle payments and issue refunds.

### Support and appeals

GET /admin/agents returns active assignee names as `["Mira","Aster"]`. GET /admin/tickets returns an array of the following ticket shape ordered by last update. Priority is Low, Normal, High or Urgent. Status is Open, Waiting or Closed. Reads require support.

```json
{"id":"SP-1","username":"Aster","email":"a@example.test","subject":"Missing keys","category":"Store","priority":"High","status":"Open","assignee":"Unassigned","messages":[{"author":"Aster","created":"2026-10-01T10:00:00Z","body":"Please help","internal":false}]}
```

PUT /admin/tickets/{id} takes `{"assignee":"Mira","status":"Open"}`. POST /admin/tickets/{id}/messages takes `{"body":"Checking delivery","internal":false}`. Both require reply and return void. Internal messages stay out of player APIs and email. Public replies set Waiting and queue Ticket Reply.

GET /admin/appeals requires support and returns an array of these records. Evidence is plain text for safe inline preview.

```json
{"id":"ap1","username":"Aster","email":"a@example.test","punishmentId":"p1","context":"Temp Ban · spam","statement":"Please review","evidence":"Moderator replay notes","status":"Pending","reply":""}
```

POST /admin/appeals/{id}/review requires appeals, accepts `{"status":"Approved","reply":"Ban lifted"}` and returns void. Approved revokes the linked active punishment atomically. Denied closes it without changing punishment. Info requested keeps review open. Queue Appeal Decision for all three.

### Staff directory and approvals

```json
{"id":"s1","name":"Ada Roy","username":"Aster","role":"Mod","joined":"2026-10-01","bio":"Event host","socials":"Discord @aster","active":true,"contributions":[{"id":"co1","category":"Events","description":"Winter festival","date":"2026-12-01"}]}
```

Contribution rows have the four fields shown. Category is Builds, Plugins, Events, Tickets resolved or Milestones. Publish only active directory entries to staff.specxy.net. GET /admin/approvals requires approvals and returns an array of verified applicants.

```json
{"id":"a1","email":"a@example.test","name":"Ada Roy","username":"Aster","verified":"2026-10-01T10:00:00Z","status":"Pending","role":"Helper","reason":""}
```

POST /admin/approvals/{id}/decision requires approvals. Accept `{"status":"Approved","role":"Mod","reason":""}` or `{"status":"Rejected","role":"Helper","reason":"Staff team full"}`, return void. Require a rejection reason and ignore role for rejections. Only act on pending accounts. Queue Account Approved or Account Rejected.

### Content and public changelogs

```json
{"id":"n1","title":"Season launch","tags":"Survival, News","body":"Explore the realm","pinned":false,"published":true}
```
```json
{"id":"r1","version":"1.2.0","added":"Arena","improved":"Spawns","fixed":"Spawn lag","removed":"Old map","published":false}
```

Serve published entries only on specxy.net and logs.specxy.net. Drafts stay private. Require a unique version and at least one non-empty change. PUT /admin/banner requires publish, accepts `{"maintenance":true,"banner":"Restart soon","rules":"Play fair","faq":"Open a ticket"}` and returns void. Read these values through Session.config. This controls global public messaging separately from realm maintenance.

### Realm status and map

```json
{"id":"srv1","name":"Survival","version":"1.21.4","capacity":500,"players":312,"tps":20,"cpu":32,"ram":67,"uptime":"19d 6h","status":"Online"}
```

GET /admin/map requires servers and returns `{"status":"Online","checked":"2026-10-01T10:00:00Z"}` for the map service. Monitor an allowlisted map service on the backend. Never probe arbitrary operator-supplied URLs. The status panel refreshes map and realm telemetry every 30 seconds.

CPU and RAM are percentages. Status is Online, Offline or Maintenance. POST /admin/servers/{id}/broadcast and POST /admin/servers/{id}/maintenance require operate and accept `{"message":"Scheduled restart"}`. Return void after a safe command is queued. Broadcast plain text to an online realm only. Maintenance switches the realm into or out of maintenance. Serialize state transitions, reject conflicting operations, and do not automatically retry toggles. Use the configured Map link. Never expose console access in the browser.

### Audit, delivery and server logs

GET /admin/logs requires logs and returns an array of Event objects. The browser applies channel, severity, action, substring and local date filters and exports the complete filtered set to CSV. No client-write endpoint exists.

```json
{"id":"e1","channel":"Admin audit","actor":"Mira","role":"Mod","action":"Unban","target":"Aster","created":"2026-10-01T10:00:00Z","severity":"Warning","metadata":"status: Active → Revoked","status":"Success"}
```

Channels are Admin audit, Store delivery, Email & OTP and Server events. Severity is Info, Warning or Critical. Metadata is a redacted text diff or short event detail. For mail use support@specxy.net as actor, System as role, template name as action, masked recipient as target and delivery state as status. Record authorized changes and rejected high-risk attempts on the backend. Never log passwords, OTPs, access or reset tokens, cookies, secrets, or full message payloads.

### Profile, links and templates

| Endpoint | JSON body | Result and grants |
| --- | --- | --- |
| PUT /admin/profile | `{"name":"Ada Roy","username":"Aster","twoFactor":true,"notifications":true}` | void, own active session |
| PUT /admin/password | `{"current":"<input>","password":"<new input>"}` | void, verify current password, revoke all sessions |
| DELETE /admin/sessions/{deviceId} | — | void, revoke another session owned by the caller (reject current session) |
| PUT /admin/links | Links from Session.config above, all six public HTTPS URLs | void, config |
| GET /admin/templates | — | Template[], config |
| PUT /admin/templates/{id} | `{"subject":"Your update","body":"Hi {{name}}, {{message}}"}` | void, config |

```json
{"id":"Ticket Reply","subject":"Your update","body":"Hi {{name}}, {{message}}"}
```

Return one row each for Welcome, Email Verification OTP, Password Reset OTP, Account Approved, Account Rejected, Ticket Reply, Appeal Decision and Order Receipt. Login OTP can reuse Email Verification OTP with login-specific text. Allow plain copy only. Render escaped substitutions for name, code and message in server-owned HTML and plain text. Require the code placeholder in OTP bodies. Reject header injection. The preview uses sample values. Never render arbitrary operator HTML.

## Google Workspace delivery runbook for the central API team

The only visible sender is **SpecxyMC Support <support@specxy.net>**. These steps are for the backend operator. Do not place Google credentials, mail passwords, refresh tokens, payment keys, connection strings, or OTP signing keys anywhere in this frontend, its CI build variables or its logs.

### Provisioning and OAuth 2.0 (preferred)

1. In the organization's Workspace Admin console verify specxy.net, activate Gmail and confirm its MX records and receipt of mail. Provision a dedicated support@specxy.net mailbox with a Gmail license, recovery access and enforced two-step verification. If it is an alias, authenticate the owning mailbox and configure and verify that send-as identity first.
2. In the organization's Google Cloud project enable the Gmail API. Set up an internal OAuth consent screen, restrict the integration to the approved mailbox and register a Web application client with the exact HTTPS callback on the backend. Limit scopes to [gmail.send](https://developers.google.com/workspace/gmail/api/auth/scopes). Allow the client in Workspace app access controls if required.
3. Use a maintained Google OAuth client on the backend. Follow the [web server authorization code flow](https://developers.google.com/identity/protocols/oauth2/web-server). Generate and verify state, bind it to the operator session, use PKCE where supported, request offline access and authorize once as the mailbox owner. Verify the selected identity during provisioning. Exchange the code on the backend. Keep the client credential and encrypted refresh token in a restricted secret manager. Handle revocation with reauthorization and alert the operator. Exclude callback URLs and token values from telemetry.
4. Build a MIME multipart message with plain and HTML alternatives, the fixed From identity, one validated recipient and an escaped subject. Encode it as base64url and submit the raw field to Gmail users.messages.send as me. See [Gmail sending guide](https://developers.google.com/workspace/gmail/api/guides/sending). Track the returned provider ID as accepted. Use delivery events or bounce processing for later status. Test with a controlled recipient and inspect headers and rendered content.

### SMTP fallback

If policy permits and OAuth is unavailable, enable two-step verification on the dedicated user, then create an [app password](https://support.google.com/accounts/answer/185833?hl=en) for the production worker. Some Workspace policies disable this option. Keep that policy intact and use OAuth in that case. Store the generated credential only in a backend secret manager. Configure a maintained SMTP client for smtp.gmail.com on port 465 with implicit TLS, or 587 with required STARTTLS and certificate verification. Use the full mailbox address for authentication. Never use the mailbox's normal password. Verify the envelope sender and From address. Revoke unused app passwords, rotate on incident or staff turnover, and expect revocation when the account password changes. See [Workspace SMTP settings](https://support.google.com/a/answer/176600).

### DNS at the authoritative provider for specxy.net

Inventory existing records and senders first. Preserve legitimate senders and avoid duplicate policies. These examples assume Google is the only sender and a monitored reporting mailbox has been created.

| TXT owner | Value or source |
| --- | --- |
| @ | `v=spf1 include:_spf.google.com ~all` for Google-only sending. Otherwise merge authorized senders into the existing single SPF record |
| google._domainkey | Exact public TXT value generated by Workspace for the chosen selector (google by default) |
| _dmarc | `v=DMARC1; p=none; rua=mailto:dmarc@specxy.net` for initial monitoring |

Use [Workspace SPF guidance](https://support.google.com/a/answer/33786). For [DKIM](https://support.google.com/a/answer/174124), go to Apps → Google Workspace → Gmail → Authenticate email, select specxy.net and generate a 2048-bit key where supported. Publish only the public record at the displayed selector, allow DNS to propagate and select Start authentication. Send to a separate domain and inspect Authentication-Results for SPF, DKIM and DMARC pass with alignment to specxy.net. Review aggregate reports for all legitimate sources before moving [DMARC](https://support.google.com/a/answer/2466580) to quarantine and then reject. Avoid weakening an existing enforcement policy.

### OTP lifecycle and delivery controls

- Generate six decimal digits using a cryptographically secure, unbiased random source. Preserve leading zeroes. Store only a keyed digest such as HMAC-SHA-256 over challenge ID, purpose, identity and code, with the secret held separately. Use constant-time comparison. Keep plaintext only for transient delivery. Redact request bodies and outbound MIME/SMTP traces in application, proxy, queue, crash and monitoring logs.
- Suggested initial policy matching the UI is five minutes to verify, 30 seconds between sends and five attempts per challenge. Apply rolling limits by account, purpose, device and IP across workers, including resends, plus a mailbox-wide budget. Use increasing cooldowns, return 429 with seconds and monitor abuse. Do not allow resends to reset aggregate limits.
- Atomically consume successful challenges, revoke replaced ones, and expire stale records. After reset verification issue a separate random one-use grant bound to that account, store its digest with a five-minute TTL, and consume it in the password update transaction. Revoke sessions, clear other recovery grants and notify the account owner. Use an established adaptive password hashing library. Return equivalent responses and timing for unknown addresses. See [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
- Use an outbox with deduplication for transactional messages. Store opaque job references, construct sensitive messages inside the worker, and stop retries after challenge expiry. Retry only transient failures with bounded backoff and jitter. Alert on authentication errors, quotas and persistent bounces. Validate that approval emails reflect committed decisions and that internal support notes never enqueue mail. Test wrong, expired and replayed codes, throttling, sender alignment and secret redaction before enabling real traffic.
