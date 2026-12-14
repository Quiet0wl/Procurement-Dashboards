import { runScheduled, isMonthlySendDay } from '../lib/email-report.mjs';

export default async () => {
  if(!isMonthlySendDay()){
    console.log('[report-monthly] not the first working day of the month — nothing sent');
    return new Response(JSON.stringify({ ok: true, kind: 'monthly', skipped: true }), { headers: { 'Content-Type': 'application/json' } });
  }
  return runScheduled('monthly');
};
export const config = { schedule: '0 6 1-3 * *' };
