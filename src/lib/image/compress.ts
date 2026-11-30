import imageCompression from 'browser-image-compression';

/**
 * Compress a photo before analysis/upload. Targets ~0.8MB, max 1600px.
 * useWebWorker is false on purpose: the worker script is downloaded from a CDN,
 * which fails offline (and the offline queue needs compression to work offline).
 */
export async function compressImage(file: File): Promise<File> {
  const options = {
    maxSizeMB: 0.8,
    maxWidthOrHeight: 1600,
    useWebWorker: false,
    fileType: 'image/jpeg' as const,
  };

  try {
    return await imageCompression(file, options);
  } catch (error) {
    console.error('Image compression failed:', error);
    return file;
  }
}
