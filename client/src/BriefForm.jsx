import { useState } from 'react';
import { api } from './api.js';

const EMPTY = { event_type: 'Webinar', program: '', title: '', starts_at: '', audience: '', registration_goal: '', paid_budget: '' };

export default function BriefForm({ onCreated }) {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const field = (name, label, props = {}) => (
    <label>{label}
      <input value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} required {...props} />
    </label>
  );

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const { id } = await api('/planner/briefs', { method: 'POST', body: form });
      onCreated(id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section>
      <h2>New event brief</h2>
      <form className="grid" onSubmit={submit}>
        <label>Event type
          <select value={form.event_type} onChange={(e) => setForm({ ...form, event_type: e.target.value })}>
            {['Webinar', 'Open house', 'Information session', 'Campus visit'].map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        {field('program', 'Program', { placeholder: 'Online MBA', maxLength: 120 })}
        {field('title', 'Title', { placeholder: 'Online MBA Webinar', maxLength: 120 })}
        {field('starts_at', 'Date and time (campus time)', { type: 'datetime-local' })}
        {field('audience', 'Audience', { placeholder: 'Working professionals', maxLength: 120 })}
        {field('registration_goal', 'Registration goal', { type: 'number', min: 1 })}
        {field('paid_budget', 'Paid budget (USD)', { type: 'number', min: 0 })}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy}>{busy ? 'Creating...' : 'Get recommendations'}</button>
      </form>
    </section>
  );
}
