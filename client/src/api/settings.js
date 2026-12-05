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

// Locations tab (MF-30): → { campuses: [{ id, name, code, archived, buildings: [{ id, name,
// archived, rooms: [{ id, name, archived, itemCount }] }] }], lastChanged }, archived included.
export function getLocations(options) {
  return api.get('/admin/locations', options);
}

const LOCATION_PATHS = {
  campus: '/admin/campuses',
  building: '/admin/buildings',
  room: '/admin/rooms',
};

// Rename, Archive and Restore: kind is campus, building or room; changes { name, code? } or
// { archived } → the updated row.
export function updateLocation(kind, id, changes) {
  return api.patch(`${LOCATION_PATHS[kind]}/${id}`, changes);
}

// "Bulk add rooms": names is the pasted list, already split → { created, skipped }.
export function bulkAddRooms(buildingId, names) {
  return api.post('/admin/rooms/bulk', { buildingId, names });
}
