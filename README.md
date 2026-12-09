# My Fast Food Backend & Admin Dashboard

The Express API is in the repository root. The standalone React, TypeScript, and
Tailwind admin dashboard is in `admin-dashboard/` and uses the deployed API by
default (`https://my-fast-food-backend.onrender.com`).

## Run the admin dashboard

```powershell
cd admin-dashboard
npm install
npm run dev
```

Sign in with the administrator account created through the API. The dashboard
uses the existing login, dashboard, products, sales, and expenses endpoints.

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

Local development proxies `/api` requests through Vite to the deployed backend
to avoid browser CORS restrictions. When deploying the dashboard, set the
backend's `FRONTEND_URL` environment variable to the dashboard's exact origin.