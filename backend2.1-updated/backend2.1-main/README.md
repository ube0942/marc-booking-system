# MARC Interior Design — Backend API

Express + MySQL (mysql2, raw SQL — no ORM) backend for the MARC
Interior Design Booking Management System.

## Setup

### Option A — Docker (fastest, no local MySQL/XAMPP needed)

```bash
docker compose up --build
```

Spins up MySQL and the backend together. On first run it automatically
waits for MySQL, creates the schema, and seeds `marc@gmail.com` /
`12345678` as the admin — API is up at http://localhost:5000 with
nothing else to configure. The compose file's default env values
(`JWT_SECRET`, DB password) are placeholders for local dev only — override
them in `docker-compose.yml` before deploying anywhere real.

### Option B — Manual

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create a MySQL database (e.g. via XAMPP/phpMyAdmin) and copy the env file:
   ```bash
   cp .env.example .env
   ```
   Fill in `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and set
   `JWT_SECRET` to a long random string (don't ship the default).

3. Create the schema:
   ```bash
   npm run db:migrate
   ```
   Safe to re-run anytime — it only creates tables/columns that don't
   already exist.

4. Seed an admin account:
   ```bash
   npm run db:seed
   ```
   Creates `marc@gmail.com` / `12345678` by default (override with
   `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` in `.env`). **Change this
   password after first login in production.**

5. Start the server:
   ```bash
   npm run dev     # nodemon, for local development
   npm start       # plain node, for production
   ```

## Auth model

Single `users` table, `role` column is `'client'` or `'admin'`. There's
no separate admin login endpoint — `/api/auth/login` returns the role
in the JWT and in the response body; the frontend checks it.

## File uploads

Multer saves into `uploads/<payments|portfolio|profiles>/`, created
automatically on first run. Served statically at `/uploads/...`.
5MB limit, jpg/jpeg/png/webp only.

## Testing

```bash
npm test
```

Runs a Jest unit-test suite under `tests/` covering every controller —
the database module is fully mocked, so none of this needs a real
MySQL connection:

- `auth.middleware.test.js` — token verification, admin-role gating
- `authController.test.js` — register validation/dupe-email, login,
  and a regression check that `role` is in the JWT + response
- `bookingController.test.js` — regression test for the `user_id`-trust
  bug fixed earlier
- `chatController.test.js`, `notificationController.test.js`,
  `conceptController.test.js`, `designController.test.js`,
  `inquiryController.test.js`, `scheduleController.test.js`,
  `portfolioController.test.js`, `paymentController.test.js`,
  `profileController.test.js`, `trackingController.test.js`,
  `homeController.test.js`, `landingController.test.js`,
  `reportController.test.js` — every controller in the codebase now
  has at least one test file

**Plus a second, different layer: `tests/integration/`.** Everything
above calls a controller function directly with a hand-built
`req`/`res` — it never actually exercises Express's real routing,
middleware order, or error handlers. These use `supertest` against the
real exported `app` (see `server.js`'s `require.main` guard) to catch
what unit tests structurally can't:

- `health.test.js` — the health-check endpoint and the 404 handler
- `authFlow.test.js` — a real register→login round trip producing an
  actually-verifiable JWT, plus the `verifyToken`/`requireAdmin` chain
  tested through real routing (no token → 401, client token on an
  admin route → 403, admin token → 200) — this is meaningfully
  different from unit-testing `requireAdmin` in isolation, since it
  confirms the middleware is actually *wired to the right routes*
- `errorHandling.test.js` — malformed JSON body → clean 400 (not
  Express's default HTML error page), an oversized request body, and
  the file-type-rejection bug fixed earlier — this last one specifically
  could only be caught here, since Multer's `fileFilter` runs before
  any controller function is ever called, so no unit test could
  exercise it
- `ownership.test.js` — the cross-tenant authorization fixes
  (tracking, notifications, scheduling), specifically re-verified
  through *real* routing rather than calling the controller function
  directly — this is what actually confirms `verifyToken` and the
  ownership checks are wired to the right routes, not just that the
  function behaves correctly in isolation

**This process already caught one real bug, not hypothetically —
while writing `profileController.test.js` I traced through Express's
actual routing behavior and found that `GET /api/profile/me` had been
silently 400ing this whole time.** `/me` is registered as its own
static route ahead of `/:id`, so Express never puts the literal string
`"me"` into `req.params.id` for that route — it's `undefined`. The old
code checked `req.params.id === "me"`, which could never be true, so
it always fell through to the wrong branch. Fixed to `req.params.id ??
req.user?.id`, which is correct for both routes. This is exactly the
kind of thing this test suite exists to catch.

**Two more caught in a later pass:** `updateBooking`,
`updateDesign`, and `portfolioController.updatePortfolio` all used to
overwrite every column with whatever was in the request body — even
`undefined` for fields the caller didn't include, which mysql2 sends
as `NULL`. The portfolio one was live and reachable: the admin edit
form doesn't send an image field at all unless a new file is picked,
so **every "just edit the title" save was silently deleting the
existing image.** All three now use `COALESCE` to preserve fields that
weren't provided, matching the pattern already used elsewhere
(`updateProfile`, `updateSchedule`, `updateTracking`). Also fixed: a
rejected file upload (wrong type) was returning 500 instead of 400 —
the custom error thrown in `fileFilter` had no `.status` for the
global error handler to read.

**A more serious round: three real cross-tenant authorization gaps.**
None of these needed a compromised account — just a logged-in client
and a guessable sequential integer id:

- `GET /api/tracking/:id` — any client could view **any other
  client's project progress** by trying different booking ids. This
  one's directly exploitable through the real client Track page, not
  just via a raw API call.
- `PUT /api/notifications/:id/read` and `DELETE /api/notifications/:id`
  — any client could mark or delete any other user's notifications.
- `POST /api/schedule` and `GET /api/schedule/booking/:bookingId` —
  any client could view another client's scheduled visit dates, or
  attach a schedule to a booking that wasn't theirs.

All three only required `verifyToken` (any logged-in user), not an
ownership check — `requireAdmin` wasn't the right fix either, since
these are legitimately client-facing endpoints. Each now verifies the
requester owns the resource, with an explicit bypass for admins.
`GET /api/concepts/booking/:bookingId` got the blunter fix
(`requireAdmin` instead of an ownership check) since nothing
client-facing calls it today.

**Honesty note:** these were written and manually traced against the
actual controller code, but never actually executed — there's no
network access in the environment they were written in, so `npm
install` could never run. Run `npm test` yourself before trusting them;
if something doesn't pass, it's a test bug to fix, not a sign the
underlying code is broken (or it might really have caught something —
that's the point of running it). For the same reason, `package-lock.json`
doesn't yet reflect the `jest`/`supertest` devDependencies added to
`package.json` — run `npm install` once (not `npm ci`) to reconcile it,
then future installs can use `npm ci` again.

A GitHub Actions workflow (`.github/workflows/backend-tests.yml`) runs
this suite on every push/PR to `main`.

## Known gaps

- Test coverage is narrow (auth middleware, one regression test, one
  calculation) — not close to comprehensive.
- Removed 6 completely unused dependencies (`sequelize`, `stripe`,
  `socket.io`, `bcryptjs`, `express-validator`, `uuid` — verified via
  grep, zero `require()` calls anywhere for any of them) and the
  entire `models/` folder (also zero references anywhere — the app
  queries the database directly in every controller, and the models
  didn't match the real schema anyway: no fields for notifications,
  schedules, or design concepts at all). Removing dependencies means
  `package-lock.json` has stale entries now too, on top of the `jest`
  addition already noted — same fix applies: `npm install`, not `npm
  ci`, until someone regenerates it.
- The admin Fleet map is a single hand-placed pin on a static Google
  Maps embed — real multi-client geolocation would need a proper
  mapping/geocoding integration (API key + billing decision).
- Avatar upload (`POST /api/profile/me/avatar`) is now implemented —
  previously the multer instance for it (`uploadProfile`) existed
  unused, and both the client Profile and admin Settings pages had
  camera buttons that just called `alert()`. Both are now wired to
  real upload → `users.avatar` → displayed on next load.

## Deploying

Set real values for every var in `.env.example` in your hosting
provider's environment settings — especially `JWT_SECRET`,
`CLIENT_ORIGIN` (must match the deployed frontend's exact origin, or
every request will fail CORS), and `NODE_ENV=production`. Run `npm run
db:migrate` and `npm run db:seed` once against the production database
before first use.

Point your hosting provider's health check at `GET /api/health` — it
actually pings the database, not just "is the process alive." The
`Dockerfile` also has a `HEALTHCHECK` directive hitting the same
endpoint (dependency-free — uses Node's built-in `http` module rather
than adding `curl` to the alpine image just for this), so `docker ps`
shows real health status, not just "container is running." A global
error handler now catches Multer upload errors (bad file type/size)
and malformed JSON bodies and returns clean JSON instead of Express's
default HTML error page with a stack trace — with `NODE_ENV=production`
set, error responses also stop including the raw error message.

`server.js` exports the Express `app` and only calls `.listen()` when
run directly (guarded by `require.main === module`) — this is what
lets `tests/integration/*.test.js` `require("../../server")` and hit
it with `supertest` without needing to bind a real port. See the
testing section above.
