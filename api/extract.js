import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "Missing Key");
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash-lite" });

export const maxDuration = 60; // Allow 60 seconds max duration

// Translate raw Gemini SDK / HTTP errors into user-friendly messages
function translateGeminiError(error) {
  const msg = error?.message || '';
  const status = error?.status || 0;

  if (status === 429 || msg.includes('429') || /rate.?limit|quota.?exceed|too many request/i.test(msg))
    return { code: 'RATE_LIMIT', message: 'Gemini API rate limit reached. Please wait a moment and try again.' };

  if (status === 400 && /api.?key.*expir|expir.*api.?key|API_KEY_INVALID/i.test(msg))
    return { code: 'KEY_EXPIRED', message: 'The Gemini API key has expired. Please renew it in the Vercel dashboard.' };

  if (status === 403 || /permission.?denied|API_KEY_INVALID|invalid.?api.?key/i.test(msg))
    return { code: 'AUTH_ERROR', message: 'Invalid or missing Gemini API key. Check your environment variables.' };

  if (status === 503 || /overloaded|service.?unavailable|model.?not.?available/i.test(msg))
    return { code: 'MODEL_OVERLOADED', message: 'Gemini is currently overloaded. Please try again in a few seconds.' };

  if (status === 413 || /request.?too.?large|payload.?too.?large/i.test(msg))
    return { code: 'FILE_TOO_LARGE', message: 'Image file is too large to process. Try a smaller or lower-resolution photo.' };

  if (/No JSON|Malformed JSON/i.test(msg))
    return { code: 'PARSE_ERROR', message: 'Could not extract structured data from this image. Try a clearer photo.' };

  return { code: 'UNKNOWN', message: `Processing failed: ${msg || 'Unknown error'}` };
}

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

    const prompt = `Extract Indian bill/invoice data from this image as a raw JSON object. No markdown. Schema:
{"documentType":{"value":"Tax Invoice|Credit Note|Debit Note|Receipt|Other","confidence":"High|Medium|Low"},"vendorName":{"value":"","confidence":""},"billNumber":{"value":"","confidence":""},"linkedInvoiceNumber":{"value":"","confidence":""},"date":{"value":"YYYY-MM-DD","confidence":""},"totalAmount":{"value":"positive numeric only","confidence":""},"taxableAmount":{"value":"numeric before tax","confidence":""},"cgst":{"value":"","confidence":""},"sgst":{"value":"","confidence":""},"igst":{"value":"","confidence":""},"vendorGstin":{"value":"","confidence":""},"rawText":""}

Rules:
- documentType: match doc title → Tax Invoice/Credit Note/Debit Note/Receipt/Other
- linkedInvoiceNumber: CN/DN only — find "Against Invoice No." or similar reference
- vendorGstin: SELLER's GSTIN (top of doc near seller name). NEVER the buyer/customer GSTIN
- vendorName: SELLER/SHOP name at top, not the "Bill To" customer
- taxableAmount: amount before tax (may say Subtotal/Basic Amount)
- totalAmount: always positive; empty string if not found`;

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
    const { code, message } = translateGeminiError(error);
    const httpStatus = code === 'RATE_LIMIT' ? 429
      : code === 'AUTH_ERROR' || code === 'KEY_EXPIRED' ? 401
      : code === 'FILE_TOO_LARGE' ? 413
      : 500;
    return res.status(httpStatus).json({ error: message, code });
  }
}
