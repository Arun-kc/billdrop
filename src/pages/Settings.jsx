import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, Building2, User, Receipt } from 'lucide-react';

const Settings = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState({
    businessName: '',
    ownerName: '',
    gstin: ''
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('billsnap_profile');
    if (stored) {
      setProfile(JSON.parse(stored));
    }
  }, []);

  const handleChange = (field, value) => {
    setProfile(prev => ({ ...prev, [field]: value }));
    setSaved(false);
  };

  const handleSave = () => {
    localStorage.setItem('billsnap_profile', JSON.stringify(profile));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '32px' }}>
      <header className="screen-header glass-panel" style={{ marginBottom: '16px', borderRadius: '0 0 var(--border-radius) var(--border-radius)' }}>
        <button onClick={() => navigate(-1)} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
          <ArrowLeft size={24} />
        </button>
        <h1 className="screen-title" style={{ flex: 1, textAlign: 'center' }}>Business Profile</h1>
        <div style={{ width: '40px' }} />
      </header>

      <div className="container" style={{ padding: '0 16px' }}>
        <div style={{ marginBottom: '24px', textAlign: 'center' }}>
          <Building2 size={48} color="var(--primary-color)" style={{ opacity: 0.8, marginBottom: '12px' }} />
          <h2 style={{ fontSize: '18px', margin: '0 0 8px 0' }}>Report Settings</h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
            This information will be printed at the top of your exported PDF reports.
          </p>
        </div>

        <div className="glass-panel" style={{ padding: '20px 16px' }}>
          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Building2 size={16} /> Business Name
            </label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="e.g. Sharma Hardware Store"
              value={profile.businessName} 
              onChange={(e) => handleChange('businessName', e.target.value)} 
            />
          </div>

          <div className="form-group" style={{ marginBottom: '20px' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={16} /> Owner Name (Optional)
            </label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="e.g. Ramesh Sharma"
              value={profile.ownerName} 
              onChange={(e) => handleChange('ownerName', e.target.value)} 
            />
          </div>

          <div className="form-group" style={{ marginBottom: '12px' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Receipt size={16} /> GSTIN (Optional)
            </label>
            <input 
              type="text" 
              className="form-control" 
              placeholder="e.g. 24XXXXX1234X1ZX"
              value={profile.gstin} 
              onChange={(e) => handleChange('gstin', e.target.value)} 
            />
          </div>
        </div>

        <button 
          onClick={handleSave} 
          className="btn btn-primary" 
          style={{ width: '100%', marginTop: '24px', padding: '16px', fontSize: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}
        >
          <Save size={20} />
          {saved ? 'Saved Successfully!' : 'Save Profile'}
        </button>
      </div>
    </div>
  );
};

export default Settings;
