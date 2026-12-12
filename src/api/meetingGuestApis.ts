import { baseUrl } from '../components/HomeScreenComponents';
import { fetchWithAuth } from '../utils/userTokenAuth';

const apiBase = `${baseUrl.replace(/\/+$/, '')}/users/online-classes`;

const readResponse = async <T>(response: Response): Promise<T> => {
  const result = await response.json();
  if (!response.ok || result.success === false) {
    throw new Error(result.message || `Request failed (${response.status}).`);
  }
  return result as T;
};

export const requestMeetingGuestAccess = async ({
  lectureId,
  inviteToken,
  displayName,
}: {
  lectureId: string;
  inviteToken: string;
  displayName: string;
}) => {
  const response = await fetch(
    `${apiBase}/${encodeURIComponent(lectureId)}/guest-requests`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteToken, displayName }),
    },
  );
  return readResponse<{
    success: true;
    requestToken: string;
    status: string;
  }>(response);
};

export const fetchMeetingGuestRequestStatus = async (requestToken: string) => {
  const response = await fetch(`${apiBase}/guest-requests/status`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${requestToken}` },
  });
  return readResponse<{
    success: true;
    status: string;
    sessionToken?: string;
    lectureId?: string;
    displayName?: string;
  }>(response);
};

export const fetchGuestMeetingInfo = async (sessionToken: string) => {
  const response = await fetch(`${apiBase}/guest-info`, {
    method: 'GET',
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
  return readResponse<{
    success: true;
    lecture: any;
    guest: {
      uid: string;
      firstname: string;
      lastname: string;
      username: string;
      tier: string;
      profilePic: string[];
      isExternalGuest: true;
    };
  }>(response);
};

export const fetchGuestAgoraToken = async (
  lectureId: string,
  sessionToken: string,
) => {
  const response = await fetch(
    `${baseUrl.replace(/\/+$/, '')}/v1/auth/guest-agora-token?lectureId=${encodeURIComponent(lectureId)}`,
    {
      method: 'GET',
      headers: { Authorization: `Bearer ${sessionToken}` },
    },
  );
  return readResponse<{
    success: true;
    appId: string;
    channel: string;
    uid: number;
    token: string;
    hostAgoraUid: number;
    canPublishAudio: boolean;
  }>(response);
};

export const fetchMeetingGuestRequests = async (lectureId: string) => {
  const response = await fetchWithAuth(
    `${apiBase}/${encodeURIComponent(lectureId)}/guest-requests`,
    { method: 'GET' },
  );
  return readResponse<{
    success: true;
    requests: Array<{
      requestId: string;
      guestId: string;
      displayName: string;
      status: 'waiting' | 'approved';
      createdAt: string;
    }>;
  }>(response);
};

export const decideMeetingGuestRequest = async (
  lectureId: string,
  requestId: string,
  decision: 'admit' | 'deny',
) => {
  const response = await fetchWithAuth(
    `${apiBase}/${encodeURIComponent(lectureId)}/guest-requests/${encodeURIComponent(requestId)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision }),
    },
  );
  return readResponse(response);
};

export const removeMeetingGuest = async (
  lectureId: string,
  requestId: string,
) => {
  const response = await fetchWithAuth(
    `${apiBase}/${encodeURIComponent(lectureId)}/guest-requests/${encodeURIComponent(requestId)}`,
    { method: 'DELETE' },
  );
  return readResponse(response);
};
