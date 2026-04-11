import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, AlertTriangle, RotateCcw, Tag, ChevronDown, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { saveBill, checkDuplicate, CATEGORIES } from '../db/db';

const ConfidenceIcon = ({ score }) => {
  if (!score) return null;
  if (score === 'High') return <CheckCircle2 size={14} color="#10b981" style={{ marginLeft: '6px' }} />;
  if (score === 'Medium') return <AlertCircle size={14} color="#f59e0b" style={{ marginLeft: '6px' }} />;
  return <AlertTriangle size={14} color="#ef4444" style={{ marginLeft: '6px' }} />;
};

const DOC_TYPE_STYLES = {
  'Credit Note': { bg: '#fef2f2', border: '#fca5a5', text: '#dc2626', label: '↩ Credit Note' },
  'Debit Note':  { bg: '#fff7ed', border: '#fdba74', text: '#ea580c', label: '↗ Debit Note' },
  'Tax Invoice': { bg: '#f0fdf4', border: '#86efac', text: '#16a34a', label: '✓ Tax Invoice' },
  'Receipt':     { bg: '#f0f9ff', border: '#7dd3fc', text: '#0284c7', label: '🧾 Receipt' },
  'Other':       { bg: '#f8fafc', border: '#cbd5e1', text: '#64748b', label: 'Document' },
};

const Review = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { extractedData, imageBase64 } = location.state || {};

  const [formData, setFormData] = useState({
    documentType: 'Tax Invoice',
    vendorName: '',
    billNumber: '',
    linkedInvoiceNumber: '',
    date: '',
    totalAmount: '',
    taxableAmount: '',
    cgst: '',
    sgst: '',
    igst: '',
    vendorGstin: '',
    taxSlab: '',
    tags: [],
    dueDate: '',
    paymentStatus: 'unpaid'
  });

  const [warnings, setWarnings] = useState([]);
  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // UI state for simplified layout
  const [showTaxDetails, setShowTaxDetails] = useState(false);
  const [showTags, setShowTags] = useState(false);

  useEffect(() => {
    if (extractedData) {
      setFormData(prev => ({
        ...prev,
        documentType: extractedData.documentType?.value || 'Tax Invoice',
        vendorName: extractedData.vendorName?.value || '',
        billNumber: extractedData.billNumber?.value || '',
        linkedInvoiceNumber: extractedData.linkedInvoiceNumber?.value || '',
        date: extractedData.date?.value || '',
        totalAmount: extractedData.totalAmount?.value || '',
        taxableAmount: extractedData.taxableAmount?.value || '',
        cgst: extractedData.cgst?.value || '',
        sgst: extractedData.sgst?.value || '',
        igst: extractedData.igst?.value || '',
        vendorGstin: extractedData.vendorGstin?.value || '',
        taxSlab: extractedData.taxSlab?.value || '',
      }));
    } else {
      navigate('/');
    }
  }, [extractedData, navigate]);

  useEffect(() => {
    runValidations(formData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData]);

  const isCreditOrDebit = ['Credit Note', 'Debit Note'].includes(formData.documentType);
  const docStyle = DOC_TYPE_STYLES[formData.documentType] || DOC_TYPE_STYLES['Other'];

  const runValidations = async (data) => {
    let newWarnings = [];
    if (data.date && !/^\d{4}-\d{2}-\d{2}$/.test(data.date) && !/^\d{2}\/\d{2}\/\d{4}$/.test(data.date)) {
      newWarnings.push("Date format seems unusual. Prefer YYYY-MM-DD or DD/MM/YYYY.");
    }
    const total = parseFloat(data.totalAmount || 0);
    const taxable = parseFloat(data.taxableAmount || 0);
    const cgst = parseFloat(data.cgst || 0);
    const sgst = parseFloat(data.sgst || 0);
    const igst = parseFloat(data.igst || 0);

    if (isNaN(total)) newWarnings.push("Total Amount must be a valid number.");
    if (taxable > 0 && total > 0) {
      const calculatedTotal = taxable + cgst + sgst + igst;
      if (Math.abs(calculatedTotal - total) > 2) {
        newWarnings.push(`Tax math mismatch. Expected ₹${calculatedTotal.toFixed(2)}.`);
      }
    }
    if (data.vendorGstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(data.vendorGstin.toUpperCase())) {
      newWarnings.push("GSTIN format appears invalid.");
    }
    if (isCreditOrDebit && !data.linkedInvoiceNumber) {
      newWarnings.push(`${data.documentType} should reference an original invoice number.`);
    }

    setWarnings(newWarnings);
    if (data.vendorName && data.billNumber && total > 0) {
      const isDupe = await checkDuplicate(data);
      setDuplicateWarning(Boolean(isDupe));
    }
  };

  const toggleTag = (tag) => {
    setFormData(prev => ({
      ...prev,
      tags: prev.tags.includes(tag) ? prev.tags.filter(t => t !== tag) : [...prev.tags, tag]
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await saveBill({
        ...formData,
        totalAmount: isCreditOrDebit
          ? `-${Math.abs(parseFloat(formData.totalAmount || 0)).toFixed(2)}`
          : formData.totalAmount,
        rawText: extractedData?.rawText || '',
        imageData: imageBase64 || null,
        reviewStatus: 'completed',
      });
      navigate('/');
    } catch (error) {
      console.error(error);
      alert('Failed to save bill.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChange = (field, value) => setFormData(prev => ({ ...prev, [field]: value }));

  if (!extractedData) return null;

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '90px' }}>
      <header className="screen-header glass-panel" style={{ zIndex: 100, marginBottom: '16px', borderRadius: '0 0 var(--border-radius) var(--border-radius)' }}>
        <button onClick={() => navigate(-1)} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
          <ArrowLeft size={24} />
        </button>
        <h1 className="screen-title" style={{ flex: 1, textAlign: 'center' }}>Review Bill</h1>
        <div style={{ width: '40px' }} />
      </header>

      <div className="container" style={{ padding: '0 16px' }}>
        {/* Document Type Banner */}
        <div style={{
          background: docStyle.bg, border: `1px solid ${docStyle.border}`,
          borderRadius: '10px', padding: '10px 16px', marginBottom: '16px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <span style={{ fontWeight: '700', fontSize: '15px', color: docStyle.text }}>{docStyle.label}</span>
          <select value={formData.documentType} onChange={(e) => handleChange('documentType', e.target.value)}
            style={{ border: `1px solid ${docStyle.border}`, background: 'transparent', color: docStyle.text, fontWeight: '700', fontSize: '13px', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer' }}>
            {Object.keys(DOC_TYPE_STYLES).map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>

        {imageBase64 && (
          <div className="glass-panel" style={{ padding: '8px', marginBottom: '16px', textAlign: 'center', background: '#e2e8f0' }}>
            <img src={imageBase64} alt="Bill" style={{ maxHeight: '140px', maxWidth: '100%', borderRadius: '8px', objectFit: 'contain' }} />
          </div>
        )}

        {(warnings.length > 0 || duplicateWarning) && (
          <div style={{ background: '#fef3c7', borderLeft: '4px solid #f59e0b', padding: '12px 16px', borderRadius: '4px', marginBottom: '16px' }}>
            <h4 style={{ display: 'flex', alignItems: 'center', color: '#b45309', margin: '0 0 8px 0', fontSize: '14px' }}>
              <AlertTriangle size={16} style={{ marginRight: '8px' }} /> Attention
            </h4>
            <ul style={{ margin: 0, paddingLeft: '20px', color: '#92400e', fontSize: '13px' }}>
              {duplicateWarning && <li><strong>Duplicate:</strong> Bill already exists.</li>}
              {warnings.map((w, i) => <li key={i} style={{ marginBottom: '4px' }}>{w}</li>)}
            </ul>
          </div>
        )}

        {/* Hero Form Card (Core Details) */}
        <div className="glass-panel" style={{ padding: '20px 16px', marginBottom: '12px' }}>
          <div className="form-group">
            <label className="form-label" style={{ fontSize: '14px' }}>Vendor <ConfidenceIcon score={extractedData.vendorName?.confidence} /></label>
            <input type="text" className="form-control" style={{ fontSize: '16px', fontWeight: '600' }} value={formData.vendorName} onChange={(e) => handleChange('vendorName', e.target.value)} />
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontSize: '14px' }}>
              Amount (₹) <ConfidenceIcon score={extractedData.totalAmount?.confidence} />
            </label>
            <input type="number" step="0.01" className="form-control" style={{ fontSize: '20px', fontWeight: '800', color: isCreditOrDebit ? '#dc2626' : 'var(--primary-color)' }}
              value={formData.totalAmount} onChange={(e) => handleChange('totalAmount', e.target.value)} />
          </div>

          <div style={{ display: 'flex', gap: '16px' }}>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Bill Number <ConfidenceIcon score={extractedData.billNumber?.confidence} /></label>
              <input type="text" className="form-control" value={formData.billNumber} onChange={(e) => handleChange('billNumber', e.target.value)} />
            </div>
            <div className="form-group" style={{ flex: 1 }}>
              <label className="form-label">Date <ConfidenceIcon score={extractedData.date?.confidence} /></label>
              <input type="date" className="form-control" value={formData.date} onChange={(e) => handleChange('date', e.target.value)} />
            </div>
          </div>

          {isCreditOrDebit && (
            <div className="form-group" style={{ background: docStyle.bg, border: `1px solid ${docStyle.border}`, borderRadius: '8px', padding: '12px', marginTop: '12px' }}>
              <label className="form-label" style={{ color: docStyle.text, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <RotateCcw size={14} /> Against Invoice <ConfidenceIcon score={extractedData.linkedInvoiceNumber?.confidence} />
              </label>
              <input type="text" className="form-control" value={formData.linkedInvoiceNumber} onChange={(e) => handleChange('linkedInvoiceNumber', e.target.value)} />
            </div>
          )}
          
          <div className="form-group" style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px dashed var(--border-color)' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Payment Due Date (Optional)</span>
            </label>
            <input type="date" className="form-control" value={formData.dueDate} onChange={(e) => handleChange('dueDate', e.target.value)} />
          </div>
        </div>

        {/* Collapsible Tax Details */}
        <div className="glass-panel" style={{ padding: '0', marginBottom: '12px', overflow: 'hidden' }}>
          <button onClick={() => setShowTaxDetails(!showTaxDetails)} style={{ width: '100%', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'transparent', border: 'none', cursor: 'pointer' }}>
            <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-secondary)' }}>Tax Breakup & GSTIN</span>
            {showTaxDetails ? <ChevronDown size={20} color="var(--text-secondary)" /> : <ChevronRight size={20} color="var(--text-secondary)" />}
          </button>
          
          {showTaxDetails && (
            <div style={{ padding: '0 16px 20px', borderTop: '1px solid var(--border-color)' }}>
              <div className="form-group" style={{ marginTop: '16px' }}>
                <label className="form-label">Vendor GSTIN <ConfidenceIcon score={extractedData.vendorGstin?.confidence} /></label>
                <input type="text" className="form-control" value={formData.vendorGstin} onChange={(e) => handleChange('vendorGstin', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Tax Slab <ConfidenceIcon score={extractedData.taxSlab?.confidence} /></label>
                <input type="text" className="form-control" placeholder="e.g. 18% or Mixed" value={formData.taxSlab} onChange={(e) => handleChange('taxSlab', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Taxable Amount <ConfidenceIcon score={extractedData.taxableAmount?.confidence} /></label>
                <input type="number" step="0.01" className="form-control" value={formData.taxableAmount} onChange={(e) => handleChange('taxableAmount', e.target.value)} />
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {['cgst', 'sgst', 'igst'].map(field => (
                  <div key={field} className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">{field.toUpperCase()} <ConfidenceIcon score={extractedData[field]?.confidence} /></label>
                    <input type="number" step="0.01" className="form-control" value={formData[field]} onChange={(e) => handleChange(field, e.target.value)} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Collapsible Categories */}
        <div className="glass-panel" style={{ padding: '0', marginBottom: '24px', overflow: 'hidden' }}>
          <button onClick={() => setShowTags(!showTags)} style={{ width: '100%', padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'transparent', border: 'none', cursor: 'pointer' }}>
            <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Tag size={16} /> Category Tags {formData.tags.length > 0 && <span style={{ background: 'var(--primary-color)', color: '#fff', borderRadius: '10px', padding: '2px 8px', fontSize: '11px' }}>{formData.tags.length}</span>}
            </span>
            {showTags ? <ChevronDown size={20} color="var(--text-secondary)" /> : <ChevronRight size={20} color="var(--text-secondary)" />}
          </button>
          
          {showTags && (
            <div style={{ padding: '16px', borderTop: '1px solid var(--border-color)', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {CATEGORIES.map(cat => {
                const selected = formData.tags.includes(cat);
                return (
                  <button key={cat} type="button" onClick={() => toggleTag(cat)}
                    style={{
                      padding: '8px 14px', borderRadius: '20px', fontSize: '14px', fontWeight: '500', cursor: 'pointer',
                      border: selected ? 'none' : '1.5px solid var(--border-color)',
                      background: selected ? 'var(--primary-color)' : 'transparent',
                      color: selected ? '#fff' : 'var(--text-secondary)',
                      transition: 'all 0.15s ease',
                    }}>
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="glass-panel" style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, padding: '16px', display: 'flex', justifyContent: 'center',
        borderTop: '1px solid var(--border-color)', borderRadius: '24px 24px 0 0', zIndex: 100
      }}>
        <button onClick={handleSave} className="btn btn-primary" disabled={isSaving}
          style={{ width: '100%', maxWidth: '440px', padding: '18px', fontSize: '18px', fontWeight: '700', background: isCreditOrDebit ? '#dc2626' : undefined }}>
          <Save size={22} style={{ marginRight: '8px' }} />
          {isSaving ? 'Saving...' : `Save Bill`}
        </button>
      </div>
    </div>
  );
};

export default Review;
