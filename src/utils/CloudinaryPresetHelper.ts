import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage, ensureFirebaseUploadSession } from "../services/firebaseConfig";
import { appendFile, mimeFromUri, uploadExtension } from './formDataFile';
import { appendCloudinarySignature, getCloudinarySignature } from './secureApi';

export const uploadToFirebase = async (fileUri: string, folder: string = "uploads") => {
  try {
    await ensureFirebaseUploadSession();
    const response = await fetch(fileUri);
    const blob = await response.blob();
    const filename = fileUri.split('/').pop() || Date.now().toString();
    const fileExtension = filename.split('.').pop();
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExtension}`;
    const storageRef = ref(storage, `${folder}/${uniqueName}`);
    const snapshot = await uploadBytes(storageRef, blob);
    const downloadURL = await getDownloadURL(snapshot.ref);
    return downloadURL;
  } catch (error) {
    console.error("Firebase Upload Error:", error);
    throw error;
  }
};
export const uploadFileToFirebaseClient = async (fileUri: string, folder: string = "digital-products") => {
  try {
    await ensureFirebaseUploadSession();
    const filename = fileUri.split('/').pop() || `${Date.now()}.mp4`;
    const fileExtension = filename.split('.').pop() || 'dat';
    const uniqueName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExtension}`;
    
    const storageRef = ref(storage, `${folder}/${uniqueName}`);

    const response = await fetch(fileUri);
    const fileBlob = await response.blob();

    const snapshot = await uploadBytes(storageRef, fileBlob);
    const downloadURL = await getDownloadURL(snapshot.ref);
    return {
      success: true,
      message: 'Asset uploaded successfully.',
      data: { permanentUrl: downloadURL },
    };

  } catch (error: any) {
    console.error("Firebase Web SDK Client Upload Error:", error);
    return {
      success: false,
      message: error?.message || 'Network exception encountered during client upload.',
      data: null,
    };
  }
};
/**
 * Cloudinary upload that reports byte progress (0–1) through `onProgress`.
 * Uses XMLHttpRequest because fetch exposes no upload progress events.
 */
export const uploadToCloudinaryWithProgress = async (
  fileUri: string,
  folder: string = 'uploads',
  mediaType: 'image' | 'video' = 'image',
  onProgress?: (fraction: number) => void,
): Promise<string> => {
  const fileExtension = uploadExtension(fileUri, mediaType);
  // Short-lived signature from the backend: fixes the folder, file name and
  // allowed formats, so the upload can't be repurposed.
  const sig = await getCloudinarySignature(folder, mediaType);

  const formData = new FormData();
  // On web this reads the blob: URI into a File (see utils/formDataFile).
  await appendFile(formData, 'file', {
    uri: fileUri,
    type: mimeFromUri(fileUri, mediaType),
    name: `${sig.public_id}.${fileExtension}`,
  });
  appendCloudinarySignature(formData, sig);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`);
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
        // handled below
      }
      if (xhr.status >= 200 && xhr.status < 300 && data?.secure_url) {
        onProgress?.(1);
        resolve(data.secure_url);
      } else {
        reject(new Error(data?.error?.message || 'Cloudinary upload failed'));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading media'));
    xhr.ontimeout = () => reject(new Error('Media upload timed out'));
    xhr.send(formData);
  });
};

/** Image upload to Cloudinary using a short-lived signature from the backend. */
export const uploadToCloudinary = async (
  fileUri: string, 
  folder: string = "uploads"
) => {
  try {
    const fileExtension = uploadExtension(fileUri, 'image');
    const sig = await getCloudinarySignature(folder, 'image');
    const formData = new FormData();
    await appendFile(formData, 'file', {
      uri: fileUri,
      type: mimeFromUri(fileUri, 'image'),
      name: `${sig.public_id}.${fileExtension}`,
    });
    appendCloudinarySignature(formData, sig);
    const cloudinaryResponse = await fetch(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/auto/upload`,
      {
        method: "POST",
        body: formData,
      }
    );

    const data = await cloudinaryResponse.json();

    if (!cloudinaryResponse.ok) {
      throw new Error(data.error?.message || "Cloudinary upload failed");
    }
    return data.secure_url;
  } catch (error) {
    console.error("Cloudinary Upload Error:", error);
    throw error;
  }
};