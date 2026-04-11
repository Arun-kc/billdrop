// Compresses an image File to a JPEG at reduced quality/size before upload.
// This keeps the base64 payload well under Vercel's 4.5 MB body limit.
const compressImage = (file) =>
  new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      // Limit longest dimension to 1800px — enough for OCR, small enough for fast upload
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
        0.82 // 82% quality — sharp enough for OCR, ~3-4x smaller than camera defaults
      );
    };
    img.onerror = () => resolve(file); // fallback: use original if compression fails
    img.src = objectUrl;
  });

export const extractBillData = async (file) => {
  // PDFs can't be canvas-compressed — only compress images
  const processedFile = file.type === 'application/pdf' ? file : await compressImage(file);

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(processedFile);
    reader.onload = async () => {
      const base64String = reader.result.split(',')[1];
      const mimeType = processedFile.type;

      try {
        const response = await fetch('/api/extract', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fileBuffer: base64String, mimeType }),
        });

        if (!response.ok) {
          let errorMsg = 'Failed to extract data';
          try {
            const errorData = await response.json();
            if (errorData.error) errorMsg = errorData.error;
          } catch (e) { }
          throw new Error(errorMsg);
        }

        const data = await response.json();
        resolve(data);
      } catch (error) {
        console.error('Error during OCR extraction:', error);
        reject(error);
      }
    };
    reader.onerror = (error) => reject(error);
  });
};
