export const extractBillData = async (file) => {
  // Simulate network delay (e.g. 3-4 seconds)
  await new Promise(resolve => setTimeout(resolve, 3500));
  
  // Return mock structured data with confidence scores
  return {
    vendorName: { value: 'Sharma Enterprises', confidence: 'High' },
    billNumber: { value: 'INV-2023-085', confidence: 'High' },
    date: { value: '2023-10-15', confidence: 'Medium' }, // YYYY-MM-DD format
    totalAmount: { value: '15500.00', confidence: 'High' },
    taxableAmount: { value: '13135.59', confidence: 'Medium' },
    cgst: { value: '1182.20', confidence: 'Low' },
    sgst: { value: '1182.20', confidence: 'Low' },
    igst: { value: '0.00', confidence: 'High' },
    vendorGstin: { value: '27AABCS1429B1Z', confidence: 'High' },
    rawText: "SHARMA ENTERPRISES\n123 Market Road\nINV-2023-085\nDate: 15/10/2023\nTotal: Rs 15,500\nGSTIN: 27AABCS1429B1Z\nTaxable: 13135.59 CGST: 9% SGST: 9%", // Fictional OCR text map
  };
};
