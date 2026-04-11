import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllBills, deleteBill, updateBillField, CATEGORIES } from '../db/db';
import { Plus, Download, Search, FileText, Trash2, Settings, ChevronDown, CheckCircle2 } from 'lucide-react';
import GstSummary from '../components/GstSummary';
import { exportCSV, exportXLSX, exportPDF } from '../services/ExportService';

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
  const [activeTab, setActiveTab] = useState('bills'); // 'bills' | 'summary'
  const [showExportMenu, setShowExportMenu] = useState(false);

  useEffect(() => {
    refreshBills();
  }, []);

  const refreshBills = async () => {
    const data = await getAllBills();
    setBills(data);
  };

  const handleExport = (type) => {
    setShowExportMenu(false);
    if (type === 'csv') exportCSV(bills);
    if (type === 'xlsx') exportXLSX(bills);
    if (type === 'pdf') {
      const profile = JSON.parse(localStorage.getItem('billsnap_profile') || '{}');
      exportPDF(bills, profile);
    }
  };

  const handleDelete = async (e, id, vendorName) => {
    e.stopPropagation(); 
    const confirmed = window.confirm(`Delete bill from "${vendorName || 'Unknown Vendor'}"?`);
    if (!confirmed) return;
    setDeletingId(id);
    await deleteBill(id);
    await refreshBills();
    setDeletingId(null);
  };

  const handleTogglePaid = async (e, bill) => {
    e.stopPropagation();
    const newStatus = bill.paymentStatus === 'paid' ? 'unpaid' : 'paid';
    await updateBillField(bill.id, { paymentStatus: newStatus });
    await refreshBills();
  };

  const usedTags = [...new Set(bills.flatMap(b => b.tags || []))];

  const filteredBills = bills.filter(b => {
    const matchesSearch =
      (b.vendorName && b.vendorName.toLowerCase().includes(search.toLowerCase())) ||
      (b.billNumber && b.billNumber.toLowerCase().includes(search.toLowerCase()));
    const matchesTag = !activeTag || (b.tags || []).includes(activeTag);
    return matchesSearch && matchesTag;
  });

  const overdueCount = bills.filter(b => 
    b.paymentStatus !== 'paid' && 
    b.dueDate && 
    new Date(b.dueDate) < new Date()
  ).length;

  return (
    <div className="animate-fade-in" style={{ paddingBottom: '90px' }}>
      <header className="screen-header glass-panel" style={{ marginBottom: '16px', borderRadius: '0 0 24px 24px', display: 'flex', flexDirection: 'column', padding: '16px 16px 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', marginBottom: '16px' }}>
          <h1 className="screen-title" style={{ margin: 0 }}>BillSnap</h1>
          <div style={{ display: 'flex', gap: '8px', position: 'relative' }}>
            <button onClick={() => navigate('/settings')} className="btn btn-outline" style={{ padding: '8px', border: 'none' }}>
              <Settings size={20} />
            </button>
            <button onClick={() => setShowExportMenu(!showExportMenu)} className="btn btn-primary" style={{ padding: '8px 12px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '6px' }} disabled={bills.length === 0}>
              <Download size={16} /> Export <ChevronDown size={14} />
            </button>
            
            {showExportMenu && (
              <div style={{ position: 'absolute', top: '100%', right: 0, marginTop: '8px', background: '#fff', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', overflow: 'hidden', zIndex: 50, border: '1px solid var(--border-color)', minWidth: '140px' }}>
                <button onClick={() => handleExport('pdf')} style={{ width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', borderBottom: '1px solid var(--border-color)', background: 'transparent', cursor: 'pointer', fontWeight: '600' }}>📄 PDF Report</button>
                <button onClick={() => handleExport('xlsx')} style={{ width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', borderBottom: '1px solid var(--border-color)', background: 'transparent', cursor: 'pointer', fontWeight: '600' }}>📊 Excel (.xlsx)</button>
                <button onClick={() => handleExport('csv')} style={{ width: '100%', padding: '12px 16px', textAlign: 'left', border: 'none', background: 'transparent', cursor: 'pointer', fontWeight: '600', color: 'var(--text-secondary)' }}>CSV</button>
              </div>
            )}
          </div>
        </div>

        {/* Tab Bar */}
        <div style={{ display: 'flex', gap: '16px' }}>
          <button onClick={() => setActiveTab('bills')} style={{ flex: 1, padding: '12px', background: 'transparent', border: 'none', borderBottom: activeTab === 'bills' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'bills' ? 'var(--primary-color)' : 'var(--text-secondary)', fontWeight: '700', fontSize: '15px', cursor: 'pointer' }}>
            Bills
          </button>
          <button onClick={() => setActiveTab('summary')} style={{ flex: 1, padding: '12px', background: 'transparent', border: 'none', borderBottom: activeTab === 'summary' ? '3px solid var(--primary-color)' : '3px solid transparent', color: activeTab === 'summary' ? 'var(--primary-color)' : 'var(--text-secondary)', fontWeight: '700', fontSize: '15px', cursor: 'pointer' }}>
            Summary
          </button>
        </div>
      </header>

      {activeTab === 'summary' ? (
        <GstSummary bills={bills} />
      ) : (
        <>
          {overdueCount > 0 && (
            <div style={{ margin: '0 16px 16px', padding: '12px 16px', background: '#fef2f2', borderLeft: '4px solid #ef4444', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '20px' }}>⚠️</span>
              <p style={{ margin: 0, fontWeight: '700', color: '#b91c1c', fontSize: '14px' }}>
                {overdueCount} {overdueCount === 1 ? 'bill is' : 'bills are'} overdue for payment.
              </p>
            </div>
          )}

          <div style={{ padding: '0 16px' }}>
            <div style={{ position: 'relative', marginBottom: '12px' }}>
              <Search size={18} style={{ position: 'absolute', left: '16px', top: '14px', color: 'var(--text-secondary)' }} />
              <input type="text" className="form-control" placeholder="Search by vendor or bill number..."
                value={search} onChange={(e) => setSearch(e.target.value)} style={{ paddingLeft: '44px' }} />
            </div>

            {usedTags.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '8px', scrollbarWidth: 'none' }}>
                <button
                  onClick={() => setActiveTag(null)}
                  style={{
                    padding: '5px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: '600',
                    flexShrink: 0, cursor: 'pointer', border: activeTag === null ? 'none' : '1.5px solid var(--border-color)',
                    background: activeTag === null ? 'var(--primary-color)' : 'transparent', color: activeTag === null ? '#fff' : 'var(--text-secondary)',
                  }}
                >All</button>
                {usedTags.map((tag) => {
                  const colorIdx = CATEGORIES.indexOf(tag) % TAG_COLORS.length;
                  const color = TAG_COLORS[colorIdx >= 0 ? colorIdx : 0];
                  const active = activeTag === tag;
                  return (
                    <button key={tag} onClick={() => setActiveTag(active ? null : tag)}
                      style={{
                        padding: '5px 14px', borderRadius: '20px', fontSize: '13px', fontWeight: '600',
                        flexShrink: 0, cursor: 'pointer', border: active ? 'none' : `1.5px solid ${color}50`,
                        background: active ? color : `${color}12`, color: active ? '#fff' : color, transition: 'all 0.15s',
                      }}
                    >{tag}</button>
                  );
                })}
              </div>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '8px 16px' }}>
            {bills.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
                <FileText size={56} style={{ opacity: 0.3, marginBottom: '16px' }} />
                <p>No bills added yet.</p>
                <p style={{ fontSize: '14px', marginTop: '8px' }}>Tap + to scan your first bill.</p>
              </div>
            ) : filteredBills.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 20px', color: 'var(--text-secondary)' }}>
                <p>No bills match this filter.</p>
              </div>
            ) : (
              filteredBills.map((bill) => {
                const isCreditOrDebit = ['Credit Note', 'Debit Note'].includes(bill.documentType);
                const amountNum = parseFloat(bill.totalAmount || 0);
                const amountColor = amountNum < 0 || isCreditOrDebit ? '#dc2626' : 'var(--text-primary)';
                const isPaid = bill.paymentStatus === 'paid';

                return (
                  <div
                    key={bill.id}
                    className="glass-panel animate-slide-up"
                    onClick={() => navigate(`/bill/${bill.id}`)}
                    style={{ 
                      padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px', cursor: 'pointer', 
                      transition: 'transform 0.15s, box-shadow 0.15s',
                      borderLeft: isPaid ? '4px solid #16a34a' : '4px solid transparent'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ flex: 1 }}>
                        <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', fontWeight: '700' }}>
                          {bill.vendorName || 'Unknown Vendor'}
                        </h3>
                        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
                          {bill.date} • {bill.billNumber}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: '800', fontSize: '18px', color: amountColor }}>
                          {amountNum < 0 ? '-' : ''}₹{Math.abs(amountNum).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-color)', paddingTop: '12px' }}>
                      <button 
                        onClick={(e) => handleTogglePaid(e, bill)}
                        style={{ 
                          display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 12px', borderRadius: '8px', 
                          border: isPaid ? 'none' : '1px solid #d1d5db',
                          background: isPaid ? '#f0fdf4' : '#f8fafc',
                          color: isPaid ? '#16a34a' : 'var(--text-secondary)',
                          fontWeight: '600', fontSize: '13px', cursor: 'pointer'
                        }}
                      >
                        {isPaid && <CheckCircle2 size={16} />}
                        {isPaid ? 'Paid' : 'Mark Paid'}
                      </button>

                      <button
                        onClick={(e) => handleDelete(e, bill.id, bill.vendorName)}
                        disabled={deletingId === bill.id}
                        style={{
                          background: 'transparent', border: 'none', padding: '6px', cursor: deletingId === bill.id ? 'not-allowed' : 'pointer',
                          color: '#ef4444', opacity: deletingId === bill.id ? 0.5 : 0.8,
                        }}
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}

      <button className="fab" onClick={() => navigate('/capture')} aria-label="Add New Bill" style={{ width: '64px', height: '64px' }}>
        <Plus size={32} />
      </button>
    </div>
  );
};

export default Dashboard;
