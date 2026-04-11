import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllBills, deleteBill, CATEGORIES } from '../db/db';
import { Plus, Download, Search, FileText, Trash2 } from 'lucide-react';

const TAG_COLORS = [
  '#4f46e5', '#0284c7', '#16a34a', '#ea580c', '#dc2626',
  '#7c3aed', '#0891b2', '#d97706', '#db2777', '#059669',
];

const Dashboard = () => {
  const navigate = useNavigate();
  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');
  const [activeTag, setActiveTag] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    getAllBills().then(setBills);
  }, []);

  const handleExportCSV = () => {
    if (bills.length === 0) return;
    const headers = ['ID', 'Document Type', 'Vendor Name', 'Bill Number', 'Date', 'Total Amount', 'Taxable Amount', 'CGST', 'SGST', 'IGST', 'GSTIN', 'Tags'];
    const rows = bills.map(b => [
      b.id, b.documentType || '', b.vendorName || '', b.billNumber || '',
      b.date || '', b.totalAmount || '', b.taxableAmount || '',
      b.cgst || '', b.sgst || '', b.igst || '', b.vendorGstin || '',
      (b.tags || []).join('; ')
    ]);
    const csvContent = "data:text/csv;charset=utf-8,"
      + [headers.join(","), ...rows.map(e => e.map(v => `"${v}"`).join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `billsnap_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const handleDelete = async (e, id, vendorName) => {
    e.stopPropagation(); // don't navigate to detail
    const confirmed = window.confirm(`Delete bill from "${vendorName || 'Unknown Vendor'}"? This cannot be undone.`);
    if (!confirmed) return;
    setDeletingId(id);
    await deleteBill(id);
    setBills(prev => prev.filter(b => b.id !== id));
    setDeletingId(null);
  };

  // Collect tags that exist in the bill list
  const usedTags = [...new Set(bills.flatMap(b => b.tags || []))];

  const filteredBills = bills.filter(b => {
    const matchesSearch =
      (b.vendorName && b.vendorName.toLowerCase().includes(search.toLowerCase())) ||
      (b.billNumber && b.billNumber.toLowerCase().includes(search.toLowerCase()));
    const matchesTag = !activeTag || (b.tags || []).includes(activeTag);
    return matchesSearch && matchesTag;
  });

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '80px' }}>
      <header className="screen-header glass-panel" style={{ marginBottom: '0', borderRadius: '0' }}>
        <h1 className="screen-title">BillSnap</h1>
        <button onClick={handleExportCSV} className="btn btn-outline"
          disabled={bills.length === 0} style={{ padding: '8px', borderRadius: '50%' }}>
          <Download size={20} />
        </button>
      </header>

      <div style={{ padding: '16px 16px 0' }}>
        {/* Search */}
        <div style={{ position: 'relative', marginBottom: '12px' }}>
          <Search size={18} style={{ position: 'absolute', left: '16px', top: '14px', color: 'var(--text-secondary)' }} />
          <input type="text" className="form-control" placeholder="Search by vendor or bill number..."
            value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: '44px' }} />
        </div>

        {/* Tag filter chips — only shown if any bills have tags */}
        {usedTags.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '8px', scrollbarWidth: 'none' }}>
            <button
              onClick={() => setActiveTag(null)}
              style={{
                padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
                flexShrink: 0, cursor: 'pointer', whiteSpace: 'nowrap',
                border: activeTag === null ? 'none' : '1.5px solid var(--border-color)',
                background: activeTag === null ? 'var(--primary-color)' : 'transparent',
                color: activeTag === null ? '#fff' : 'var(--text-secondary)',
              }}
            >All</button>
            {usedTags.map((tag) => {
              const colorIdx = CATEGORIES.indexOf(tag) % TAG_COLORS.length;
              const color = TAG_COLORS[colorIdx >= 0 ? colorIdx : 0];
              const active = activeTag === tag;
              return (
                <button key={tag} onClick={() => setActiveTag(active ? null : tag)}
                  style={{
                    padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
                    flexShrink: 0, cursor: 'pointer', whiteSpace: 'nowrap',
                    border: active ? 'none' : `1.5px solid ${color}50`,
                    background: active ? color : `${color}12`,
                    color: active ? '#fff' : color,
                    transition: 'all 0.15s',
                  }}
                >{tag}</button>
              );
            })}
          </div>
        )}
      </div>

      {/* Bill list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px 16px' }}>
        {bills.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
            <FileText size={48} style={{ opacity: 0.5, marginBottom: '16px' }} />
            <p>No bills digitized yet.</p>
            <p style={{ fontSize: '14px', marginTop: '8px' }}>Tap the + button to scan your first bill!</p>
          </div>
        ) : filteredBills.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 20px', color: 'var(--text-secondary)' }}>
            <p>No bills match this filter.</p>
          </div>
        ) : (
          filteredBills.map((bill) => {
            const isCreditOrDebit = ['Credit Note', 'Debit Note'].includes(bill.documentType);
            const isCredit = bill.documentType === 'Credit Note';
            const isDebit = bill.documentType === 'Debit Note';
            const amountNum = parseFloat(bill.totalAmount || 0);
            const amountColor = amountNum < 0 || isCreditOrDebit ? '#dc2626' : 'var(--success)';

            return (
              <div
                key={bill.id}
                className="glass-panel animate-slide-up"
                onClick={() => navigate(`/bill/${bill.id}`)}
                style={{ padding: '14px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', cursor: 'pointer', transition: 'transform 0.15s, box-shadow 0.15s' }}
                onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-1px)'; e.currentTarget.style.boxShadow = '0 8px 28px rgba(0,0,0,0.09)'; }}
                onMouseLeave={e => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = ''; }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: '600', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {bill.vendorName || 'Unknown Vendor'}
                    </h3>
                    {isCredit && <span style={{ fontSize: '10px', fontWeight: '700', background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '4px', padding: '1px 5px', flexShrink: 0 }}>CN</span>}
                    {isDebit && <span style={{ fontSize: '10px', fontWeight: '700', background: '#fff7ed', color: '#ea580c', border: '1px solid #fdba74', borderRadius: '4px', padding: '1px 5px', flexShrink: 0 }}>DN</span>}
                  </div>
                  <p style={{ margin: '0 0 6px 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {bill.date} • {bill.billNumber}
                    {bill.linkedInvoiceNumber && <span style={{ marginLeft: '6px', color: '#94a3b8' }}>↩ {bill.linkedInvoiceNumber}</span>}
                  </p>
                  {/* Tag chips on the card */}
                  {bill.tags && bill.tags.length > 0 && (
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                      {bill.tags.map((tag) => {
                        const colorIdx = CATEGORIES.indexOf(tag) % TAG_COLORS.length;
                        const color = TAG_COLORS[colorIdx >= 0 ? colorIdx : 0];
                        return (
                          <span key={tag} style={{
                            fontSize: '10px', fontWeight: '600', padding: '2px 7px', borderRadius: '10px',
                            background: `${color}12`, color, border: `1px solid ${color}35`
                          }}>{tag}</span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px', flexShrink: 0 }}>
                  <span style={{ fontWeight: '700', fontSize: '15px', color: amountColor }}>
                    {amountNum < 0 ? '-' : ''}₹{Math.abs(amountNum).toLocaleString('en-IN')}
                  </span>
                  <button
                    onClick={(e) => handleDelete(e, bill.id, bill.vendorName)}
                    disabled={deletingId === bill.id}
                    aria-label="Delete bill"
                    style={{
                      background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.25)',
                      borderRadius: '7px', padding: '6px', cursor: deletingId === bill.id ? 'not-allowed' : 'pointer',
                      color: '#ef4444', display: 'flex', alignItems: 'center',
                      opacity: deletingId === bill.id ? 0.5 : 1, transition: 'background 0.15s',
                    }}
                    onMouseEnter={e => { if (deletingId !== bill.id) e.currentTarget.style.background = 'rgba(239,68,68,0.2)'; }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.08)'; }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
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
