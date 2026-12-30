import { useState } from 'react';
import { api } from './api.js';

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('marketing@example.edu');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    try {
      onLogin(await api('/auth/login', { method: 'POST', body: { email, password } }));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h1>Connected University</h1>
      <form onSubmit={submit}>
        <label>Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p role="alert">{error}</p>}
        <button>Log in</button>
      </form>
    </main>
  );
}
