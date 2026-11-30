import imageCompression from 'browser-image-compression';

/**
 * Compress an image file before uploading to Supabase Storage.
 * Targets max 1MB, 1920px max dimension.
 */
export async function compressImage(file: File): Promise<File> {
  const options = {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
    fileType: 'image/jpeg' as const,
  };

  try {
    const compressed = await imageCompression(file, options);
    return compressed;
  } catch (error) {
    console.error('Image compression failed:', error);
    return file;
  }
}
