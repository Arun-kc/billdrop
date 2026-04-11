import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Trash2, FileText, Calendar, Hash, Building2, Receipt, Tag, RotateCcw, CheckCircle2, Clock } from 'lucide-react';
import { getBillById, deleteBill, updateBillField } from '../db/db';

const DOC_TYPE_STYLES = {
  'Credit Note': { bg: '#fef2f2', border: '#fca5a5', text: '#dc2626', label: '↩ Credit Note' },
  'Debit Note':  { bg: '#fff7ed', border: '#fdba74', text: '#ea580c', label: '↗ Debit Note' },
  'Tax Invoice': { bg: '#f0fdf4', border: '#86efac', text: '#16a34a', label: '✓ Tax Invoice' },
  'Receipt':     { bg: '#f0f9ff', border: '#7dd3fc', text: '#0284c7', label: '🧾 Receipt' },
  'Other':       { bg: '#f8fafc', border: '#cbd5e1', text: '#64748b', label: 'Document' },
};

const TAG_COLORS = [
  '#4f46e5', '#0284c7', '#16a34a', '#ea580c', '#dc2626',
  '#7c3aed', '#0891b2', '#d97706', '#db2777', '#059669',
];

const Field = ({ icon: Icon, label, value, valueStyle = {} }) => {
  if (!value) return null;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 0', borderBottom: '1px solid var(--border-color)' }}>
      <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(79,70,229,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: '2px' }}>
        <Icon size={15} color="var(--primary-color)" />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '11px', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)', margin: '0 0 3px 0' }}>{label}</p>
        <p style={{ fontSize: '15px', fontWeight: '500', color: 'var(--text-primary)', margin: 0, wordBreak: 'break-all', ...valueStyle }}>{value}</p>
      </div>
    </div>
  );
};

const BillDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [bill, setBill] = useState(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    getBillById(id).then(data => {
      setBill(data || null);
      setLoading(false);
    });
  }, [id]);

  const handleTogglePaid = async () => {
    const newStatus = bill.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    const updated = await updateBillField(bill.id, { paymentStatus: newStatus });
    setBill(updated);
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(`Delete bill from "${bill?.vendorName || 'Unknown Vendor'}"? This cannot be undone.`);
    if (!confirmed) return;
    setDeleting(true);
    await deleteBill(bill.id);
    navigate('/', { replace: true });
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', color: 'var(--text-secondary)' }}>
      Loading…
    </div>
  );

  if (!bill) return (
    <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '60vh', gap: '12px', color: 'var(--text-secondary)' }}>
      <FileText size={40} opacity={0.4} />
      <p>Bill not found.</p>
      <button className="btn btn-outline" onClick={() => navigate('/')}>Go back</button>
    </div>
  );

  const docStyle = DOC_TYPE_STYLES[bill.documentType] || DOC_TYPE_STYLES['Other'];
  const amountNum = parseFloat(bill.totalAmount || 0);
  const isCreditOrDebit = ['Credit Note', 'Debit Note'].includes(bill.documentType);
  const amountColor = amountNum < 0 || isCreditOrDebit ? '#dc2626' : 'var(--success)';

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '32px' }}>
      {/* Header */}
      <header className="screen-header glass-panel" style={{ marginBottom: '0', borderRadius: '0' }}>
        <button onClick={() => navigate(-1)} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
          <ArrowLeft size={24} />
        </button>
        <h1 className="screen-title" style={{ flex: 1, textAlign: 'center' }}>Bill Detail</h1>
        <button
          onClick={handleDelete}
          disabled={deleting}
          style={{ padding: '8px', background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: '8px', cursor: 'pointer', color: '#ef4444', display: 'flex', opacity: deleting ? 0.5 : 1 }}
        >
          <Trash2 size={20} />
        </button>
      </header>

      {/* Bill Image */}
      {bill.imageData ? (
        <div style={{ width: '100%', background: '#e2e8f0', display: 'flex', justifyContent: 'center', padding: '12px' }}>
          <img
            src={bill.imageData}
            alt="Original bill"
            style={{ maxHeight: '220px', maxWidth: '100%', borderRadius: '10px', objectFit: 'contain', boxShadow: '0 4px 16px rgba(0,0,0,0.12)' }}
          />
        </div>
      ) : (
        <div style={{ width: '100%', background: '#f1f5f9', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '28px', gap: '8px' }}>
          <FileText size={36} color="#cbd5e1" />
          <p style={{ fontSize: '12px', color: '#94a3b8' }}>No image stored</p>
        </div>
      )}

      <div style={{ padding: '16px' }}>

        {/* Doc type + amount hero */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ background: docStyle.bg, border: `1px solid ${docStyle.border}`, borderRadius: '8px', padding: '6px 12px' }}>
            <span style={{ fontWeight: '700', fontSize: '13px', color: docStyle.text }}>{docStyle.label}</span>
          </div>
          <div style={{ textAlign: 'right' }}>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', margin: '0 0 2px 0', textTransform: 'uppercase', fontWeight: '600' }}>Total</p>
            <p style={{ fontSize: '24px', fontWeight: '800', color: amountColor, margin: 0 }}>
              {amountNum < 0 ? '-' : ''}₹{Math.abs(amountNum).toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Payment Status Banner */}
        <div style={{
          background: bill.paymentStatus === 'paid' ? '#f0fdf4' : '#fffbeb',
          border: `1px solid ${bill.paymentStatus === 'paid' ? '#86efac' : '#fde047'}`,
          borderRadius: '8px', padding: '12px 16px', marginBottom: '16px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {bill.paymentStatus === 'paid' ? <CheckCircle2 color="#16a34a" /> : <Clock color="#d97706" />}
            <div>
              <p style={{ margin: 0, fontWeight: '700', fontSize: '14px', color: bill.paymentStatus === 'paid' ? '#15803d' : '#b45309' }}>
                {bill.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
              </p>
              {bill.paymentStatus !== 'paid' && bill.dueDate && (
                <p style={{ margin: '2px 0 0 0', fontSize: '11px', color: new Date(bill.dueDate) < new Date() ? '#dc2626' : '#b45309', fontWeight: new Date(bill.dueDate) < new Date() ? '700' : 'normal' }}>
                  {new Date(bill.dueDate) < new Date() ? `Overdue (Due: ${bill.dueDate})` : `Due: ${bill.dueDate}`}
                </p>
              )}
            </div>
          </div>
          <button
            onClick={handleTogglePaid}
            style={{
              padding: '6px 12px', borderRadius: '6px', fontSize: '12px', fontWeight: '700', cursor: 'pointer',
              background: bill.paymentStatus === 'paid' ? '#fff' : '#f59e0b',
              color: bill.paymentStatus === 'paid' ? '#16a34a' : '#fff',
              border: `1px solid ${bill.paymentStatus === 'paid' ? '#86efac' : '#d97706'}`
            }}
          >
            {bill.paymentStatus === 'paid' ? 'Mark Unpaid' : 'Mark Paid'}
          </button>
        </div>

        {/* Core fields */}
        <div className="glass-panel" style={{ padding: '0 16px', marginBottom: '16px' }}>
          <Field icon={Building2} label="Vendor" value={bill.vendorName} />
          <Field icon={Hash} label={isCreditOrDebit ? 'CN/DN Number' : 'Bill Number'} value={bill.billNumber} />
          <Field icon={Calendar} label="Date" value={bill.date} />
          {bill.dueDate && <Field icon={Clock} label="Due Date" value={bill.dueDate} />}
          {bill.vendorGstin && <Field icon={Receipt} label="Vendor GSTIN" value={bill.vendorGstin} />}
          {bill.linkedInvoiceNumber && (
            <Field icon={RotateCcw} label="Against Invoice" value={bill.linkedInvoiceNumber} valueStyle={{ color: docStyle.text }} />
          )}
        </div>

        {/* Tax breakup */}
        {(bill.taxableAmount || bill.cgst || bill.sgst || bill.igst || bill.taxSlab) && (
          <div className="glass-panel" style={{ padding: '16px', marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h4 style={{ margin: 0, fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)' }}>Tax Breakup</h4>
              {bill.taxSlab && (
                <span style={{ fontSize: '12px', fontWeight: '700', background: 'rgba(79,70,229,0.1)', color: 'var(--primary-color)', border: '1px solid rgba(79,70,229,0.2)', padding: '2px 8px', borderRadius: '12px' }}>
                  {bill.taxSlab} Slab
                </span>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', textAlign: 'center' }}>
              {[
                { label: 'Taxable', val: bill.taxableAmount },
                { label: 'CGST', val: bill.cgst },
                { label: 'SGST', val: bill.sgst },
                { label: 'IGST', val: bill.igst },
              ].map(({ label, val }) => val ? (
                <div key={label} style={{ background: '#f8fafc', borderRadius: '8px', padding: '10px 4px' }}>
                  <p style={{ fontSize: '10px', color: 'var(--text-secondary)', fontWeight: '600', margin: '0 0 4px 0' }}>{label}</p>
                  <p style={{ fontSize: '14px', fontWeight: '700', margin: 0, color: 'var(--text-primary)' }}>₹{parseFloat(val).toLocaleString('en-IN')}</p>
                </div>
              ) : null)}
            </div>
          </div>
        )}

        {/* Tags */}
        {bill.tags && bill.tags.length > 0 && (
          <div className="glass-panel" style={{ padding: '16px', marginBottom: '16px' }}>
            <h4 style={{ fontSize: '12px', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-secondary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Tag size={12} /> Categories
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {bill.tags.map((tag, i) => (
                <span key={tag} style={{
                  padding: '5px 12px', borderRadius: '20px', fontSize: '13px', fontWeight: '600',
                  background: TAG_COLORS[i % TAG_COLORS.length] + '18',
                  color: TAG_COLORS[i % TAG_COLORS.length],
                  border: `1px solid ${TAG_COLORS[i % TAG_COLORS.length]}40`,
                }}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Meta */}
        <p style={{ textAlign: 'center', fontSize: '12px', color: '#94a3b8', marginTop: '8px' }}>
          Saved on {new Date(bill.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>
    </div>
  );
};

export default BillDetail;
