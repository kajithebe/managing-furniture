// Settings → Loan rules (A1, admin only): the longest loan time, the reminder before the due
// time, the 24 h repeat of the "not yet returned" email and the moderator copy of those emails.
// The values live in the single Setting row (id 1); every change writes one AuditLog row.
import { prisma } from '../db.js';
import { lastChange, logChange } from './auditService.js';

// The choices on A1: "1, 2, 3, 4, 6, 8 hours; 24 hours" and "15, 30, 60 minutes".
export const LOAN_HOUR_OPTIONS = [1, 2, 3, 4, 6, 8, 24];
export const REMINDER_MINUTE_OPTIONS = [15, 30, 60];

const SETTING_ID = 1;
const LOAN_RULES_ACTION = 'loan_rules_change';

const LOAN_RULE_FIELDS = {
  maxLoanHours: true,
  reminderMinutes: true,
  repeatOverdueEmail: true,
  ccModeratorsOnOverdue: true,
};

// GET /api/admin/settings
// → { maxLoanHours, reminderMinutes, repeatOverdueEmail, ccModeratorsOnOverdue, lastChanged }
export async function getLoanRules() {
  const rules = await prisma.setting.findUniqueOrThrow({
    where: { id: SETTING_ID },
    select: LOAN_RULE_FIELDS,
  });
  // lastChanged: the newest loan rules change, or null before the first save (A1 then hides
  // the "Last changed by …" line).
  const lastChanged = await lastChange({ entity: 'Setting', action: LOAN_RULES_ACTION });
  return { ...rules, lastChanged };
}

// PUT /api/admin/settings: saves the four values and the AuditLog row in one transaction.
// Saving without any change writes nothing, so the history only lists real changes.
// → the same reply as GET.
export async function updateLoanRules(actorId, rules) {
  await prisma.$transaction(async (tx) => {
    const before = await tx.setting.findUniqueOrThrow({
      where: { id: SETTING_ID },
      select: LOAN_RULE_FIELDS,
    });
    const changed = Object.keys(LOAN_RULE_FIELDS).some((key) => rules[key] !== before[key]);
    if (!changed) {
      return;
    }
    const after = await tx.setting.update({
      where: { id: SETTING_ID },
      data: rules,
      select: LOAN_RULE_FIELDS,
    });
    await logChange(tx, {
      actorId,
      entity: 'Setting',
      entityId: SETTING_ID,
      action: LOAN_RULES_ACTION,
      before,
      after,
    });
  });
  return getLoanRules();
}
