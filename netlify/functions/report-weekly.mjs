import { runScheduled } from '../lib/email-report.mjs';

export default async () => runScheduled('weekly');
export const config = { schedule: '0 6 * * 0' };
