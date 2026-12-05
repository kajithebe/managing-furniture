// Admin routes, mounted at /api/admin. Admins only: moderators and students get 403,
// users without a session 401 (02 › Security › Access control).
import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { listAudit } from '../services/auditService.js';
import { codeSchemeSchema } from '../services/codeService.js';
import { getCodeScheme, previewScheme, saveCodeScheme } from '../services/codeSchemeService.js';
import { codeSchema, getAdminLists, nameSchema, updateEntry } from '../services/listService.js';
import {
  LOAN_HOUR_OPTIONS,
  REMINDER_MINUTE_OPTIONS,
  getLoanRules,
  updateLoanRules,
} from '../services/settingsService.js';
import {
  bulkAddRooms,
  getLocations,
  updateBuilding,
  updateRoom,
} from '../services/locationService.js';
import { USER_SORT_COLUMNS, createUser, listUsers, updateUser } from '../services/userService.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('ADMIN'));

// A2 filters: "Name or email", Role (All / User / Moderator / Admin),
// Status (All / Active / Deactivated), the sort arrows and paging (25 per page).
// z.object drops unknown fields.
const usersQuery = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['USER', 'MODERATOR', 'ADMIN']).optional(),
  status: z.enum(['ACTIVE', 'DEACTIVATED']).optional(),
  sort: z.enum(USER_SORT_COLUMNS).default('name'),
  order: z.enum(['asc', 'desc']).default('asc'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});

// GET /api/admin/users → { data, total, activeAdmins }
adminRouter.get('/users', async (req, res) => {
  res.json(await listUsers(usersQuery.parse(req.query)));
});

// P14 Add user: Email *, Name, Role (User by default). z.object drops unknown fields,
// so a client cannot set active, lastLoginAt …
const createUserBody = z.object({
  email: z.string().trim().toLowerCase().min(1).max(254),
  name: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => value || undefined),
  role: z.enum(['USER', 'MODERATOR', 'ADMIN']).default('USER'),
});

// POST /api/admin/users → 201 with the new row (same shape as the list)
adminRouter.post('/users', async (req, res) => {
  const body = createUserBody.parse(req.body ?? {});
  res.status(201).json(await createUser(req.user.id, body));
});

const idParams = z.object({ id: z.coerce.number().int().positive() });

// A2 panel: Role (P15 Change role) and Status (P16 Deactivate, Reactivate).
// At least one of them; unknown fields are dropped, so name and email cannot be changed here.
const updateUserBody = z
  .object({
    role: z.enum(['USER', 'MODERATOR', 'ADMIN']).optional(),
    active: z.boolean().optional(),
  })
  .refine((body) => body.role !== undefined || body.active !== undefined, {
    message: 'Send role or active',
  });

// PATCH /api/admin/users/:id → the updated row (same shape as the list)
adminRouter.patch('/users/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = updateUserBody.parse(req.body ?? {});
  res.json(await updateUser(req.user.id, id, changes));
});

// View history (A2): the AuditLog, optionally for one entity ("User") or one entry
// (entity + entityId), 25 per page, newest first.
const auditQuery = z
  .object({
    entity: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{1,30}$/)
      .optional(),
    entityId: z.coerce.number().int().positive().optional(),
    page: z.coerce.number().int().min(1).default(1),
  })
  .refine((query) => !query.entityId || query.entity, {
    message: 'entityId needs entity',
  });

// GET /api/admin/audit → { data, total }
adminRouter.get('/audit', async (req, res) => {
  res.json(await listAudit(auditQuery.parse(req.query)));
});

// Settings → Asset codes (A1). GET → { scheme, format, defaultScheme, lastChanged }
adminRouter.get('/code-scheme', async (req, res) => {
  res.json(await getCodeScheme());
});

// "Save format" (after the "Save new code format?" pop-up) and "Reset to default".
// Body: the scheme { segments, separator, numberLength }. Replies like GET.
// A format whose codes could be longer than 30 characters → 400 CODE_TOO_LONG.
adminRouter.put('/code-scheme', async (req, res) => {
  const scheme = codeSchemeSchema.parse(req.body ?? {});
  res.json(await saveCodeScheme(req.user.id, scheme));
});

// LIVE PREVIEW: called on every change in the builder (add, remove, reorder, separator,
// length). Body: a scheme, like PUT. → { sample, examples, tooLong, overLimit }
// Nothing is saved.
adminRouter.post('/code-scheme/preview', async (req, res) => {
  const scheme = codeSchemeSchema.parse(req.body ?? {});
  res.json(await previewScheme(scheme));
});

// A1 Loan rules: only the values the two dropdowns offer. All four fields are required,
// because the tab always saves the whole form; unknown fields (nextNumber, codeScheme …)
// are dropped, so they cannot be changed here.
function oneOf(options) {
  return z
    .number()
    .int()
    .refine((value) => options.includes(value), {
      message: `must be one of ${options.join(', ')}`,
    });
}

const loanRulesBody = z.object({
  maxLoanHours: oneOf(LOAN_HOUR_OPTIONS),
  reminderMinutes: oneOf(REMINDER_MINUTE_OPTIONS),
  repeatOverdueEmail: z.boolean(),
  ccModeratorsOnOverdue: z.boolean(),
});

// GET /api/admin/settings → the loan rules + lastChanged
adminRouter.get('/settings', async (req, res) => {
  res.json(await getLoanRules());
});

// PUT /api/admin/settings → the same reply as GET
adminRouter.put('/settings', async (req, res) => {
  const rules = loanRulesBody.parse(req.body ?? {});
  res.json(await updateLoanRules(req.user.id, rules));
});

// A1 Categories tab: categories, brands and colours with "Items using it"
// GET /api/admin/lists → { categories, brands, colours, lastChanged }
adminRouter.get('/lists', async (req, res) => {
  res.json(await getAdminLists());
});

// A1 Edit (rename, short code), the Auto-approve switch, Archive and restore.
// Archive is its own button, so `archived` is sent on its own. Unknown fields are dropped,
// so brands and colours ignore autoApprove.
const entryFields = {
  name: nameSchema.optional(),
  code: codeSchema.optional(),
  archived: z.boolean().optional(),
};

function entryChanges(fields) {
  return z
    .object(fields)
    .refine((body) => Object.keys(body).length > 0, { message: 'Send at least one change' })
    .refine((body) => body.archived === undefined || Object.keys(body).length === 1, {
      message: 'Send archived on its own',
    });
}

const categoryChanges = entryChanges({ ...entryFields, autoApprove: z.boolean().optional() });
const brandOrColourChanges = entryChanges(entryFields);

// PATCH /api/admin/categories/:id · /brands/:id · /colours/:id → the updated row
adminRouter.patch('/categories/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = categoryChanges.parse(req.body ?? {});
  res.json(await updateEntry('category', id, changes, req.user.id));
});

adminRouter.patch('/brands/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = brandOrColourChanges.parse(req.body ?? {});
  res.json(await updateEntry('brand', id, changes, req.user.id));
});

adminRouter.patch('/colours/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = brandOrColourChanges.parse(req.body ?? {});
  res.json(await updateEntry('colour', id, changes, req.user.id));
});

// A1 Locations tab: all campuses → buildings → rooms, archived ones included.
// GET /api/admin/locations → { campuses: [{ …, buildings: [{ …, rooms }] }], lastChanged }
adminRouter.get('/locations', async (req, res) => {
  res.json(await getLocations());
});

// Settings → Locations (A1, MF-30): rename, short code and archive a campus.
// Same body as brands and colours. A campus can be archived only when all its buildings are
// archived (409 LOCATION_IN_USE). A new short code is used only for the codes of new items.
const campusChanges = entryChanges(entryFields);

// PATCH /api/admin/campuses/:id → { id, name, code, archived, buildingCount }
adminRouter.patch('/campuses/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = campusChanges.parse(req.body ?? {});
  res.json(await updateEntry('campus', id, changes, req.user.id));
});

// Buildings and rooms have a name but no short code. Rename, or archive / restore on its own.
// A building can be archived only when all its rooms are archived, a room only when no item
// has it as home or current room and no open loan goes to it (409 LOCATION_IN_USE).
// Restoring under an archived campus or building → 409 PARENT_ARCHIVED.
const locationChanges = entryChanges({
  name: nameSchema.optional(),
  archived: z.boolean().optional(),
});

// PATCH /api/admin/buildings/:id → { id, name, campusId, archived, roomCount }
adminRouter.patch('/buildings/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = locationChanges.parse(req.body ?? {});
  res.json(await updateBuilding(id, changes, req.user.id));
});

// PATCH /api/admin/rooms/:id → { id, name, buildingId, archived, itemCount }
adminRouter.patch('/rooms/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const changes = locationChanges.parse(req.body ?? {});
  res.json(await updateRoom(id, changes, req.user.id));
});

// A1 "Bulk add rooms": the page splits the pasted list (lines or commas) into names.
// At most 200 rooms per call, the same limit as bulk add of items.
const bulkRoomsBody = z.object({
  buildingId: z.number().int().positive(),
  names: z
    .array(nameSchema)
    .min(1, 'Add at least one room')
    .max(200, 'At most 200 rooms at a time'),
});

// POST /api/admin/rooms/bulk → 201 { created: [{ id, name, buildingId }], skipped: [{ name, archived }] }
adminRouter.post('/rooms/bulk', async (req, res) => {
  const body = bulkRoomsBody.parse(req.body ?? {});
  res.status(201).json(await bulkAddRooms(body, req.user.id));
});
