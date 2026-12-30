import { useEffect, useState } from 'react';
import { api } from './api.js';
import Login from './Login.jsx';
import Planner from './Planner.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Keeps the user logged in after a page reload.
  useEffect(() => {
    api('/auth/me').then(setUser).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <main>Loading...</main>;
  if (!user) return <Login onLogin={setUser} />;

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' });
    location.hash = '';
    setUser(null);
  };

  return (
    <main>
      <header>
        <h1><a href="#">Campaign Planner</a></h1>
        <span>{user.name} ({user.role})</span>
        <button className="secondary" onClick={logout}>Log out</button>
      </header>
      {user.role === 'marketing'
        ? <Planner />
        : <section><h2>No access</h2><p>Your role does not have access to the campaign planner.</p></section>}
    </main>
  );
}
