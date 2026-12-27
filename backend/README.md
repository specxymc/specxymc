# SpecxyMC Central API

Express 5 / TypeScript API for `https://api.specxy.net/api`. It stores account sessions as SHA-256 token hashes, uses MongoDB, enforces server-side permissions, and provides an outbound-only Paper bridge. API responses use the Admin contract's direct JSON shape and error objects.

## Local development

Requirements: Node.js 22+, npm, and Docker (or a MongoDB Atlas database).

1. Copy `.env.example` to `.env`. Set a random `OTP_HMAC_SECRET` of at least 32 characters and `MONGODB_URI`.
2. With Docker, run `docker compose up --build`; MongoDB and the API will listen on port 8080.
3. Without Docker, start MongoDB, then run `npm install`, `npm run dev`, `npm run typecheck`, `npm run lint`, and `npm test`.
4. Configure an initial owner and run `npm run seed:owner`. The script is safe to rerun and never overwrites an existing account's password.
5. Health check: `GET http://localhost:8080/api/health`.

The API uses `MAIL_PROVIDER=console` by default for local work. It prints only a masked recipient and acceptance marker; it never prints OTP values or message bodies. Console mail is rejected in production. To inspect an OTP in local tests, use test-only MongoDB fixtures rather than exposing a demo code from the API.

## Admin portal integration

Build the admin app with:

```env
VITE_USE_MOCK_API=false
VITE_API_URL=https://api.specxy.net/api
```

The browser must use HTTPS and send credentialed requests with `X-Requested-With: SpecxyAdmin`. Configure exact origins through `CORS_ORIGINS`; do not use `*`. Session cookies are host-only, HttpOnly, SameSite=Lax, and Secure in production.

## Google Workspace mail

Use the dedicated `support@specxy.net` Workspace mailbox as the visible sender. Prefer `MAIL_PROVIDER=gmail_oauth` with a server-side OAuth client and refresh token limited to the `gmail.send` scope. Alternatively use `MAIL_PROVIDER=smtp`, `smtp.gmail.com`, port 465 (implicit TLS) or 587 (STARTTLS), and a Workspace App Password. Store all credentials in the host's secret manager, not in source control or frontend build variables.

For domain delivery:

1. Confirm Workspace MX records and mailbox send-as identity.
2. Publish Google's SPF include in the existing single SPF record.
3. Enable Workspace DKIM using its generated selector and public key.
4. Begin DMARC at `p=none` with an aggregate-report mailbox, review authorized senders, then advance to quarantine/reject when aligned.
5. Send test mail and verify SPF, DKIM, and DMARC alignment in message headers.

Outbox jobs encrypt sensitive substitution data at rest, deduplicate notifications, retry transient provider failures with bounded backoff, stop OTP sends after challenge expiry, and audit final provider acceptance using a masked email address.

## Deploying `api.specxy.net`

1. Create a MongoDB Atlas database or managed MongoDB service with TLS, a least-privilege application user, network allowlisting, and automated backups. Standalone MongoDB is supported for local development; transaction-dependent workflows use conditional atomic updates.
2. Deploy the Docker image to Railway, Render, or a hardened VPS. Set `NODE_ENV=production`, `PORT`, `MONGODB_URI`, `OTP_HMAC_SECRET`, `CORS_ORIGINS`, trust proxy depth, and a production Gmail/SMTP provider's secrets in the platform secret store.
3. Set `CORS_ORIGINS=https://admin.specxy.net,https://store.specxy.net` (plus only additional trusted first-party origins). Leave `COOKIE_DOMAIN` empty to preserve host-only cookies.
4. Add `api.specxy.net` DNS at Cloudflare as a CNAME to the hosting provider's assigned hostname; enable TLS at the provider or use Cloudflare in a supported end-to-end TLS mode. Do not expose MongoDB or a game RCON port publicly.
5. Configure `MAP_HEALTH_URL` to the HTTPS health endpoint on `map.specxy.net`. Set Razorpay API and webhook credentials only when enabled; register `POST https://api.specxy.net/api/webhooks/razorpay`.
6. Deploy with health checks against `/api/health`, persistent logs with request/secret redaction, alerts for failed outbox delivery, and tested MongoDB backups. Run `npm run seed:owner` once from a secure administration environment.

Use `npm run invite:create` to create a one-use, 30-day staff-scoped invite. Copy its printed value directly to the intended applicant; only its hash is stored.

## Demo Minecraft server bridge

Create a realm in the Admin API, then run `npm run bridge:token -- <realmId>` from the backend folder. Copy the one-time token into the server's `plugins/SpecxyBridge/config.yml`; only the token hash is stored by the API. Install the plugin JAR built from [`minecraft-bridge/`](./minecraft-bridge/README.md), configure the API URL and realm token, and restart Paper.

The plugin makes outbound HTTPS heartbeat, event, polling, and acknowledgement calls. The backend leases commands; the plugin validates an explicit command-kind allowlist and validated Minecraft usernames before scheduling actions on the Paper main thread. Never expose RCON or send arbitrary console commands from a browser.

## API capabilities

The backend includes authentication and OTP recovery, sessions, role matrix and approvals, dashboard, players and punishments, products/coupons/orders, tickets/appeals, staff directory/contributions, announcements/changelogs/global messaging, realms/map health, audit logs, profile/links/email templates, signed Razorpay webhook handling, mail outbox, and bridge heartbeat/command/event routes.

Every mutating auth/admin request requires an allowlisted Origin when present and the custom request header. Auth/admin responses are `no-store`; all payloads are Zod-validated and errors are returned as `{ "code": "...", "message": "..." }` (with retry metadata for rate limits).
