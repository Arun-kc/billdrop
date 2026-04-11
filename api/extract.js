import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "Missing Key");

export const maxDuration = 60;

// Model waterfall — tried in order on 429 rate limit.
// Each model has its own independent quota, so rotating multiplies effective RPM.
// All models below were verified against this API key via ListModels + generateContent probe.
const MODEL_WATERFALL = [
  'gemini-2.5-flash-lite',    // Primary: fastest, cheapest — verified OK
  'gemini-2.0-flash-lite',    // Fallback 1: lighter 2.0 model — separate quota
  'gemini-2.0-flash',         // Fallback 2: solid 2.0, wider quota
  'gemini-2.5-flash',         // Fallback 3: more capable, verified OK
  'gemini-flash-lite-latest', // Final: alias tracking latest lite release
];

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

function isRateLimit(error) {
  const msg = error?.message || '';
  const status = error?.status || 0;
  return status === 429 || msg.includes('429') || /rate.?limit|quota.?exceed|too many request/i.test(msg);
}

// Try each model in the waterfall. Only advance to the next on a rate limit error.
// All other errors (auth, parse, overload) are thrown immediately — no point retrying.
async function generateWithFallback(prompt, filePart) {
  let lastError = null;

  for (const modelName of MODEL_WATERFALL) {
    try {
      console.log(`[BillSnap] Trying model: ${modelName}`);
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent([prompt, filePart]);
      console.log(`[BillSnap] Success with model: ${modelName}`);
      return result.response.text().trim();
    } catch (err) {
      if (isRateLimit(err)) {
        console.warn(`[BillSnap] Rate limit on ${modelName}, trying next…`);
        lastError = err;
        continue; // try next model
      }
      // Not a rate limit — surface immediately
      throw err;
    }
  }

  // All models exhausted
  console.error('[BillSnap] All models rate-limited.');
  throw lastError;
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

    const filePart = { inlineData: { data: fileBuffer, mimeType } };

    const prompt = `You are an expert Indian invoice OCR assistant. Extract data from this bill/invoice photo as a raw JSON object. No markdown fences.

The photo may be slightly blurry, shaky, or low-light (taken by a non-technical user on a phone). Use every available inference strategy to extract data:
- If a character is unclear, infer it from context (e.g., known Indian price formats like ₹X,XXX.XX, or GSTIN structure: 2-digit state code + 10-digit PAN + 1 char + Z + 1 char)
- Use symmetry: for intra-state invoices, CGST amount always equals SGST amount — use one to verify/infer the other
- Use math: if taxable amount and tax rate are visible, compute missing tax amounts
- For partial text, make your best guess and set confidence to "Low"
- Only leave a field completely empty ("") if it is truly not present in the document

Schema (return raw JSON only):
{"documentType":{"value":"Tax Invoice|Credit Note|Debit Note|Receipt|Other","confidence":"High|Medium|Low"},"vendorName":{"value":"","confidence":""},"billNumber":{"value":"","confidence":""},"linkedInvoiceNumber":{"value":"","confidence":""},"date":{"value":"YYYY-MM-DD","confidence":""},"totalAmount":{"value":"positive numeric only","confidence":""},"taxSlab":{"value":"0, 5, 12, 18, 28, or Mixed","confidence":""},"taxableAmount":{"value":"numeric before tax","confidence":""},"cgst":{"value":"","confidence":""},"sgst":{"value":"","confidence":""},"igst":{"value":"","confidence":""},"vendorGstin":{"value":"","confidence":""},"rawText":""}

Extraction rules:
- documentType: match document title → Tax Invoice/Credit Note/Debit Note/Receipt/Other
- linkedInvoiceNumber: only for CN/DN — find "Against Invoice No." or similar
- vendorGstin: SELLER's GSTIN only (at the top, near seller name). NEVER the buyer/customer GSTIN. GSTINs follow: 2-digit state code + 5-letter PAN name + 4 digits + 1 letter + 1 char + Z + 1 char
- vendorName: SELLER/SHOP name at the top, not the "Bill To" customer
- taxSlab: identify the overall GST rate (e.g., 5, 12, 18, 28). Return "Mixed" if multiple rates exist
- taxableAmount: amount before tax (may say Subtotal / Basic Amount / Assessable Value)
- totalAmount: always positive; use math (taxable + cgst + sgst + igst) to verify
- For blurry numbers: use surrounding context (₹ symbols, column alignment, printed totals) to infer values`;

    let text = await generateWithFallback(prompt, filePart);

    // Strip markdown code fences if present (e.g. ```json ... ```)
    text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

    // Robustly extract the top-level JSON object by tracking brace depth.
    const firstBrace = text.indexOf('{');
    if (firstBrace === -1) throw new Error('No JSON object found in model response.');
    let depth = 0, inString = false, escape = false, endIdx = -1;
    for (let i = firstBrace; i < text.length; i++) {
      const ch = text[i];
      if (escape) { escape = false; continue; }
      if (ch === '\\' && inString) { escape = true; continue; }
      if (ch === '"') { inString = !inString; continue; }
      if (!inString) {
        if (ch === '{') depth++;
        else if (ch === '}') { depth--; if (depth === 0) { endIdx = i; break; } }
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
