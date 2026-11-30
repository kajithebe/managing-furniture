// Settings API for admins (MF-25): GET and PUT /api/admin/settings (Loan rules tab, A1).
import { api } from './client.js';

// → { maxLoanHours, reminderMinutes, repeatOverdueEmail, ccModeratorsOnOverdue, lastChanged }
export function getLoanRules(options) {
  return api.get('/admin/settings', options);
}

// All four values → the same reply as getLoanRules.
export function saveLoanRules(rules) {
  return api.put('/admin/settings', rules);
}
