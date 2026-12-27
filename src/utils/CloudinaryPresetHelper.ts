import {
  uploadMediaToUpstash,
  uploadMediaToUpstashWithProgress,
  type MediaResourceType,
} from './upstashUpload';

/**
 * Legacy helper names kept for backwards compatibility across existing screens.
 * ALL uploads (images, documents, videos) now store in Upstash Blob through the
 * backend `/v1/secure/uploads/blob` endpoint.
 */
export const uploadToUpstash = uploadMediaToUpstash;
export const uploadToUpstashWithProgress = uploadMediaToUpstashWithProgress;

export const uploadToCloudinaryWithProgress = async (
  fileUri: string,
  folder: string = 'uploads',
  mediaType: MediaResourceType = 'image',
  onProgress?: (fraction: number) => void,
): Promise<string> =>
  uploadMediaToUpstashWithProgress(fileUri, folder, mediaType, onProgress);

export const uploadToCloudinary = async (
  fileUri: string,
  folder: string = 'uploads',
  mediaType: MediaResourceType = 'image',
): Promise<string> => uploadMediaToUpstash(fileUri, folder, mediaType);

export const uploadToFirebase = async (
  fileUri: string,
  folder: string = 'uploads',
): Promise<string> => uploadMediaToUpstash(fileUri, folder, 'auto');

export const uploadFileToFirebaseClient = async (
  fileUri: string,
  folder: string = 'digital-products',
) => {
  try {
    const url = await uploadMediaToUpstash(fileUri, folder, 'auto');
    return {
      success: true,
      message: 'Asset uploaded successfully.',
      data: { permanentUrl: url },
    };
  } catch (error: any) {
    console.error('Upstash Blob Upload Error:', error);
    return {
      success: false,
      message: error?.message || 'Network exception encountered during upload.',
      data: null,
    };
  }
};
