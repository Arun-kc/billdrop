import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "Missing Key");
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

export const maxDuration = 60; // Allow 60 seconds max duration

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === "INSERT_YOUR_GEMINI_API_KEY_HERE") {
      return res.status(500).json({ error: "API Key missing. Please update .env file." });
    }

    const { fileBuffer, mimeType } = req.body;

    if (!fileBuffer || !mimeType) {
      return res.status(400).json({ error: "No file provided in body." });
    }

    const filePart = {
      inlineData: {
        data: fileBuffer,
        mimeType
      },
    };

    const prompt = `
      You are an expert OCR and financial data extraction assistant specialized in Indian bills and invoices.
      Extract the following information from the provided image/document.
      Respond ONLY with a valid, raw JSON object matching this exact schema:
      {
        "vendorName": { "value": "Name of the SELLER / shop / supplier who issued this bill", "confidence": "High|Medium|Low" },
        "billNumber": { "value": "Extracted invoice/bill number", "confidence": "High|Medium|Low" },
        "date": { "value": "YYYY-MM-DD", "confidence": "High|Medium|Low" },
        "totalAmount": { "value": "Numeric value only e.g. 15500.00", "confidence": "High|Medium|Low" },
        "taxableAmount": { "value": "Numeric value only (subtotal before tax)", "confidence": "High|Medium|Low" },
        "cgst": { "value": "Numeric value only", "confidence": "High|Medium|Low" },
        "sgst": { "value": "Numeric value only", "confidence": "High|Medium|Low" },
        "igst": { "value": "Numeric value only", "confidence": "High|Medium|Low" },
        "vendorGstin": { "value": "The SELLER's / supplier's GSTIN (15 characters). This is the GSTIN of the party who issued the bill, typically shown near the seller's name or address at the TOP of the bill. Do NOT use the buyer's, customer's, or consignee's GSTIN even if it appears on the bill.", "confidence": "High|Medium|Low" },
        "rawText": "A quick concatenated string of all text found for searching"
      }

      IMPORTANT RULES:
      1. vendorGstin must be the SELLER's GSTIN — the entity that printed/wrote and issued this bill.
         Bills often show TWO GSTINs: one for the seller (top of bill, near their address) and one for the buyer/customer (middle of bill, near "Bill To" or "Buyer"). Always pick the SELLER's.
      2. vendorName is the SELLER/SHOP name — NOT the customer name, not a "Bill To" name.
      3. For handwritten bills, the seller name is usually at the very top. The buyer may be written below.
      4. taxableAmount is the amount BEFORE taxes (may be labeled "Subtotal", "Taxable Value", "Basic Amount").
      5. If a field is not found or not applicable (e.g. igst for intra-state), provide an empty string for value.
      6. Do not return markdown code blocks. Return strictly the JSON object.
    `;

    const result = await model.generateContent([prompt, filePart]);
    const response = await result.response;
    let text = response.text().trim();

    // Strip markdown code fences if present (e.g. ```json ... ```)
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // Robustly extract the top-level JSON object by tracking brace depth.
    // Using lastIndexOf('}') is unreliable because rawText may contain '}' characters.
    const firstBrace = text.indexOf('{');
    if (firstBrace === -1) throw new Error('No JSON object found in model response.');
    let depth = 0;
    let inString = false;
    let escape = false;
    let endIdx = -1;
    for (let i = firstBrace; i < text.length; i++) {
      const ch = text[i];
      if (escape) { escape = false; continue; }
      if (ch === '\\' && inString) { escape = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (!inString) {
        if (ch === '{') depth++;
        else if (ch === '}') {
          depth--;
          if (depth === 0) { endIdx = i; break; }
        }
      }
    }
    if (endIdx === -1) throw new Error('Malformed JSON: unmatched braces in model response.');
    text = text.substring(firstBrace, endIdx + 1);

    const jsonData = JSON.parse(text);
    return res.status(200).json(jsonData);

  } catch (error) {
    console.error("Extraction error:", error);
    return res.status(500).json({ error: error.message || "Failed to process document." });
  }
}
