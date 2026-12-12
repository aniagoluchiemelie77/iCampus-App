import { createContext, useContext, useRef, useEffect } from 'react';
import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { refreshSessionToken } from '../utils/userTokenAuth';
export interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

export const SocketContext = createContext<SocketContextType | null>(null);

interface UseSocketConnectionProps {
  baseUrl: string;
  userId?: string | number | null;
  guestToken?: string | null;
}

// The server rejects handshakes without a valid access token; after an
// expired token we refresh once and reconnect, then give up until the next
// mount so a revoked session doesn't loop.
const MAX_AUTH_RETRIES = 1;

export const useSocketConnection = ({
  baseUrl,
  userId,
  guestToken,
}: UseSocketConnectionProps) => {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!baseUrl || (!userId && !guestToken)) return;

    let authRetries = 0;
    const socket = io(baseUrl, {
      transports: ['websocket'],
      // Called on every (re)connect, so a refreshed token is picked up.
      auth: cb => {
        if (guestToken) {
          cb({ guestToken });
          return;
        }
        AsyncStorage.getItem('accessToken')
          .then(token => cb({ token }))
          .catch(() => cb({}));
      },
    });

    socket.on('connect', () => {
      authRetries = 0;
    });
    socket.on('connect_error', async error => {
      if (guestToken) return;
      if (error?.message !== 'unauthorized' || authRetries >= MAX_AUTH_RETRIES) return;
      authRetries += 1;
      try {
        await refreshSessionToken();
        socket.connect();
      } catch {
        // Session is gone; fetchWithAuth handles logging out.
      }
    });

    socketRef.current = socket;
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [baseUrl, userId, guestToken]);

  return socketRef;
};
export const useSocket = () => {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
};
