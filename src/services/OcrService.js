// Compresses an image File to a JPEG at reduced quality/size before upload.
// This keeps the base64 payload well under Vercel's 4.5 MB body limit.
const compressImage = (file) =>
  new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const MAX_DIM = 1800;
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
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => resolve(new File([blob], file.name || 'image.jpg', { type: 'image/jpeg' })),
        'image/jpeg',
        0.82
      );
    };
    img.onerror = () => resolve(file);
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
  const processedFile = file.type === 'application/pdf' ? file : await compressImage(file);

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
