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

// Categories tab: → { categories, brands, colours, lastChanged }, archived entries included,
// each with itemCount ("Items using it").
export function getAdminLists(options) {
  return api.get('/admin/lists', options);
}

const LIST_PATHS = {
  category: '/admin/categories',
  brand: '/admin/brands',
  colour: '/admin/colours',
};

// Edit, the Auto-approve switch, Archive and Restore: kind is category, brand or colour;
// changes { name?, code?, autoApprove? } or { archived } → the updated row.
export function updateListEntry(kind, id, changes) {
  return api.patch(`${LIST_PATHS[kind]}/${id}`, changes);
}
