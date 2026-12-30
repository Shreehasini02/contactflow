# Contact-Flow

The React page requests a real Express status endpoint. Phase 2 adds a PostgreSQL schema and Prisma tooling. Account and form features are planned for later phases.

## Run locally

Open PowerShell in the project folder and run the following commands.

```powershell
Set-Location 'C:\Users\tallu\OneDrive\Desktop\full stack\contactflow'
npm install
npm run dev
```

Open the URL printed by Vite, normally http://localhost:5173. The page should show **API running**. Press Ctrl+C to stop both processes. The API is available at http://localhost:3000/api/status while the server runs.

```powershell
npm test
npm run build
```

The test checks the API response. The build creates the production client files in `client/dist`.

## Project structure

| Path | Purpose |
| --- | --- |
| `package.json` | Defines npm workspaces and shared commands. |
| `client/` | React page, Vite configuration and Tailwind CSS. |
| `server/` | Express application, startup file and API test. |
| `package-lock.json` | Records the dependency versions installed for this workspace. |

## Read the important code

### `server/src/app.js`

- `import express from 'express'` loads the web framework.
- `express()` creates the application.
- `app.get('/api/status', ...)` registers a handler for HTTP GET requests to that path.
- `response.json(...)` sends the service name and status as JSON.
- `export` lets the startup file and test reuse the same application.

### `server/src/index.js`

- `import { app }` loads the application.
- `process.env.PORT || 3000` selects the configured port or defaults to 3000.
- `app.listen(...)` starts accepting requests. The callback prints the local URL when startup finishes.

### `client/src/main.jsx`

- `useState` stores the text displayed for the API status.
- `useEffect` runs the request when the component mounts. The empty dependency array keeps it from running on every render.
- `axios.get('/api/status')` requests the endpoint. The success handler displays the returned status and the error handler displays an unavailable message.
- `createRoot(...).render(<App />)` mounts the React component into the HTML element named `root`.

### `client/vite.config.js`

- The React and Tailwind plugins enable their build integrations.
- The `proxy` setting forwards development requests beginning with `/api` to the local Express server.

## Phase 1 verification

The API test and client production build passed. A local request through the Vite proxy also returned the Express status JSON. The proxy targets port 3000, so changing the server port requires updating the Vite configuration too.

## Phase 2 database setup

Use a dedicated local PostgreSQL database. If you have not created one yet, the following command creates it and prompts for the PostgreSQL account password. Adjust the account name if yours differs.

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\createdb.exe' -h localhost -p 5432 -U postgres -W contact_flow
```

If `contact_flow` already exists, review its contents before using it. The initial migration creates tables and should be applied to a new, empty database.

From the project root, copy the example configuration once and open it for editing.

```powershell
Copy-Item server/.env.example server/.env
notepad server/.env
```

Replace `USER` and `PASSWORD` with your local PostgreSQL account details. URL-encode special characters in the password. Keep this file local.

```powershell
npm run db:validate -w server
npm run db:generate -w server
npm run db:check -w server
npm run db:migrate -w server
```

The check runs a read-only `SELECT 1`. The migration command applies the checked-in SQL to the configured database. Review the target database before running it.

### Database code explained

- `schema.prisma` defines the four models. `@id` marks a primary key, `@default(uuid())` generates an identifier, and `@unique` prevents duplicate values.
- `userId` connects forms and API keys to their owner. `formId` connects submissions to a form. `@relation` describes the foreign keys.
- `Json` stores the submitted fields. `@@index` adds indexes for owner or form queries ordered by creation time.
- `prisma.config.ts` supplies the connection URL to the Prisma CLI.
- `db.js` creates the PostgreSQL adapter and Prisma client. The application will use this client in later phases.
- `check-db.js` sends a read-only query and closes the connection when it finishes.

## Account interface preview

Run `npm run dev` and open the Vite URL. Use the **Log in** and **Register** buttons to switch screens. Account submission is disabled in this preview.

In `client/src/AccountPreview.jsx`, `mode` selects the login or registration preview. The notice explains that submission is unavailable. `main.jsx` supplies the service status and navigation callbacks. The media query in `client/src/styles.css` switches to a single-column layout on smaller screens.

## Forms management preview

Run `npm run dev`, open the Vite URL, and select **Explore workspace**, then **Forms**. Create, edit, deactivate, or remove a preview form. Forms are saved in the current tab's session storage when available and are never sent to the database.

In `client/src/FormsPreview.jsx`, `saveForm` reads the dialog fields and creates or edits an item in React state. The **Edit** button opens the dialog with the existing values. `updateFormDetails` preserves the form's active state. `toggleForm` updates the matching item. `deleteForm` removes the selected item after confirmation. `PreviewDialog` opens the browser's native dialog when it mounts. The styles in `client/src/styles.css` adapt the workspace for smaller screens.

## Submissions preview

Open **Explore forms preview**, then choose **Submissions** in the sidebar. Search the sample messages, filter by form, view details, delete a sample, or export the current results as CSV. Changes exist only until refresh.

`SubmissionsPreview.jsx` holds the screen and dialog controls. `submissionData.js` filters the sample list and formats CSV rows. `client/test/submissionData.test.js` checks filtering and CSV quoting. Run `npm test` to run the API and client tests.

## Dashboard summary preview

Open **Explore forms preview**, then select **Dashboard**. The cards show the number of locally created forms, active forms, and remaining sample submissions.

In `DashboardPreview.jsx`, `forms.length` counts forms. `filter` selects active forms before counting them. `submissions.length` counts the sample entries. These values update as you change the previews.

The dashboard also displays the three most recent sample submissions. `recentSubmissions` sorts a copy of the list by received time and limits the result. **View all** opens the submissions preview.

The activity chart uses Recharts to display counts for the last seven local calendar days. `dailySubmissionCounts` in `submissionData.js` groups the preview entries by date and includes days with zero entries. The chart also provides a screen-reader list of the counts. See the [Recharts ResponsiveContainer documentation](https://recharts.github.io/api/ResponsiveContainer/) for sizing details.

`DashboardPreview.jsx` uses React's `lazy` and `Suspense` to load `ActivityChart.jsx` when the dashboard displays the chart. The loading message appears while that separate bundle downloads.

## Landing hero

The app opens on the landing hero. **Explore workspace** opens the dashboard preview. **Account preview** and **Registration preview** open the corresponding account screens.

`LandingHero.jsx` renders the headline and buttons. Its `onNavigate` and `onAccount` callbacks tell `main.jsx` which screen to display. `landing.css` controls the responsive layout and illustration.

The **How it works** section uses an ordered list of three steps. Each item receives its title and description from the array in `LandingHero.jsx`.

The **Features** cards link to the Forms, Submissions, and Dashboard previews through the `onNavigate` callback.

The **Pricing** section presents proposed Individual and Team plans. Prices and plan details remain undecided. The button opens the workspace preview.

The landing footer uses in-page links to the Features, How it works, and Pricing headings. Its account button opens the login preview.

The landing page also includes an interactive form preview, generated HTML with a copy button, and an expandable FAQ. Field selections update the preview and markup locally. The HTML contains an endpoint placeholder and the preview sends no messages. The design ideas were informed by [Formspree](https://formspree.io/).

## Preview navigation

Preview screens have paths such as `/workspace/forms` and `/workspace/dashboard`. Browser Back and Forward navigate between screens. Refreshing resets sample submissions. Form previews persist in tab session storage when available. A production host needs an SPA fallback to serve `index.html` for these paths.

`previewRoutes.js` maps screen names to paths. `main.jsx` updates browser history during navigation and listens for `popstate` when history changes.

`previewStorage.js` reads and writes the form preview in session storage. If storage is unavailable, the Forms screen explains that changes will reset on refresh.

## Integration guide preview

Open the workspace and select **Integration guide**. The page displays JavaScript and HTML examples with separate **Copy code** buttons. Both contain a placeholder endpoint and cannot submit to Contact-Flow yet. The HTML form uses URL-encoded data and requires an endpoint that accepts that format.

In `IntegrationPreview.jsx`, `example` and `htmlExample` hold the displayed code. The reusable `CodeExample` component copies its `code` prop and updates the status message.

## Local status benchmark

Run the bounded benchmark from the project root.

```powershell
npm run benchmark:status -w server
```

The script starts an ephemeral local Express server, sends 100 requests with up to 5 concurrent workers, checks each response, and closes the server. It reports elapsed time, throughput, mean latency, and the 95th percentile.

One measured run on Windows with Node.js v24.19.0 produced 0 failures, 224.57 ms elapsed, 445.30 requests/second, 9.82 ms mean latency, and 32.07 ms p95 latency. Results vary by machine and run. The benchmark measures only `/api/status` in the same process and excludes database work and form submissions.

## Live submission benchmark (100 requests)

Run the bounded submission benchmark against the configured PostgreSQL database from the project root:

```powershell
npm run benchmark:submissions -w server
```

The script starts an ephemeral local Express server, creates a temporary benchmark user and active form in PostgreSQL, sends 100 real `POST /api/submit/:formId` JSON requests with 5 concurrent workers, verifies all 100 rows are stored in PostgreSQL, reports latency and throughput, and deletes the temporary user (cascading to the form and synthetic submissions) in a `finally` block so existing data stays untouched.

### Measured run (Neon PostgreSQL, `us-east-2`)

Measured on Windows with Node.js `v24.19.0`:

| Metric | Value |
| --- | --- |
| Endpoint | `POST /api/submit/:formId` |
| Total requests | 100 |
| Concurrency | 5 workers |
| Rows persisted in PostgreSQL | 100 |
| Failures | 0 |
| Total elapsed time | 11,079.83 ms (11.08 s) |
| Throughput | 9.03 requests/second |
| Min latency | 464.98 ms |
| Median (p50) latency | 475.07 ms |
| Mean latency | 538.90 ms |
| p95 latency | 538.42 ms |
| Max latency | 2,003.48 ms |

Why is latency higher than `/api/status`? Each submission performs validation plus two remote PostgreSQL queries (`form.findUnique` and `submission.create`) over the internet to Neon (`us-east-2`), and the max spike reflects initial connection-pool/TLS warmup. Hosting the Express API in the same cloud region as the database reduces this network round-trip latency significantly.

## Production deployment

Contact-Flow can be deployed as **one single service** (recommended): in production (`NODE_ENV=production`), Express serves both the `/api/*` backend and the built React frontend in `client/dist`, with SPA fallback for paths like `/workspace/dashboard`, `/workspace/forms`, `/account`, and `/register`. Because both live on the same origin, `HttpOnly` session cookies work without cross-domain cookie configuration.

### 1. Required environment variables

Set these in your host's environment variable settings (do **not** commit `.env`):

| Variable | Example / Purpose |
| --- | --- |
| `NODE_ENV` | `production` (enables `Secure` cookies and static frontend serving) |
| `DATABASE_URL` | Your Neon PostgreSQL connection string (prefer `sslmode=verify-full`) |
| `JWT_SECRET` | Long random secret (at least 32 characters) |
| `PORT` | Provided automatically by most hosts (defaults to `3000`) |

Generate a strong `JWT_SECRET` locally with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 2. Deploy on Render or Railway (single Node.js web service)

1. Push your repository to GitHub (confirm `server/.env` is ignored by `.gitignore`).
2. Create a new **Web Service** pointing to the repo root (choose the **Ohio / us-east-2** region if available so the API sits close to Neon).
3. Configure commands:
   - **Build command:** `npm install && npm run build:prod`
   - **Start command:** `npm run db:migrate -w server && npm start`
   - **Health check path:** `/api/status`
4. Add `NODE_ENV=production`, `DATABASE_URL`, and `JWT_SECRET`.
5. Deploy. Always use `prisma migrate deploy` (via `npm run db:migrate -w server`) in production — never `prisma migrate dev`.

### 3. Test production mode locally

```powershell
npm run build:prod
$env:NODE_ENV="production"
npm start
```

Open `http://localhost:3000` (note: browsers require HTTPS for `Secure` cookies outside `localhost`; Chromium treats `http://localhost` as secure for testing). When finished, clear the variable with `Remove-Item Env:NODE_ENV`.

### 4. Post-deploy verification checklist

- Visit `https://<your-domain>/api/status` → returns `{"service":"Contact-Flow","status":"running"}`.
- Register an account, refresh `/workspace/dashboard`, and confirm the session stays signed in.
- Create a form, open **Integration guide**, copy the live `/api/submit/<formId>` URL, and send a test submission.
- Confirm the submission appears on **Submissions** and **Dashboard**, test search and CSV export, and delete the test record.


