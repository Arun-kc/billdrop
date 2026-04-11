import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, Share2, ReceiptText, ShieldCheck } from 'lucide-react';
import { format, subMonths, addMonths, isSameMonth } from 'date-fns';

const GstSummary = ({ bills }) => {
  const [currentDate, setCurrentDate] = useState(new Date());

  const currentMonthBills = useMemo(() => {
    return bills.filter(b => b.date && isSameMonth(new Date(b.date), currentDate));
  }, [bills, currentDate]);

  const summary = useMemo(() => {
    return currentMonthBills.reduce((acc, b) => {
      const isCredit = ['Credit Note', 'Debit Note'].includes(b.documentType) || parseFloat(b.totalAmount) < 0;
      const multiplier = isCredit ? -1 : 1;
      
      const total = parseFloat(b.totalAmount || 0) * (isCredit ? -1 : 1); // some logic sets it negative already
      // Wait, in save it's already negative. Let's just sum it.
      const rawTotal = parseFloat(b.totalAmount || 0);

      acc.totalSpend += rawTotal;
      acc.totalCgst += parseFloat(b.cgst || 0) * multiplier;
      acc.totalSgst += parseFloat(b.sgst || 0) * multiplier;
      acc.totalIgst += parseFloat(b.igst || 0) * multiplier;

      if (b.tags && b.tags.length > 0) {
        b.tags.forEach(t => {
          acc.byCategory[t] = (acc.byCategory[t] || 0) + rawTotal;
        });
      }
      return acc;
    }, { totalSpend: 0, totalCgst: 0, totalSgst: 0, totalIgst: 0, byCategory: {} });
  }, [currentMonthBills]);

  const handlePrevMonth = () => setCurrentDate(prev => subMonths(prev, 1));
  const handleNextMonth = () => setCurrentDate(prev => addMonths(prev, 1));

  const handleShareWhatsApp = () => {
    const text = `*BillSnap Monthly Summary - ${format(currentDate, 'MMMM yyyy')}*
    
Total Bills: ${currentMonthBills.length}
Total Spend: ₹${summary.totalSpend.toLocaleString('en-IN', { minimumFractionDigits: 2 })}

*Input Tax Credit (ITC):*
CGST: ₹${summary.totalCgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
SGST: ₹${summary.totalSgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
IGST: ₹${summary.totalIgst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
------------------
Total ITC: ₹${(summary.totalCgst + summary.totalSgst + summary.totalIgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}

_Generated via BillSnap App_`;

    const url = `whatsapp://send?text=${encodeURIComponent(text)}`;
    window.location.href = url;
  };

  return (
    <div className="animate-fade-in" style={{ padding: '0 16px', paddingBottom: '20px' }}>
      
      {/* Month Selector */}
      <div className="glass-panel" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', marginBottom: '16px' }}>
        <button onClick={handlePrevMonth} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: '4px' }}>
          <ChevronLeft size={24} color="var(--primary-color)" />
        </button>
        <span style={{ fontSize: '16px', fontWeight: '700' }}>
          {format(currentDate, 'MMMM yyyy')}
        </span>
        <button onClick={handleNextMonth} disabled={isSameMonth(currentDate, new Date())} style={{ background: 'transparent', border: 'none', cursor: isSameMonth(currentDate, new Date()) ? 'not-allowed' : 'pointer', padding: '4px', opacity: isSameMonth(currentDate, new Date()) ? 0.3 : 1 }}>
          <ChevronRight size={24} color="var(--primary-color)" />
        </button>
      </div>

      {currentMonthBills.length === 0 ? (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
          <ReceiptText size={48} style={{ opacity: 0.3, marginBottom: '16px' }} />
          <p>No bills found for {format(currentDate, 'MMMM')}.</p>
        </div>
      ) : (
        <>
          <div className="glass-panel" style={{ padding: '20px 16px', marginBottom: '16px', background: 'linear-gradient(135deg, rgba(79,70,229,0.05) 0%, rgba(14,165,233,0.05) 100%)' }}>
            <p style={{ margin: '0 0 4px 0', fontSize: '13px', color: 'var(--text-secondary)', fontWeight: '600', textTransform: 'uppercase' }}>Total Spend</p>
            <h2 style={{ margin: '0 0 16px 0', fontSize: '32px', fontWeight: '800', color: 'var(--primary-color)' }}>
              ₹{summary.totalSpend.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h2>
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
              Across {currentMonthBills.length} bills
            </p>
          </div>

          <div className="glass-panel" style={{ padding: '20px 16px', marginBottom: '16px' }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '14px', fontWeight: '700', textTransform: 'uppercase', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ShieldCheck size={18} color="#16a34a" /> Input Tax Credit (ITC)
            </h3>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div style={{ background: '#f8fafc', padding: '12px 8px', borderRadius: '8px', textAlign: 'center' }}>
                <p style={{ margin: '0 0 4px 0', fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>CGST</p>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>₹{summary.totalCgst.toLocaleString('en-IN')}</p>
              </div>
              <div style={{ background: '#f8fafc', padding: '12px 8px', borderRadius: '8px', textAlign: 'center' }}>
                <p style={{ margin: '0 0 4px 0', fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>SGST</p>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>₹{summary.totalSgst.toLocaleString('en-IN')}</p>
              </div>
              <div style={{ background: '#f8fafc', padding: '12px 8px', borderRadius: '8px', textAlign: 'center' }}>
                <p style={{ margin: '0 0 4px 0', fontSize: '11px', color: 'var(--text-secondary)', fontWeight: '600' }}>IGST</p>
                <p style={{ margin: 0, fontSize: '14px', fontWeight: '700', color: '#0f172a' }}>₹{summary.totalIgst.toLocaleString('en-IN')}</p>
              </div>
            </div>

            <div style={{ borderTop: '1px dashed var(--border-color)', paddingTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '14px', fontWeight: '600', color: 'var(--text-secondary)' }}>Total ITC Eligible</span>
              <span style={{ fontSize: '18px', fontWeight: '800', color: '#16a34a' }}>
                ₹{(summary.totalCgst + summary.totalSgst + summary.totalIgst).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
            </div>
          </div>

          <button 
            onClick={handleShareWhatsApp}
            className="btn glass-panel" 
            style={{ width: '100%', padding: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px', border: '1px solid #86efac', background: '#f0fdf4', color: '#16a34a', fontWeight: '700', fontSize: '15px' }}
          >
            <Share2 size={18} /> Send Summary to CA
          </button>
        </>
      )}
    </div>
  );
};

export default GstSummary;
