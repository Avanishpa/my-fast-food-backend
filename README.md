# My Fast Food Backend & Admin Dashboard

The Express API is in the repository root. The standalone React, TypeScript, and
Tailwind admin dashboard is in `admin-dashboard/`. The backend serves the
production dashboard at `/` and continues to provide the API under `/api`.

## Run locally

```powershell
# Start the API (it connects to the database configured in the root .env)
npm install
npm run dev
```

In another terminal:

```powershell
cd admin-dashboard
npm install
npm run dev
```

The local dashboard proxies API requests to `http://localhost:5000`. Create the
administrator once through the API's `/api/auth/setup` endpoint; its password
is stored as a bcrypt hash in the `users` table. Sign in with that database
account. Login checks the submitted email and password against that table.
The dashboard uses the existing login, dashboard, products, sales, and expenses
endpoints.

Products, sales, and expenses support `.xlsx` imports. Each import dialog has
an Excel template with the required column names. Sales rows require an
existing `product_id` (or a matching `product_name`) and available stock; each
row is recorded as one sale. Common headings such as `Product Name` and `Qty`
are also recognized.
The Reports page can export the selected daily, weekly, monthly, or yearly
report as an Excel workbook or PDF.

To connect to a different API, set `VITE_API_URL` in `admin-dashboard/.env.local`.
For example:

```env
VITE_API_URL=http://localhost:5000
```

When deploying the dashboard, set the backend's `FRONTEND_URL` environment
variable to the dashboard's exact origin only if hosting the dashboard
separately. To serve it from the same Render service and domain, set the Render
build command to `npm install && npm run build` and the start command to
`npm start`. The backend's `/health` endpoint remains available for health
checks; open the service root URL to reach the admin login.