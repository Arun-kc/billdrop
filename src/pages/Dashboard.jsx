import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAllBills } from '../db/db';
import { Plus, Download, Search, FileText } from 'lucide-react';

const Dashboard = () => {
  const navigate = useNavigate();
  const [bills, setBills] = useState([]);
  const [search, setSearch] = useState('');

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
          filteredBills.map((bill) => (
            <div key={bill.id} className="glass-panel animate-slide-up" style={{ padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: '0 0 4px 0', fontSize: '16px' }}>{bill.vendorName || 'Unknown Vendor'}</h3>
                <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{bill.date} • {bill.billNumber}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontWeight: '600', fontSize: '16px', color: 'var(--success)' }}>₹{bill.totalAmount}</span>
              </div>
            </div>
          ))
        )}
      </div>

      <button className="fab" onClick={() => navigate('/capture')} aria-label="Add New Bill">
        <Plus size={28} />
      </button>
    </div>
  );
};

export default Dashboard;
