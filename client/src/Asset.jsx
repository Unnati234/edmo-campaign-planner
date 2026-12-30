import { useState } from 'react';

const CONSENT = { name: 'consent', label: 'I agree to receive email from Connected University about this event and program.', type: 'consent', required: true };
// The database does not keep JSON key order, so the display order is set here.
const ORDER = ['title', 'subject', 'headline', 'headlines', 'subheadline', 'introText', 'primaryText', 'text', 'descriptions', 'body', 'post', 'bullets', 'fields', 'cta', 'submitLabel'];
const LABELS = { headlines: 'Headline', descriptions: 'Description', bullets: 'Bullet', cta: 'Button text', submitLabel: 'Submit button', introText: 'Intro text', primaryText: 'Primary text' };
const title = (key) => LABELS[key] ?? key[0].toUpperCase() + key.slice(1);

export default function Asset({ asset, name, locked, act }) {
  const [content, setContent] = useState(asset.content);
  const changed = JSON.stringify(content) !== JSON.stringify(asset.content);
  const set = (key, value) => setContent({ ...content, [key]: value });

  const text = (label, value, onChange) => (
    <label key={label}>{label} <small>{[...value].length} characters</small>
      <textarea rows={value.length > 90 ? 4 : 1} value={value} disabled={locked} onChange={(e) => onChange(e.target.value)} />
    </label>
  );

  return (
    <article>
      <h3>{name} <span className={`tag ${asset.status}`}>{asset.status}</span></h3>
      {Object.entries(content).sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(([key, value]) => {
        if (typeof value === 'string') return text(title(key), value, (v) => set(key, v));
        if (key === 'fields') {
          const change = (i, patch) => set(key, value.map((f, n) => (n === i ? { ...f, ...patch } : f)));
          return (
            <fieldset key={key} disabled={locked}>
              <legend>Form fields</legend>
              {value.map((f, i) => (
                <div className="row" key={f.name}>
                  <input aria-label={`Label for ${f.name}`} value={f.label} onChange={(e) => change(i, { label: e.target.value })} />
                  <label className="inline"><input type="checkbox" checked={f.required} onChange={(e) => change(i, { required: e.target.checked })} /> Required</label>
                  <button type="button" className="secondary" onClick={() => set(key, value.filter((_, n) => n !== i))}>Remove</button>
                </div>
              ))}
              {!value.some((f) => f.type === 'consent') && (
                <button type="button" className="secondary" onClick={() => set(key, [...value, CONSENT])}>Add email consent</button>
              )}
            </fieldset>
          );
        }
        return value.map((item, i) => text(`${title(key)} ${i + 1}`, item, (v) => set(key, value.map((x, n) => (n === i ? v : x)))));
      })}
      {asset.issues.length > 0 && <ul className="issues">{asset.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
      {!locked && (
        <div className="row">
          {changed
            ? <button onClick={() => act(`/assets/${asset.id}`, { method: 'PUT', body: { content } })}>Save changes</button>
            : <button disabled={asset.status === 'approved' || asset.issues.length > 0} onClick={() => act(`/assets/${asset.id}/approve`)}>Approve</button>}
          <button className="secondary" onClick={() => act(`/assets/${asset.id}/regenerate`)}>Regenerate</button>
        </div>
      )}
    </article>
  );
}
