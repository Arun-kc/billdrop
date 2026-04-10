import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';

export default function Login({ setAuth }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = (e) => {
    e.preventDefault();
    // Use an environment variable or default to 1234
    const correctPin = import.meta.env.VITE_APP_PIN || '1234';
    
    if (pin === correctPin) {
      localStorage.setItem('isAuthenticated', 'true');
      setAuth(true);
      navigate('/');
    } else {
      setError('Incorrect PIN. Please try again.');
      setPin('');
    }
  };

  return (
    <div className="capture-container">
      <header className="capture-header">
        <h1>Welcome to BillSnap</h1>
      </header>

      <div className="capture-content" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ padding: '2rem', background: 'var(--surface-color)', borderRadius: 'var(--border-radius)', boxShadow: 'var(--shadow)', width: '100%', maxWidth: '320px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
          <Lock size={48} color="var(--primary-color)" style={{ marginBottom: '1rem' }} />
          <h2 style={{ margin: 0, color: 'var(--text-color)' }}>Enter PIN</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)', textAlign: 'center', fontSize: '0.9rem' }}>Please enter your 4-digit PIN to access your bills.</p>

          <form onSubmit={handleLogin} style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
            <input 
              type="password" 
              inputMode="numeric"
              pattern="[0-9]*"
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="••••"
              style={{
                width: '100%',
                padding: '1rem',
                fontSize: '1.5rem',
                textAlign: 'center',
                letterSpacing: '0.5rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-color)',
                color: 'var(--text-color)'
              }}
              autoFocus
            />
            {error && <div className="validation-warning">{error}</div>}
            
            <button type="submit" className="btn btn-primary" style={{ marginTop: '0.5rem' }}>
              Unlock App
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
