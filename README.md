# Procurement Dashboards

Two dashboards in one app, procurement and maintenance, for tracking spending, savings and payments across a group of companies. Built to replace shared Excel workbooks.

> Portfolio demo. All companies, vendors and amounts are invented. The production version runs for a real organisation and is not public.

**Live demo: [procurement-dashboards-demo.netlify.app](https://procurement-dashboards-demo.netlify.app)** (pick a role to enter)

![Procurement overview](screenshots/overview.png)

## Features

- Totals, savings and unpaid balances per company, quarter, vendor and category.
- Records table with search, column filters, inline editing and attachments.
- Payments per record, including instalments, with the status worked out automatically.
- Excel reports that follow the filters on screen.
- Scheduled daily, weekly and monthly email reports with the Excel file attached.
- Change history, deleted records with restore, and admin, user and viewer roles.
- Live updates between users, light and dark themes, and a phone layout. Arabic, right to left.

## Stack

- **Frontend:** HTML, CSS and JavaScript, no framework or build step
- **Backend:** Supabase (Postgres with row-level security, Auth, Storage, Realtime)
- **Server:** Netlify Functions and Scheduled Functions
- **Reports:** ExcelJS, email through Resend

## Run the demo

```bash
npx http-server public -p 8080
```

Open `http://localhost:8080` for procurement and `/maintenance/` for maintenance. The demo runs in the browser on sample data, with no backend. Pick a role on the sign-in page to enter.

© 2026 Quiet0wl. All rights reserved.
