import { runScheduled } from '../lib/email-report.mjs';

export default async () => runScheduled('daily');
export const config = { schedule: '30 13 * * 0-4' };
