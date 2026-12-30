export default function Plan({ data, busy, act }) {
  const { brief, options, totals } = data;
  const editable = brief.status === 'draft';
  const update = (id, body) => act(`/options/${id}`, { method: 'PATCH', body });
  const overBudget = totals.paid > Number(brief.paid_budget);

  return (
    <section>
      <h2>Campaign plan</h2>
      <div className="stats">
        <div><strong>{totals.registrations}</strong> estimated registrations of {totals.goal}
          <progress value={Math.min(totals.registrations, totals.goal)} max={totals.goal} /></div>
        <div className={overBudget ? 'over' : ''}><strong>${totals.paid}</strong> paid spend of ${Number(brief.paid_budget)}</div>
      </div>
      <div className="scroll">
        <table>
          <thead><tr><th>Use</th><th>Channel</th><th>Audience and reason</th><th>Budget (USD)</th><th>Est. registrations</th></tr></thead>
          <tbody>
            {options.map((o) => (
              <tr key={o.id}>
                <td><input type="checkbox" aria-label={`Use ${o.label}`} checked={o.selected} disabled={!editable || busy}
                  onChange={(e) => update(o.id, { selected: e.target.checked })} /></td>
                <td>{o.label}<br /><small>{o.paid ? 'Paid' : `Owned, up to $${o.maxBudget}`}</small></td>
                <td>{o.audience}<br /><small>{o.reason}</small></td>
                <td><input key={o.budget} type="number" min="0" aria-label={`Budget for ${o.label}`} defaultValue={o.budget} disabled={!editable}
                  onBlur={(e) => Number(e.target.value) !== o.budget && update(o.id, { budget: e.target.value })} /></td>
                <td>{Math.floor(o.budget / o.cost_per_registration)}<br /><small>at ${o.cost_per_registration} each</small></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editable && <button disabled={busy} onClick={() => act(`/briefs/${brief.id}/approve-plan`)}>{busy ? 'Working...' : 'Approve plan and create drafts'}</button>}
      {brief.status === 'drafting' && (
        <button className="secondary" disabled={busy}
          onClick={() => confirm('This discards all drafts and approvals. Continue?') && act(`/briefs/${brief.id}/reopen-plan`)}>
          Change plan
        </button>
      )}
    </section>
  );
}
