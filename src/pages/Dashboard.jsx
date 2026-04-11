import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllBills, deleteBill } from '../db/db';
import { Plus, Download, Search, FileText, Trash2 } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    const fetchBills = async () => {
      const data = await getAllBills();
      setBills(data);
    };
    fetchBills();
  }, []);

  const handleExportCSV = () => {
    if (bills.length === 0) return;
    const headers = ['ID', 'Vendor Name', 'Bill Number', 'Date', 'Total Amount', 'Taxable Amount', 'CGST', 'SGST', 'IGST', 'GSTIN'];
    const rows = bills.map(b => [
      b.id,
      b.vendorName || '',
      b.billNumber || '',
      b.date || '',
      b.totalAmount || '',
      b.taxableAmount || '',
      b.cgst || '',
      b.sgst || '',
      b.igst || '',
      b.vendorGstin || ''
    ]);

    let csvContent = "data:text/csv;charset=utf-8,"
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `billsnap_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDelete = async (id, vendorName) => {
    const confirmed = window.confirm(`Delete bill from "${vendorName || 'Unknown Vendor'}"? This cannot be undone.`);
    if (!confirmed) return;
    setDeletingId(id);
    await deleteBill(id);
    setBills(prev => prev.filter(b => b.id !== id));
    setDeletingId(null);
  };

  const filteredBills = bills.filter(b =>
    (b.vendorName && b.vendorName.toLowerCase().includes(search.toLowerCase())) ||
    (b.billNumber && b.billNumber.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '80px' }}>
      <header className="screen-header glass-panel" style={{ marginBottom: '16px', borderRadius: '0 0 var(--border-radius) var(--border-radius)' }}>
        <h1 className="screen-title">BillSnap</h1>
        <button onClick={handleExportCSV} className="btn btn-outline" disabled={bills.length === 0} style={{ padding: '8px', borderRadius: '50%' }}>
          <Download size={20} />
        </button>
      </header>

      <div style={{ position: 'relative', marginBottom: '24px' }}>
        <Search size={18} style={{ position: 'absolute', left: '16px', top: '14px', color: 'var(--text-secondary)' }} />
        <input
          type="text"
          className="form-control"
          placeholder="Search by vendor or bill number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ paddingLeft: '44px' }}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {bills.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
            <FileText size={48} style={{ opacity: 0.5, marginBottom: '16px' }} />
            <p>No bills digitized yet.</p>
            <p style={{ fontSize: '14px', marginTop: '8px' }}>Tap the + button to scan your first bill!</p>
          </div>
        ) : (
          filteredBills.map((bill) => {
            const isCreditOrDebit = ['Credit Note', 'Debit Note'].includes(bill.documentType);
            const isCredit = bill.documentType === 'Credit Note';
            const isDebit = bill.documentType === 'Debit Note';
            const amountNum = parseFloat(bill.totalAmount || 0);
            const amountColor = amountNum < 0 || isCreditOrDebit ? '#dc2626' : 'var(--success)';
            const amountDisplay = `₹${Math.abs(amountNum).toFixed ? Math.abs(amountNum) : amountNum}`;

            return (
              <div
                key={bill.id}
                className="glass-panel animate-slide-up"
                style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                    <h3 style={{ margin: 0, fontSize: '16px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {bill.vendorName || 'Unknown Vendor'}
                    </h3>
                    {isCredit && (
                      <span style={{ fontSize: '10px', fontWeight: '700', background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', padding: '1px 5px', flexShrink: 0 }}>CN</span>
                    )}
                    {isDebit && (
                      <span style={{ fontSize: '10px', fontWeight: '700', background: '#fff7ed', color: '#ea580c', border: '1px solid #fdba74', borderRadius: '4px', padding: '1px 5px', flexShrink: 0 }}>DN</span>
                    )}
                  </div>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                    {bill.date} • {bill.billNumber}
                    {bill.linkedInvoiceNumber && (
                      <span style={{ marginLeft: '6px', color: '#94a3b8' }}>↩ {bill.linkedInvoiceNumber}</span>
                    )}
                  </p>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <span style={{ fontWeight: '600', fontSize: '16px', color: amountColor }}>
                    {amountNum < 0 ? '-' : ''}{amountDisplay}
                  </span>
                </div>
                <button
                  onClick={() => handleDelete(bill.id, bill.vendorName)}
                  disabled={deletingId === bill.id}
                  aria-label={`Delete bill from ${bill.vendorName || 'Unknown Vendor'}`}
                  style={{
                    flexShrink: 0,
                    background: 'rgba(239, 68, 68, 0.1)',
                    border: '1px solid rgba(239, 68, 68, 0.3)',
                    borderRadius: '8px',
                    padding: '8px',
                    cursor: deletingId === bill.id ? 'not-allowed' : 'pointer',
                    color: '#ef4444',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'background 0.2s',
                    opacity: deletingId === bill.id ? 0.5 : 1,
                  }}
                  onMouseEnter={e => { if (deletingId !== bill.id) e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)'; }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            );
          })
        )}
      </div>

      <button className="fab" onClick={() => navigate('/capture')} aria-label="Add New Bill">
        <Plus size={28} />
      </button>
    </div>
  );
};

export default Dashboard;
