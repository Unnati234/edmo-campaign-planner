import { useEffect, useState } from 'react';
import { api } from './api.js';
import BriefForm from './BriefForm.jsx';
import Campaign from './Campaign.jsx';

const idFromUrl = () => location.hash.match(/^#\/campaign\/(\d+)/)?.[1];

export default function Planner() {
  const [id, setId] = useState(idFromUrl);
  const [briefs, setBriefs] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const onChange = () => setId(idFromUrl());
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);

  useEffect(() => {
    if (!id) api('/planner/briefs').then(setBriefs).catch((e) => setError(e.message));
  }, [id]);

  if (id) return <Campaign key={id} id={id} />;
  return (
    <>
      <BriefForm onCreated={(newId) => { location.hash = `#/campaign/${newId}`; }} />
      <section>
        <h2>Your campaigns</h2>
        {error && <p role="alert">{error}</p>}
        {briefs?.length === 0 && <p>No campaigns yet. Create your first brief above.</p>}
        <ul>
          {briefs?.map((b) => (
            <li key={b.id}><a href={`#/campaign/${b.id}`}>{b.title}</a> <span className="tag">{b.status}</span></li>
          ))}
        </ul>
      </section>
    </>
  );
}
