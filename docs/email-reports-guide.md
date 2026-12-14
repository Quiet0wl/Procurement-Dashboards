# Scheduled email reports — setup guide

Each schedule sends **two separate emails**: one for procurement and one for maintenance. Each dashboard is decided on its own:

- **It has operations in the period** → the report email: the key numbers and the totals by company in its body, and the full Excel report attached. The Excel layout is the same as the site's export.
- **It has no operations in the period** → a "no operations" email to the same recipients: it says there are no operations and states the period (the day and date for the daily, the first and last date of the week for the weekly, the month and year for the monthly). It has no Excel file.

So two emails always go out. If procurement has operations and maintenance has none, procurement gets its report and maintenance gets its "no operations" email, and the other way round.

Both emails go to `REPORT_EMAIL_TO` from the sender `REPORT_EMAIL_FROM`. Each dashboard has its own optional CC list (`REPORT_EMAIL_CC_PROCUREMENT`, `REPORT_EMAIL_CC_MAINTENANCE`), and an optional extra CC list for its daily emails only (`REPORT_EMAIL_CC_DAILY_PROCUREMENT`, `REPORT_EMAIL_CC_DAILY_MAINTENANCE`). The company logo and the riyal symbol travel inside each email, so they show in Outlook without downloading pictures.

| Report | Riyadh time | Cron (UTC) | Period |
|---|---|---|---|
| Daily | Sun–Thu 4:30 PM | `30 13 * * 0-4` | That day |
| Weekly | Sunday 9:00 AM | `0 6 * * 0` | Previous week, Sunday → Saturday |
| Monthly | First working day of the month, 9:00 AM | `0 6 1-3 * *` + check in the function | Whole previous month |

All times are Asia/Riyadh (UTC+3 all year, so the UTC cron times never shift). Working days are Sunday to Thursday.

**Periods** (records are matched by their date):
- Daily: the same day, 00:00 to 11:59 PM.
- Weekly: the seven days that just ended, from the previous Sunday at 00:00 to Saturday at 11:59 PM; a week that crosses a month or year end is covered whole.
- Monthly: day 1 at 00:00 to the real last day of the previous month at 11:59 PM (in January it covers December of the year before).

**Monthly send day:**

| Day 1 of the month is | Sent on |
|---|---|
| Sunday–Thursday | Day 1 |
| Friday | Sunday, day 3 |
| Saturday | Sunday, day 2 |

The function runs at 9:00 AM on days 1, 2 and 3 of every month and sends only on the day in the table above; on the other two days it writes `not the first working day of the month — nothing sent` in its log and stops. So the report is sent exactly once a month. Pressing **Run now** on `report-monthly` on any other day also sends nothing.

Files:
- `netlify/functions/report-daily.mjs`, `report-weekly.mjs`, `report-monthly.mjs` — the schedules
- `netlify/lib/email-report.mjs` — loading, building and sending
- `netlify/lib/email-template.mjs` — email design and wording
- `netlify/lib/email-logo.mjs` — the logo embedded in each email
- `netlify/lib/email-sar.mjs` — the riyal symbol embedded in each email
- `public/js/reports/report-book.js` — the Excel layout, shared with the site export

## Setup

### 1. Create the Resend account
1. Sign up at https://resend.com.
2. Go to **API Keys → Create API key**.
3. Choose **Sending access**.
4. Copy the key (it starts with `re_`). Resend shows it only once.

### 2. Verify the sender
1. In Resend, go to **Domains → Add domain** and enter the domain you will send from.
2. Add the DNS records that Resend shows (SPF, DKIM and, if offered, DMARC) at your domain provider.
3. Wait until the domain shows **Verified**.
4. The sender address must use that domain. For example: `Nukhbawi Reports <reports@your-domain.com>`.

### 3. Set the environment variables on Netlify
In **Site configuration → Environment variables**, add the variables below. The first five are required; `ALLOWED_ORIGIN` is the site address for the admin-users function; the CC variables are optional. `.env.example` lists the same names with placeholder values; never put real values in files.

| Variable | Value |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL (the same value the admin-users function uses) |
| `SUPABASE_SECRET_KEY` | Supabase → Project Settings → API keys → secret key (`sb_secret_…`). Server only. |
| `ALLOWED_ORIGIN` | The site address allowed to call `/api/admin-users`, for example `https://your-site.netlify.app` |
| `RESEND_API_KEY` | The key from step 1 |
| `REPORT_EMAIL_TO` | Who receives the reports. Separate several addresses with commas. |
| `REPORT_EMAIL_TO` (note) | The same recipients get both the procurement and the maintenance emails. |
| `REPORT_EMAIL_FROM` | The verified sender from step 2, used for both dashboards. The name before the address is what the recipient sees as the sender, for example `Nukhbawi Reports <reports@your-domain.com>`. |
| `REPORT_EMAIL_CC_PROCUREMENT` | Optional. CC for the procurement emails only. Separate several addresses with commas. Empty or missing: no CC. |
| `REPORT_EMAIL_CC_MAINTENANCE` | Optional. CC for the maintenance emails only. Separate several addresses with commas. Empty or missing: no CC. |
| `REPORT_EMAIL_CC_DAILY_PROCUREMENT` | Optional. Extra CC for the procurement **daily** emails only (the daily report and the daily "no operations" email), added to `REPORT_EMAIL_CC_PROCUREMENT`. These addresses never receive the weekly or monthly emails. Separate several addresses with commas. An address that is in both lists is used once. Empty or missing: nothing changes. |
| `REPORT_EMAIL_CC_DAILY_MAINTENANCE` | Optional. The same for the maintenance **daily** emails only, added to `REPORT_EMAIL_CC_MAINTENANCE`. |

The two normal CC lists apply to every email of that dashboard: daily, weekly and monthly, reports and "no operations" emails alike. The two `CC_DAILY` lists apply to the daily emails only.

After saving the variables, redeploy the site. Netlify picks up the schedules from each function's `config.schedule`.

### 4. Test one email manually
1. In Netlify, go to **Logs & metrics → Functions**.
2. Open `report-daily` and press **Run now**. The function sends today's two emails (procurement and maintenance).
3. Check the function log for `sent [...]` and check the mailbox. A dashboard with no operations today gets the "no operations" email, without an Excel file.
4. To check the content without sending anything, run this locally:

```bash
npm install
npm run email-preview
```

Then open `email-preview/index.html`. It shows the daily, weekly and monthly reports with their Excel files, and the three "no operations" emails, built from the invented demo data.

### 5. Database
The reports read each record's payments, so `database/upgrade.sql` must have been run once in **Supabase → SQL Editor**.
