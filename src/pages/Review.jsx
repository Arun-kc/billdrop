import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, AlertTriangle, CheckCircle, Info } from 'lucide-react';
import { saveBill, checkDuplicate } from '../db/db';

const ConfidenceBadge = ({ score }) => {
  if (!score) return null;
  const colors = {
    High: '#10b981',
    Medium: '#f59e0b',
    Low: '#ef4444'
  };
  return (
    <span style={{ 
      fontSize: '11px', 
      padding: '2px 6px', 
      borderRadius: '4px', 
      background: colors[score] + '20', 
      color: colors[score],
      fontWeight: '600',
      marginLeft: '8px'
    }}>
      {score}
    </span>
  );
};

const Review = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { extractedData, imageObjUrl } = location.state || {};

  const [formData, setFormData] = useState({
    vendorName: '',
    billNumber: '',
    date: '',
    totalAmount: '',
    taxableAmount: '',
    cgst: '',
    sgst: '',
    igst: '',
    vendorGstin: ''
  });

  const [warnings, setWarnings] = useState([]);
  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (extractedData) {
      setFormData({
        vendorName: extractedData.vendorName?.value || '',
        billNumber: extractedData.billNumber?.value || '',
        date: extractedData.date?.value || '',
        totalAmount: extractedData.totalAmount?.value || '',
        taxableAmount: extractedData.taxableAmount?.value || '',
        cgst: extractedData.cgst?.value || '',
        sgst: extractedData.sgst?.value || '',
        igst: extractedData.igst?.value || '',
        vendorGstin: extractedData.vendorGstin?.value || ''
      });
    } else {
      navigate('/');
    }
  }, [extractedData, navigate]);

  useEffect(() => {
    runValidations(formData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData]);

  const runValidations = async (data) => {
    let newWarnings = [];

    // 1. Date Format Verification (YYYY-MM-DD or simple length check)
    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date) && !/^\d{2}\/\d{2}\/\d{4}$/.test(data.date)) {
      newWarnings.push("Date format seems unusual. Prefer YYYY-MM-DD or DD/MM/YYYY.");
    }

    // 2. Numeric Checks
    const total = parseFloat(data.totalAmount || 0);
    const taxable = parseFloat(data.taxableAmount || 0);
    const cgst = parseFloat(data.cgst || 0);
    const sgst = parseFloat(data.sgst || 0);
    const igst = parseFloat(data.igst || 0);

    if (isNaN(total)) newWarnings.push("Total Amount must be a valid number.");

    // 3. Tax Math Consistency (Allowing minor decimal overlaps)
    if (taxable > 0 && total > 0) {
      const calculatedTotal = taxable + cgst + sgst + igst;
      if (Math.abs(calculatedTotal - total) > 2) {
        newWarnings.push(`Tax math mismatch: Taxable + Taxes (₹${calculatedTotal.toFixed(2)}) doesn't match Total (₹${total.toFixed(2)}).`);
      }
    }

    // 4. GSTIN Format (2 digits, 10 chars, 1 digit, 1 char, 1 char)
    if (data.vendorGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(data.vendorGstin.toUpperCase())) {
      newWarnings.push("GSTIN format appears invalid.");
    }

    setWarnings(newWarnings);

    // Duplicate Check
    if (data.vendorName && data.billNumber && total > 0) {
      const isDupe = await checkDuplicate(data);
      setDuplicateWarning(Boolean(isDupe));
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveBill({
        ...formData,
        rawText: extractedData?.rawText || '',
        reviewStatus: 'completed'
      });
      navigate('/');
    } catch (error) {
      console.error(error);
      alert('Failed to save bill.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  if (!extractedData) return null;

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '90px' }}>
      <header className="screen-header glass-panel" style={{ zIndex: 100, marginBottom: '16px', borderRadius: '0 0 var(--border-radius) var(--border-radius)' }}>
        <button onClick={() => navigate(-1)} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
          <ArrowLeft size={24} />
        </button>
        <h1 className="screen-title" style={{ flex: 1, textAlign: 'center' }}>Review Data</h1>
        <div style={{ width: '40px' }} /> {/* Spacer */}
      </header>

      <div className="container" style={{ padding: '0 16px' }}>
        
        {imageObjUrl && (
          <div className="glass-panel" style={{ padding: '8px', marginBottom: '24px', textAlign: 'center', background: '#e2e8f0' }}>
             <img src={imageObjUrl} alt="Bill Crop" style={{ maxHeight: '150px', maxWidth: '100%', borderRadius: '8px', objectFit: 'contain' }} />
             <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>Bill Preview</p>
          </div>
        )}

        {(warnings.length > 0 || duplicateWarning) && (
          <div style={{ background: '#fef3c7', borderLeft: '4px solid #f59e0b', padding: '12px 16px', borderRadius: '4px', marginBottom: '24px' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', color: '#b45309', margin: '0 0 8px 0', fontSize: '14px' }}>
              <AlertTriangle size={16} style={{ marginRight: '8px' }} />
              Attention Needed
            </h4>
            <ul style={{ margin: 0, paddingLeft: '20px', color: '#92400e', fontSize: '13px' }}>
              {duplicateWarning && <li><strong>Possible Duplicate:</strong> A bill with vendor, bill number, date, and amount already exists.</li>}
              {warnings.map((w, i) => <li key={i} style={{ marginBottom: '4px' }}>{w}</li>)}
            </ul>
          </div>
        )}

        <div className="glass-panel" style={{ padding: '20px 16px' }}>
          
          <div className="form-group">
            <label className="form-label">Vendor Name <ConfidenceBadge score={extractedData.vendorName?.confidence} /></label>
            <input type="text" className="form-control" value={formData.vendorName} onChange={(e) => handleChange('vendorName', e.target.value)} />
          </div>

          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Bill Number <ConfidenceBadge score={extractedData.billNumber?.confidence} /></label>
              <input type="text" className="form-control" value={formData.billNumber} onChange={(e) => handleChange('billNumber', e.target.value)} />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Date <ConfidenceBadge score={extractedData.date?.confidence} /></label>
              <input type="text" className="form-control" value={formData.date} onChange={(e) => handleChange('date', e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Total Amount (₹) <ConfidenceBadge score={extractedData.totalAmount?.confidence} /></label>
            <input type="number" step="0.01" className="form-control" value={formData.totalAmount} onChange={(e) => handleChange('totalAmount', e.target.value)} style={{ fontWeight: '700', color: 'var(--primary-color)' }} />
          </div>

          <div style={{ borderTop: '1px dashed var(--border-color)', margin: '16px 0', paddingTop: '16px' }}>
            <h4 style={{ fontSize: '13px', textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: '12px' }}>Tax Breakup (Optional)</h4>
            
            <div className="form-group">
              <label className="form-label">Taxable Amount <ConfidenceBadge score={extractedData.taxableAmount?.confidence} /></label>
              <input type="number" step="0.01" className="form-control" value={formData.taxableAmount} onChange={(e) => handleChange('taxableAmount', e.target.value)} />
            </div>
            
            <div style={{ display: 'flex', gap: '8px' }}>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">CGST <ConfidenceBadge score={extractedData.cgst?.confidence} /></label>
                <input type="number" step="0.01" className="form-control" value={formData.cgst} onChange={(e) => handleChange('cgst', e.target.value)} />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">SGST <ConfidenceBadge score={extractedData.sgst?.confidence} /></label>
                <input type="number" step="0.01" className="form-control" value={formData.sgst} onChange={(e) => handleChange('sgst', e.target.value)} />
              </div>
              <div className="form-group" style={{ flex: 1 }}>
                <label className="form-label">IGST <ConfidenceBadge score={extractedData.igst?.confidence} /></label>
                <input type="number" step="0.01" className="form-control" value={formData.igst} onChange={(e) => handleChange('igst', e.target.value)} />
              </div>
            </div>

            <div className="form-group" style={{ marginTop: '8px' }}>
              <label className="form-label">Vendor GSTIN <ConfidenceBadge score={extractedData.vendorGstin?.confidence} /></label>
              <input type="text" className="form-control" value={formData.vendorGstin} onChange={(e) => handleChange('vendorGstin', e.target.value)} />
            </div>
          </div>
          
        </div>
      </div>

      <div className="glass-panel" style={{ 
        position: 'fixed', 
        bottom: 0, 
        left: 0, 
        right: 0, 
        padding: '16px', 
        display: 'flex', 
        justifyContent: 'center',
        borderTop: '1px solid var(--border-color)',
        borderRadius: '24px 24px 0 0',
        zIndex: 100
      }}>
        <button 
          onClick={handleSave} 
          className="btn btn-primary" 
          disabled={isSaving}
          style={{ width: '100%', maxWidth: '440px', padding: '16px', fontSize: '16px' }}
        >
          <Save size={20} />
          {isSaving ? 'Saving...' : 'Confirm & Save Bill'}
        </button>
      </div>

    </div>
  );
};

export default Review;
