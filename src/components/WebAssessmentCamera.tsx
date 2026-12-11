import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

export interface WebAssessmentCameraHandle {
  start: () => Promise<void>;
  capture: () => Promise<string>;
}

interface Props {
  active: boolean;
}

const cameraError = (error: any) => {
  if (error?.name === 'NotAllowedError') {
    return 'Allow camera access in your browser settings, then retry.';
  }
  if (error?.name === 'NotFoundError') {
    return 'No camera was found on this device.';
  }
  if (error?.name === 'NotReadableError') {
    return 'The camera is in use by another application.';
  }
  return 'The camera could not be opened.';
};

export const WebAssessmentCamera = forwardRef<WebAssessmentCameraHandle, Props>(
  function WebAssessmentCamera({ active }, ref) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [ready, setReady] = useState(false);

    const startCamera = async () => {
      if (streamRef.current) return;
      try {
        const media = (globalThis as any).navigator?.mediaDevices;
        if (!media?.getUserMedia) throw new Error('unsupported');
        const stream = await media.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setReady(true);
        setError(null);
      } catch (caught) {
        const message = cameraError(caught);
        setError(message);
        throw new Error(message);
      }
    };

    useEffect(() => {
      if (!active) {
        streamRef.current
          ?.getTracks()
          .forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
        setReady(false);
        return;
      }

      void startCamera().catch(() => {});
      return () => {
        streamRef.current
          ?.getTracks()
          .forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
      };
    }, [active]);

    useImperativeHandle(
      ref,
      () => ({
        start: startCamera,
        capture: async () => {
          const video = videoRef.current;
          if (!video || !ready || video.readyState < 2) {
            throw new Error('Camera is not ready.');
          }
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 480;
          const context = canvas.getContext('2d');
          if (!context) throw new Error('Could not capture camera image.');
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', 0.82);
        },
      }),
      [ready, startCamera],
    );

    return (
      <View style={styles.container}>
        {error ? (
          <View style={styles.message}>
            <MaterialIcons name="videocam-off" size={24} color="#fff" />
            <Text style={styles.error}>{error}</Text>
          </View>
        ) : !ready ? (
          <View style={styles.message}>
            <ActivityIndicator color="#fff" />
            <Text style={styles.label}>Opening camera...</Text>
          </View>
        ) : null}
        {React.createElement('video', {
          ref: videoRef,
          muted: true,
          playsInline: true,
          autoPlay: true,
          style: { width: '100%', height: '100%', objectFit: 'cover' },
        })}
        {ready && (
          <View style={styles.badge}>
            <View style={styles.dot} />
            <Text style={styles.badgeText}>PROCTORED</Text>
          </View>
        )}
      </View>
    );
  },
);

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#111827',
  },
  message: {
    ...StyleSheet.absoluteFill,
    zIndex: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
  },
  label: { color: '#fff', fontSize: 12, fontWeight: '700' },
  error: { color: '#fff', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  badge: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,.72)',
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#ef4444' },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
});
