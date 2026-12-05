import { useEffect, useState } from 'react';
import { getLoanRules, saveLoanRules } from '../../api/settings.js';
import Card from '../../components/ui/Card.jsx';
import LoadError from '../../components/ui/LoadError.jsx';
import Select from '../../components/ui/Select.jsx';
import Toast from '../../components/ui/Toast.jsx';
import Toggle from '../../components/ui/Toggle.jsx';
import SettingsFooter from './SettingsFooter.jsx';

// The choices on A1; the server accepts only these values.
const HOUR_OPTIONS = [1, 2, 3, 4, 6, 8, 24].map((hours) => ({
  value: String(hours),
  label: hours === 1 ? '1 hour' : `${hours} hours`,
}));
const MINUTE_OPTIONS = [15, 30, 60].map((minutes) => ({
  value: String(minutes),
  label: `${minutes} minutes`,
}));

const FIELDS = ['maxLoanHours', 'reminderMinutes', 'repeatOverdueEmail', 'ccModeratorsOnOverdue'];

// The four form values from a server reply (without lastChanged).
function formValues(rules) {
  return Object.fromEntries(FIELDS.map((field) => [field, rules[field]]));
}

// /admin/settings/rules – A1 Loan rules: longest loan time, reminder before the due time,
// the 24 h repeat of the "not yet returned" email and the copy of those emails to moderators.
// SettingsPage shows the heading and the tabs above it.
export default function LoanRulesTab() {
  const [saved, setSaved] = useState(null); // the last reply from the server
  const [form, setForm] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadKey, setLoadKey] = useState(0); // a new value loads the rules again (Try again)
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    getLoanRules({ signal: controller.signal })
      .then((rules) => {
        setSaved(rules);
        setForm(formValues(rules));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setLoadFailed(true);
      });
    return () => controller.abort();
  }, [loadKey]);

  function retry() {
    setLoadFailed(false);
    setLoadKey((current) => current + 1);
  }

  function change(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
    setError('');
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const rules = await saveLoanRules(form);
      setSaved(rules);
      setForm(formValues(rules));
      setToast('Loan rules saved');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  if (loadFailed) {
    return (
      <LoadError
        message="Couldn't load the loan rules. Try again."
        text="We couldn't load the loan rules."
        onRetry={retry}
      />
    );
  }

  if (!form) {
    return <p className="text-sm text-muted">Loading…</p>;
  }

  const changed = FIELDS.some((field) => form[field] !== saved[field]);

  return (
    <>
      <Card>
        <h2 className="text-base font-semibold text-ink">Loan rules</h2>

        <div className="mt-4 grid grid-cols-2 gap-6">
          <Select
            id="max-loan-hours"
            label="Longest loan time"
            hint="1, 2, 3, 4, 6, 8, 24 hours"
            placeholder={null}
            options={HOUR_OPTIONS}
            value={String(form.maxLoanHours)}
            onChange={(event) => change('maxLoanHours', Number(event.target.value))}
          />
          <Select
            id="reminder-minutes"
            label="Reminder before due time"
            hint="15, 30, 60 minutes"
            placeholder={null}
            options={MINUTE_OPTIONS}
            value={String(form.reminderMinutes)}
            onChange={(event) => change('reminderMinutes', Number(event.target.value))}
          />
        </div>

        <Toggle
          id="repeat-overdue-email"
          className="mt-4"
          label="Repeat the 'not yet returned' email every 24 hours"
          checked={form.repeatOverdueEmail}
          onChange={(value) => change('repeatOverdueEmail', value)}
        />
        <Toggle
          id="cc-moderators"
          label="Send a copy of 'not yet returned' emails to moderators"
          checked={form.ccModeratorsOnOverdue}
          onChange={(value) => change('ccModeratorsOnOverdue', value)}
        />
      </Card>

      {error && (
        <p role="alert" className="mt-4 rounded-card bg-danger-bg px-4 py-3 text-sm text-danger">
          ! {error}
        </p>
      )}

      <SettingsFooter
        lastChanged={saved.lastChanged}
        canSave={changed && !saving}
        saving={saving}
        onSave={handleSave}
      />

      <Toast className="mt-4" message={toast} onDismiss={() => setToast('')} />
    </>
  );
}
