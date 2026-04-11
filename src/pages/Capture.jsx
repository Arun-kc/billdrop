import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, ArrowLeft, AlertCircle, RefreshCw } from 'lucide-react';
import { extractBillData } from '../services/OcrService';

// Maps error codes from the API to icons and suggested actions
const ERROR_META = {
  RATE_LIMIT:      { icon: '⏱️', action: 'Wait a few seconds, then try again.' },
  KEY_EXPIRED:     { icon: '🔑', action: 'Contact the app owner to renew the API key.' },
  AUTH_ERROR:      { icon: '🔐', action: 'The API key is invalid. Contact the app owner.' },
  MODEL_OVERLOADED:{ icon: '🌐', action: 'Gemini is busy. Try again in a few seconds.' },
  FILE_TOO_LARGE:  { icon: '📦', action: 'Use a lower-resolution photo or crop the bill tightly.' },
  PARSE_ERROR:     { icon: '🔍', action: 'Make sure the bill is flat, well-lit, and all text is visible.' },
  UNKNOWN:         { icon: '⚠️', action: 'Please try again or use a different image.' },
};

const Capture = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorState, setErrorState] = useState(null); // { message, code }

  const handleFileChange = async (e) => {
    let file = e.target.files[0];
    if (!file) return;

    // Reset input so the same file can be re-selected after an error
    e.target.value = '';

    // Normalise MIME type for live camera captures
    if (!file.type || /heic|heif/i.test(file.type)) {
      file = new File([file], file.name || 'capture.jpg', { type: 'image/jpeg' });
    }

    setErrorState(null);
    setIsProcessing(true);
    try {
      const { extractedData, imageBase64 } = await extractBillData(file);
      navigate('/review', { state: { extractedData, imageBase64 } });
    } catch (error) {
      console.error(error);
      // error.message was set by OcrService from the API's { error, code } JSON
      // Try to parse code out of it — format: "message" or we read from error.code
      const message = error.message || 'Failed to process image.';
      const code = error.code || 'UNKNOWN';
      setErrorState({ message, code });
      setIsProcessing(false);
    }
  };

  const triggerInput = () => {
    fileInputRef.current.click();
  };

  const retry = () => {
    setErrorState(null);
    fileInputRef.current.click();
  };

  // ── Processing spinner ──────────────────────────────────────────────────────
  if (isProcessing) {
    return (
      <div className="container animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div style={{ position: 'relative', width: '120px', height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
          <div style={{ position: 'absolute', width: '100%', height: '100%', borderRadius: '50%', border: '4px solid var(--border-color)', borderTopColor: 'var(--primary-color)', animation: 'spin 1.5s linear infinite' }} />
          <Camera size={40} style={{ color: 'var(--primary-color)' }} />
        </div>
        <h2 style={{ fontSize: '20px', marginBottom: '8px' }}>Analyzing Document…</h2>
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', fontSize: '14px' }}>
          Extracting vendor details, amounts,<br />and taxes smartly.
        </p>
        <style dangerouslySetInnerHTML={{ __html: `@keyframes spin { 100% { transform: rotate(360deg); } }` }} />
      </div>
    );
  }

  // ── Error state ─────────────────────────────────────────────────────────────
  if (errorState) {
    const meta = ERROR_META[errorState.code] || ERROR_META.UNKNOWN;
    return (
      <div className="animate-fade-in">
        <header className="screen-header">
          <button onClick={() => navigate(-1)} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
            <ArrowLeft size={24} />
          </button>
          <h1 className="screen-title" style={{ flex: 1, textAlign: 'center', marginRight: '40px' }}>Upload Bill</h1>
        </header>

        <div className="container" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '48px', gap: '20px' }}>
          {/* Error card */}
          <div className="glass-panel" style={{ width: '100%', padding: '28px 20px', textAlign: 'center', borderLeft: '4px solid #ef4444' }}>
            <div style={{ fontSize: '40px', marginBottom: '12px' }}>{meta.icon}</div>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#dc2626', marginBottom: '10px', lineHeight: 1.4 }}>
              {errorState.message}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {meta.action}
            </p>
          </div>

          {/* Actions */}
          <button
            onClick={retry}
            className="btn btn-primary"
            style={{ width: '100%', padding: '14px', fontSize: '15px' }}
          >
            <RefreshCw size={18} />
            Try Again
          </button>

          <button
            onClick={() => navigate(-1)}
            className="btn btn-outline"
            style={{ width: '100%', padding: '14px', fontSize: '15px' }}
          >
            Go Back
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>
    );
  }

  // ── Default upload UI ───────────────────────────────────────────────────────
  return (
    <div className="animate-fade-in">
      <header className="screen-header">
        <button onClick={() => navigate(-1)} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
          <ArrowLeft size={24} />
        </button>
        <h1 className="screen-title" style={{ flex: 1, textAlign: 'center', marginRight: '40px' }}>Upload Bill</h1>
      </header>

      <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingTop: '40px' }}>
        <div onClick={triggerInput} className="glass-panel" style={{
          cursor: 'pointer', border: '2px dashed var(--primary-color)',
          padding: '40px 20px', textAlign: 'center',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px'
        }}>
          <div style={{ background: 'rgba(79, 70, 229, 0.1)', padding: '16px', borderRadius: '50%' }}>
            <Camera size={48} style={{ color: 'var(--primary-color)' }} />
          </div>
          <div>
            <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>Take a Photo or Upload</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Supports JPG, PNG, PDF</p>
          </div>
        </div>

        {/* Photo tips — targeted at older/non-technical users */}
        <div className="glass-panel" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <p style={{ fontWeight: '700', fontSize: '13px', color: 'var(--text-secondary)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.5px' }}>📸 Tips for a clear photo</p>
          {[
            ['💡', 'Good lighting — near a window or turn on the lights'],
            ['🖐️', 'Rest your elbow on a table to keep the phone steady'],
            ['📄', 'Keep the full bill flat and in frame'],
            ['🔍', 'Hold for 2 seconds after tapping so the camera can focus'],
          ].map(([icon, tip]) => (
            <div key={tip} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
              <span style={{ fontSize: '16px', flexShrink: 0 }}>{icon}</span>
              <span style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{tip}</span>
            </div>
          ))}
        </div>

        {/* capture="environment" locks to the rear camera on mobile */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
};

export default Capture;
