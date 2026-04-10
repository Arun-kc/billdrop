export const extractBillData = async (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = async () => {
      const base64String = reader.result.split(',')[1];
      const mimeType = file.type;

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
