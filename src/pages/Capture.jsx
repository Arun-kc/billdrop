import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Image, ArrowLeft, Loader2 } from 'lucide-react';
import { extractBillData } from '../services/OcrService';

const Capture = () => {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFileChange = async (e) => {
    let file = e.target.files[0];
    if (!file) return;

    // Live camera captures on mobile can return a file with a missing or incorrect
    // MIME type (e.g. empty string on Android, or 'image/heic' on iOS).
    // Normalise: if type is absent or HEIC/HEIF, treat as jpeg.
    if (!file.type || /heic|heif/i.test(file.type)) {
      file = new File([file], file.name || 'capture.jpg', { type: 'image/jpeg' });
    }

    setIsProcessing(true);
    try {
      // Convert file to a local object URL for preview in review screen
      const imageObjUrl = URL.createObjectURL(file);
      
      const result = await extractBillData(file);
      navigate('/review', { state: { extractedData: result, imageObjUrl } });
    } catch (error) {
      console.error(error);
      alert('Failed to process image.');
      setIsProcessing(false);
    }
  };

  const triggerInput = () => {
    fileInputRef.current.click();
  };

  if (isProcessing) {
    return (
      <div className="container animate-fade-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div style={{ position: 'relative', width: '120px', height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '24px' }}>
          <div style={{ position: 'absolute', width: '100%', height: '100%', borderRadius: '50%', border: '4px solid var(--border-color)', borderTopColor: 'var(--primary-color)', animation: 'spin 1.5s linear infinite' }}></div>
          <Camera size={40} className="animate-pulse" style={{ color: 'var(--primary-color)' }} />
        </div>
        <h2 style={{ fontSize: '20px', marginBottom: '8px' }}>Analyzing Document...</h2>
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', fontSize: '14px' }}>Extracting vendor details, amounts,<br/>and taxes smartly.</p>
        <style dangerouslySetInnerHTML={{__html: `
          @keyframes spin { 100% { transform: rotate(360deg); } }
        `}} />
      </div>
    );
  }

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
          cursor: 'pointer', 
          border: '2px dashed var(--primary-color)', 
          padding: '40px 20px', 
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px'
        }}>
          <div style={{ background: 'rgba(79, 70, 229, 0.1)', padding: '16px', borderRadius: '50%' }}>
            <Camera size={48} style={{ color: 'var(--primary-color)' }} />
          </div>
          <div>
            <h3 style={{ fontSize: '18px', marginBottom: '8px' }}>Take a Photo or Upload</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>Supports JPG, PNG, PDF</p>
          </div>
        </div>

        <input 
          ref={fileInputRef}
          type="file" 
          accept="image/*,application/pdf" 
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        
        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px', padding: '0 20px' }}>
          For best results, make sure the bill is flat, well-lit, and all text is readable.
        </p>
      </div>
    </div>
  );
};

export default Capture;
