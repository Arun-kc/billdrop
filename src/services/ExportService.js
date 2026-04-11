import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export const exportCSV = (bills) => {
  if (!bills || bills.length === 0) return;
  const headers = ['ID', 'Document Type', 'Vendor Name', 'Bill Number', 'Date', 'Total Amount', 'Tax Slab', 'Taxable Amount', 'CGST', 'SGST', 'IGST', 'GSTIN', 'Tags', 'Payment Status', 'Due Date'];
  const rows = bills.map(b => [
    b.id, b.documentType || '', b.vendorName || '', b.billNumber || '',
    b.date || '', b.totalAmount || '', b.taxSlab ? `${b.taxSlab}%` : '',
    b.taxableAmount || '', b.cgst || '', b.sgst || '', b.igst || '', b.vendorGstin || '',
    (b.tags || []).join('; '), b.paymentStatus === 'paid' ? 'Paid' : 'Unpaid', b.dueDate || ''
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

export const exportXLSX = (bills) => {
  if (!bills || bills.length === 0) return;
  
  const formattedData = bills.map(b => ({
    'Vendor Name': b.vendorName || '',
    'Date': b.date || '',
    'Bill Number': b.billNumber || '',
    'Document Type': b.documentType || '',
    'Total Amount': parseFloat(b.totalAmount || 0),
    'Tax Slab': b.taxSlab ? `${b.taxSlab}%` : '',
    'Taxable Amount': parseFloat(b.taxableAmount || 0) || '',
    'CGST': parseFloat(b.cgst || 0) || '',
    'SGST': parseFloat(b.sgst || 0) || '',
    'IGST': parseFloat(b.igst || 0) || '',
    'Payment Status': b.paymentStatus === 'paid' ? 'Paid' : 'Unpaid',
    'Due Date': b.dueDate || '',
    'Categories': (b.tags || []).join(', ')
  }));

  const worksheet = XLSX.utils.json_to_sheet(formattedData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Bills");
  
  // Set some basic column widths
  worksheet['!cols'] = [
    { wch: 25 }, // Vendor
    { wch: 12 }, // Date
    { wch: 15 }, // Bill
    { wch: 15 }, // Type
    { wch: 12 }, // Total
    { wch: 10 }, // Tax Slab
    { wch: 12 }, // Taxable
    { wch: 10 }, // CGST
    { wch: 10 }, // SGST
    { wch: 10 }, // IGST
    { wch: 12 }, // Payment
    { wch: 12 }, // Due Date
    { wch: 20 }, // Categories
  ];

  XLSX.writeFile(workbook, `billsnap_export_${Date.now()}.xlsx`);
};

export const exportPDF = (bills, profile) => {
  if (!bills || bills.length === 0) return;
  
  const doc = new jsPDF('landscape');
  
  // Header
  doc.setFontSize(20);
  doc.setTextColor(79, 70, 229); // Primary color
  doc.text(profile?.businessName || 'BillSnap Expense Report', 14, 22);
  
  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  let yPos = 28;
  if (profile?.ownerName) {
    doc.text(`Owner: ${profile.ownerName}`, 14, yPos);
    yPos += 5;
  }
  if (profile?.gstin) {
    doc.text(`GSTIN: ${profile.gstin}`, 14, yPos);
    yPos += 5;
  }
  doc.text(`Generated on: ${new Date().toLocaleDateString('en-IN')}`, 14, yPos);
  
  const headers = [['Date', 'Vendor', 'Bill No.', 'Type', 'Tax Slab', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total', 'Status']];
  const data = bills.map(b => [
    b.date || '',
    b.vendorName || '',
    b.billNumber || '',
    (b.documentType || '').replace(' Note', '').replace(' Invoice', ''),
    b.taxSlab ? `${b.taxSlab}%` : '',
    b.taxableAmount ? `Rs. ${parseFloat(b.taxableAmount).toFixed(2)}` : '',
    b.cgst ? `Rs. ${parseFloat(b.cgst).toFixed(2)}` : '',
    b.sgst ? `Rs. ${parseFloat(b.sgst).toFixed(2)}` : '',
    b.igst ? `Rs. ${parseFloat(b.igst).toFixed(2)}` : '',
    `Rs. ${parseFloat(b.totalAmount || 0).toFixed(2)}`,
    b.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'
  ]);

  // Calculate Totals
  const totals = bills.reduce((acc, b) => {
    acc.total += parseFloat(b.totalAmount || 0);
    acc.cgst += parseFloat(b.cgst || 0);
    acc.sgst += parseFloat(b.sgst || 0);
    acc.igst += parseFloat(b.igst || 0);
    return acc;
  }, { total: 0, cgst: 0, sgst: 0, igst: 0 });

  data.push([
    '', 'GRAND TOTAL', '', '', '',
    '',
    `Rs. ${totals.cgst.toFixed(2)}`,
    `Rs. ${totals.sgst.toFixed(2)}`,
    `Rs. ${totals.igst.toFixed(2)}`,
    `Rs. ${totals.total.toFixed(2)}`,
    ''
  ]);

  autoTable(doc, {
    startY: yPos + 8,
    head: headers,
    body: data,
    theme: 'striped',
    headStyles: { fillColor: [79, 70, 229] },
    willDrawCell: function(data) {
      // Bold the last row (totals)
      if (data.row.index === data.table.body.length - 1) {
        doc.setFont('helvetica', 'bold');
      }
    }
  });

  doc.setFontSize(8);
  doc.setTextColor(150, 150, 150);
  doc.text('Powered by BillSnap', 14, doc.internal.pageSize.height - 10);

  doc.save(`billsnap_report_${Date.now()}.pdf`);
};
