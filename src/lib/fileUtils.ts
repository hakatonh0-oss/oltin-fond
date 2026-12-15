export async function processAvatarImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Rasm faqat JPG yoki PNG formatida bo‘lishi kerak.');
  }
  const dataUrl = await readFileAsDataUrl(file);
  return compressImageDataUrl(dataUrl, 400, 0.8);
}

export async function processCertificateFile(file: File): Promise<{
  dataUrl: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/jpg' | 'image/png';
  fileName: string;
  fileSize: number;
}> {
  const allowed = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
  if (!allowed.includes(file.type)) {
    throw new Error('Faqat PDF, JPG, JPEG va PNG formatdagi hujjatlar qabul qilinadi.');
  }

  let dataUrl = await readFileAsDataUrl(file);
  let mimeType = file.type as 'application/pdf' | 'image/jpeg' | 'image/jpg' | 'image/png';

  if (mimeType !== 'application/pdf') {
    dataUrl = await compressImageDataUrl(dataUrl, 1400, 0.82);
    mimeType = 'image/jpeg';
  }

  if (dataUrl.length > 880000) {
    throw new Error(
      'Fayl hajmi juda katta (850 KB dan oshmasligi kerak). Iltimos, PDF faylni siqing yoki rasm sifatida yuklang.'
    );
  }

  return {
    dataUrl,
    mimeType,
    fileName: file.name.slice(0, 180),
    fileSize: file.size,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Faylni o‘qib bo‘lmadi.'));
      }
    };
    reader.onerror = () => reject(new Error('Faylni o‘qishda xatolik yuz berdi.'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(
  dataUrl: string,
  maxDim: number,
  quality: number
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('Rasmni qayta ishlashda xatolik.'));
    img.src = dataUrl;
  });
}

export function triggerDataUrlDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
