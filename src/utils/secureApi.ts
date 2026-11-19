import AsyncStorage from '@react-native-async-storage/async-storage';
import { BACKEND_URL } from '../config/environment';
import { refreshSessionToken } from './userTokenAuth';

/**
 * Calls to /v1/secure/* on the backend: the server-side replacements for
 * things the app used to do with private keys bundled into it (Gemini,
 * GitHub client secret, Cloudinary unsigned preset, exchange-rate and
 * APIVerve keys). Anything in the app bundle can be extracted, so those keys
 * now live only on the server.
 */
const secureUrl = (path: string) => `${BACKEND_URL}/v1/secure/${path.replace(/^\/+/, '')}`;

/**
 * fetch with the session token when there is one (some calls, like the
 * signup photo upload, run before sign-in). Unlike fetchWithAuth it does not
 * force a JSON Content-Type, so FormData bodies work.
 */
export const secureFetch = async (path: string, init: RequestInit = {}): Promise<Response> => {
  const send = (token: string | null) =>
    fetch(secureUrl(path), {
      ...init,
      headers: {
        ...(init.body && !(init.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers || {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  const token = await AsyncStorage.getItem('accessToken');
  const response = await send(token);
  if (response.status !== 401 || !token) return response;
  try {
    return await send(await refreshSessionToken());
  } catch {
    return response;
  }
};

const readJson = async (response: Response) => {
  try {
    return await response.json();
  } catch {
    return {};
  }
};

// ---------------------------------------------------------------------------
// Cloudinary signed uploads
// ---------------------------------------------------------------------------
export interface CloudinarySignature {
  cloudName: string;
  apiKey: string;
  signature: string;
  timestamp: number;
  folder: string;
  public_id: string;
  allowed_formats: string;
  upload_preset?: string;
}

export const getCloudinarySignature = async (
  folder: string,
  resourceType: 'image' | 'video' | 'raw' | 'auto' = 'image',
): Promise<CloudinarySignature> => {
  const response = await secureFetch('uploads/cloudinary-signature', {
    method: 'POST',
    body: JSON.stringify({ folder, resourceType }),
  });
  const data = await readJson(response);
  if (!response.ok || !data.signature) {
    throw new Error(data.error || 'Could not prepare the upload. Please try again.');
  }
  return data as CloudinarySignature;
};

/** Adds the signed parameters to an upload form (the file is added by the caller). */
export const appendCloudinarySignature = (form: FormData, sig: CloudinarySignature) => {
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  form.append('public_id', sig.public_id);
  form.append('allowed_formats', sig.allowed_formats);
  if (sig.upload_preset) form.append('upload_preset', sig.upload_preset);
};

// ---------------------------------------------------------------------------
// GitHub OAuth code exchange
// ---------------------------------------------------------------------------
export const exchangeGithubCode = async (params: {
  code: string;
  codeVerifier?: string;
  redirectUri: string;
}): Promise<string> => {
  const response = await secureFetch('github/exchange', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  const data = await readJson(response);
  if (!response.ok || !data.accessToken) {
    throw new Error(data.error || 'GitHub sign-in failed. Please try again.');
  }
  return data.accessToken as string;
};

// ---------------------------------------------------------------------------
// Exchange rates and card BIN lookup
// ---------------------------------------------------------------------------
export const fetchUsdRates = async (): Promise<Record<string, number> | null> => {
  const response = await secureFetch('exchange-rates');
  if (!response.ok) return null;
  const data = await readJson(response);
  return data?.conversion_rates || null;
};

export const lookupCardBin = async (bin: string) => {
  const response = await secureFetch(`cards/bin/${encodeURIComponent(bin)}`);
  if (!response.ok) return null;
  return readJson(response);
};

// ---------------------------------------------------------------------------
// Firebase Auth session for direct Storage uploads
// ---------------------------------------------------------------------------
export const fetchFirebaseCustomToken = async (): Promise<string> => {
  const response = await secureFetch('firebase-token', { method: 'POST' });
  const data = await readJson(response);
  if (!response.ok || !data.token) {
    throw new Error(data.error || 'Could not start a secure upload session.');
  }
  return data.token as string;
};
