import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import Plan from './Plan.jsx';
import Asset from './Asset.jsx';

export default function Campaign({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const load = useCallback(() => api(`/planner/briefs/${id}`).then(setData), [id]);
  useEffect(() => { load().catch((e) => setError(e.message)); }, [load]);

  // Runs one server action, then reloads so the screen matches the database.
  async function act(path, options) {
    setError('');
    setBusy(true);
    try {
      await api(`/planner${path}`, { method: 'POST', ...options });
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    } finally {
      await load().catch(() => {});
      setBusy(false);
    }
  }

  if (!data) return <p role={error ? 'alert' : 'status'}>{error || 'Loading...'}</p>;
  const { brief, assets, launch, audit } = data;
  const approved = assets.filter((a) => a.status === 'approved').length;
  const ready = assets.length > 0 && approved === assets.length;
  const name = (a) => (a.channel ? `${data.options.find((o) => o.channel === a.channel)?.label} ad`
    : a.kind === 'form' ? 'Registration form' : 'Landing page');

  return (
    <>
      <p><a href="#">Back to all campaigns</a></p>
      <h2>{brief.title} <span className="tag">{brief.status}</span></h2>
      <p>{brief.event_type} for {brief.program}, {brief.starts_at.replace('T', ' at ')}. Audience: {brief.audience}.</p>
      {error && <p role="alert" className="banner">{error}</p>}

      <Plan data={data} busy={busy} act={act} />

      {assets.length > 0 && (
        <section>
          <h2>Drafts <span className="tag">{approved} of {assets.length} approved</span></h2>
          <p>Text generator: {data.generator}</p>
          {assets.map((a) => (
            <Asset key={`${a.id}-${JSON.stringify(a.content)}`} asset={a} name={name(a)}
              locked={brief.status !== 'drafting' || busy} act={act} />
          ))}
        </section>
      )}

      {brief.status === 'drafting' && (
        <section>
          <h2>Launch</h2>
          {!ready && <p>Approve every asset to enable launch.</p>}
          {!confirming && <button disabled={!ready || busy} onClick={() => setConfirming(true)}>Launch campaigns</button>}
          {confirming && (
            <div className="banner">
              <p>Launch {assets.length} assets? This is a simulation and cannot be undone.</p>
              <button disabled={busy} onClick={async () => { await act(`/briefs/${id}/launch`, { body: { confirm: true } }); setConfirming(false); }}>Confirm launch</button>{' '}
              <button className="secondary" onClick={() => setConfirming(false)}>Cancel</button>
            </div>
          )}
        </section>
      )}

      {launch && (
        <section className="success">
          <h2>Live (simulated)</h2>
          <ul>{assets.map((a) => <li key={a.id}>{name(a)}</li>)}</ul>
        </section>
      )}

      <section>
        <h2>Audit log</h2>
        <table>
          <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Item</th></tr></thead>
          <tbody>
            {audit.map((row) => (
              <tr key={row.id}>
                <td>{new Date(row.created_at).toLocaleString()}</td>
                <td>{row.user_name}</td>
                <td>{row.action}</td>
                <td>{row.details.asset ?? row.details.channel ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
