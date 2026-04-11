// Enhances a bill image for OCR readability, then compresses it.
// Enhancement: boosts contrast + brightness so blurry/dim text becomes darker
// against a lighter background — significantly improves Gemini's read rate on
// shaky phone photos or low-light receipts.
const enhanceAndCompressImage = (file) =>
  new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      // Higher resolution cap than before — more pixels = more text detail for Gemini
      const MAX_DIM = 2200;
      let { width, height } = img;
      if (width > MAX_DIM || height > MAX_DIM) {
        if (width > height) {
          height = Math.round((height / width) * MAX_DIM);
          width = MAX_DIM;
        } else {
          width = Math.round((width / height) * MAX_DIM);
          height = MAX_DIM;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      // --- Pixel-level image enhancement ---
      // We boost contrast and brightness using a standard linear transform:
      //   newValue = clamp(alpha * oldValue + beta)
      // alpha > 1 increases contrast (spreads dark/light apart)
      // beta > 0 increases brightness (shifts mid-tones up)
      // For blurry bill photos: alpha=1.3, beta=15 works well —
      // it darkens already-dark ink further while brightening the white paper,
      // making text more legible for the vision model.
      const CONTRAST = 1.3;   // 1.0 = no change; increase to sharpen contrast
      const BRIGHTNESS = 15;  // 0 = no change; increase to brighten overall

      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        data[i]     = Math.min(255, Math.max(0, CONTRAST * data[i]     + BRIGHTNESS)); // R
        data[i + 1] = Math.min(255, Math.max(0, CONTRAST * data[i + 1] + BRIGHTNESS)); // G
        data[i + 2] = Math.min(255, Math.max(0, CONTRAST * data[i + 2] + BRIGHTNESS)); // B
        // Alpha (data[i+3]) is untouched
      }
      ctx.putImageData(imageData, 0, 0);

      // Slightly higher JPEG quality (0.88) since we're relying on detail for OCR
      canvas.toBlob(
        (blob) => resolve(new File([blob], file.name || 'image.jpg', { type: 'image/jpeg' })),
        'image/jpeg',
        0.88
      );
    };
    img.onerror = () => resolve(file); // fallback: send as-is
    img.src = objectUrl;
  });

// Converts a File/Blob to a base64 data URL for persistent storage.
const fileToBase64DataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result); // full data URL: "data:image/jpeg;base64,..."
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export const extractBillData = async (file) => {
  // PDFs can't be canvas-compressed — only compress images
  const processedFile = file.type === 'application/pdf' ? file : await enhanceAndCompressImage(file);

  // Capture the compressed image as a persistent data URL for storage
  // We do this here so we reuse the same compressed file that goes to the API
  const imageBase64 = file.type === 'application/pdf' ? null : await fileToBase64DataUrl(processedFile);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(processedFile);
    reader.onload = async () => {
      const base64String = reader.result.split(',')[1];
      const mimeType = processedFile.type;

      try {
        const response = await fetch('/api/extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileBuffer: base64String, mimeType }),
        });

        if (!response.ok) {
          let errorMsg = 'Failed to extract data. Please try again.';
          let errorCode = 'UNKNOWN';
          try {
            const errorData = await response.json();
            if (errorData.error) errorMsg = errorData.error;
            if (errorData.code) errorCode = errorData.code;
          } catch (e) { /* ignore JSON parse failures */ }
          const err = new Error(errorMsg);
          err.code = errorCode;
          throw err;
        }

        const extractedData = await response.json();
        // Return both the extraction result AND the stored image
        resolve({ extractedData, imageBase64 });
      } catch (error) {
        console.error('Error during OCR extraction:', error);
        reject(error);
      }
    };
    reader.onerror = (error) => reject(error);
  });
};
