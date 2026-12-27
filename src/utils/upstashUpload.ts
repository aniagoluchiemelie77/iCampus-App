import AsyncStorage from '@react-native-async-storage/async-storage';
import { BACKEND_URL } from '../config/environment';
import { appendFile, mimeFromUri, uploadExtension } from './formDataFile';
import { refreshSessionToken } from './userTokenAuth';

export type MediaResourceType = 'image' | 'video' | 'document' | 'auto';

const UPLOAD_URL = `${BACKEND_URL.replace(/\/+$/, '')}/v1/secure/uploads/blob`;

const sendUploadXhr = (
  formData: FormData,
  token: string | null,
  onProgress?: (fraction: number) => void,
): Promise<{ status: number; data: any }> =>
  new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', UPLOAD_URL);
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(1, event.loaded / event.total));
      }
    };
    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        // handled by caller
      }
      resolve({ status: xhr.status, data });
    };
    xhr.onerror = () => reject(new Error('Network error while uploading media.'));
    xhr.ontimeout = () => reject(new Error('Media upload timed out.'));
    xhr.send(formData);
  });

/**
 * Universal Upstash Blob media uploader for images, documents, and videos.
 * Streams through the authenticated backend endpoint `/v1/secure/uploads/blob`
 * (anonymous signup photo uploads are allowed for image/* in "uploads").
 */
export const uploadMediaToUpstashWithProgress = async (
  fileUri: string,
  folder: string = 'uploads',
  mediaType: MediaResourceType = 'auto',
  onProgress?: (fraction: number) => void,
  fileName?: string,
): Promise<string> => {
  const docMimeByExt: Record<string, string> = {
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ppt: 'application/vnd.ms-powerpoint',
    pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    xls: 'application/vnd.ms-excel',
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    txt: 'text/plain',
    csv: 'text/csv',
    zip: 'application/zip',
  };
  const effectiveType: 'image' | 'video' | 'file' =
    mediaType === 'video' ? 'video' : mediaType === 'document' ? 'file' : 'image';
  const ext = uploadExtension(fileUri, effectiveType === 'file' ? 'image' : effectiveType);
  const resolvedName = fileName || `upload-${Date.now()}.${ext || 'bin'}`;
  const mime =
    mediaType === 'document'
      ? docMimeByExt[ext.toLowerCase()] || mimeFromUri(fileUri, 'file')
      : mimeFromUri(fileUri, effectiveType === 'video' ? 'video' : 'image');

  const formData = new FormData();
  await appendFile(formData, 'file', {
    uri: fileUri,
    type: mime,
    name: resolvedName,
  });
  formData.append('folder', folder);
  formData.append('resourceType', mediaType);

  let token = await AsyncStorage.getItem('accessToken');
  let res = await sendUploadXhr(formData, token, onProgress);

  if (res.status === 401 && token) {
    try {
      token = await refreshSessionToken();
      res = await sendUploadXhr(formData, token, onProgress);
    } catch {
      // fall through to error below
    }
  }

  const url = res.data?.url || res.data?.secure_url;
  if (res.status >= 200 && res.status < 300 && typeof url === 'string' && url) {
    onProgress?.(1);
    return url;
  }
  throw new Error(res.data?.error || res.data?.message || 'Media upload failed.');
};

export const uploadMediaToUpstash = async (
  fileUri: string,
  folder: string = 'uploads',
  mediaType: MediaResourceType = 'auto',
  fileName?: string,
): Promise<string> =>
  uploadMediaToUpstashWithProgress(fileUri, folder, mediaType, undefined, fileName);
