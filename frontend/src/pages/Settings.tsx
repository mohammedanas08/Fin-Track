import { FormEvent, useState } from 'react';
import { applyTheme } from '../App';
import { clearAll, exportAll, importAll } from '../services/localDb';
import { localDate } from '../utils/dates';
import { saveFile } from '../utils/files';
import { ArrowLeft, Download, FileSpreadsheet, Trash2, Upload } from 'lucide-react';
import { Status } from '../components/ui';

const choices: Record<string, string[]> = {
  theme: ['system', 'light', 'dark'],
  dateFormat: ['DD-MM-YYYY', 'YYYY-MM-DD'],
  sort: ['Oldest first', 'Newest first'],
  period: ['This month', 'Last 4 days', 'Last 7 days', 'This week', 'Last month', 'This year'],
  weekStart: ['Monday', 'Sunday'],
  notifications: ['Enabled', 'Disabled'],
  print: ['Portrait', 'Landscape'],
};
const labels: Record<string, string> = {
  theme: 'Theme', dateFormat: 'Date format', sort: 'Report order', period: 'Report period',
  weekStart: 'Week starts on', notifications: 'Payment reminders', print: 'Print layout',
};

export function Settings() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  let prefs: Record<string, string> = {};
  try { prefs = JSON.parse(localStorage.getItem('fintrack-prefs') || '{}'); } catch { /* ignore */ }
  prefs.theme = localStorage.getItem('theme') || prefs.theme || 'system';

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true); setMessage('');
    try { await fn(); setMessage(done); } catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  }

  function savePrefs(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fields = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    localStorage.setItem('fintrack-name', fields.name.trim());
    delete fields.name;
    localStorage.setItem('fintrack-prefs', JSON.stringify(fields));
    localStorage.setItem('theme', fields.theme);
    applyTheme();
    setMessage('Preferences saved');
  }

  async function exportCsv() {
    const backup = await exportAll();
    const lines = ['Table,Record JSON'];
    for (const [table, rows] of Object.entries(backup.tables)) {
      for (const r of rows) lines.push(table + ',"' + JSON.stringify(r).replace(/"/g, '""') + '"');
    }
    await saveFile(`fintrack-records-${localDate()}.csv`, '﻿' + lines.join('\r\n'), 'text/csv');
  }

  async function restore(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const file = new FormData(e.currentTarget).get('file') as File;
    if (!file?.size) return;
    if (!confirm('Replace ALL data on this device with this backup? This cannot be undone.')) return;
    const form = e.currentTarget;
    await run(async () => { await importAll(JSON.parse(await file.text())); form.reset(); }, 'Backup restored');
  }

  async function wipe() {
    if (!confirm('Permanently delete all accounts, entries, budgets and records on this device?')) return;
    if (prompt('Type DELETE to confirm') !== 'DELETE') return;
    await run(clearAll, 'All financial records deleted');
  }

  return (
    <div className="screen">
      <header className="screen-head">
        <button className="icon-btn lg:hidden" aria-label="Back" onClick={() => history.back()}><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="screen-title flex-1">Settings &amp; backup</h1>
      </header>
      <Status message={message} />

      <h2 className="section-title mb-3">Preferences</h2>
      <form className="card form-grid" onSubmit={savePrefs}>
        <label className="field"><span>Your name (greeting and statements)</span><input className="input" name="name" maxLength={100} defaultValue={localStorage.getItem('fintrack-name') || ''} /></label>
        <div className="grid grid-cols-2 gap-3">
          {Object.entries(choices).map(([k, values]) => (
            <label key={k} className="field"><span>{labels[k]}</span><select className="input" name={k} defaultValue={prefs[k]}>{values.map(x => <option key={x} value={x}>{x[0].toUpperCase() + x.slice(1)}</option>)}</select></label>
          ))}
        </div>
        <p className="text-sm muted">Currency: Indian rupee (₹)</p>
        <button className="btn-primary">Save preferences</button>
      </form>

      <h2 className="section-title mt-7 mb-3">Backup</h2>
      <div className="card">
        <p className="text-sm muted">Everything is stored only on this phone. Uninstalling the app or clearing its data erases it, so keep a backup somewhere safe (Drive, email, PC).</p>
        <div className="grid grid-cols-2 gap-3 mt-4">
          <button className="btn-primary" disabled={busy} onClick={() => run(async () => saveFile(`fintrack-backup-${localDate()}.json`, JSON.stringify(await exportAll()), 'application/json'), 'Backup ready')}><Download className="w-4 h-4" />Save backup</button>
          <button className="btn-soft" disabled={busy} onClick={() => run(exportCsv, 'Export ready')}><FileSpreadsheet className="w-4 h-4" />Export CSV</button>
        </div>
      </div>

      <h2 className="section-title mt-7 mb-3">Restore</h2>
      <form className="card form-grid" onSubmit={restore}>
        <label className="field"><span>FinTrack backup file (.json)</span><input className="input py-2.5" type="file" name="file" required accept=".json,application/json" /></label>
        <button className="btn-soft" disabled={busy}><Upload className="w-4 h-4" />Restore backup</button>
      </form>

      <h2 className="section-title mt-7 mb-3">Danger zone</h2>
      <div className="card">
        <p className="text-sm muted mb-3">Permanently deletes every account, entry, budget and record on this phone.</p>
        <button className="btn-danger w-full" disabled={busy} onClick={wipe}><Trash2 className="w-4 h-4" />Delete all data</button>
      </div>
    </div>
  );
}
