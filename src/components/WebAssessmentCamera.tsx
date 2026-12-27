import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';

export interface WebRecordedVideo {
  uri: string;
  name: string;
  type: string;
}

export interface WebAssessmentCameraHandle {
  start: () => Promise<void>;
  capture: () => Promise<string>;
  startRecording: () => void;
  stopRecording: () => Promise<WebRecordedVideo | null>;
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

const pickWebMimeType = () => {
  const MR = (globalThis as any).MediaRecorder;
  if (!MR?.isTypeSupported) return '';
  for (const type of ['video/webm;codecs=vp8', 'video/webm', 'video/mp4']) {
    if (MR.isTypeSupported(type)) return type;
  }
  return '';
};

export const WebAssessmentCamera = forwardRef<WebAssessmentCameraHandle, Props>(
  function WebAssessmentCamera({ active }, ref) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const recorderRef = useRef<any>(null);
    const chunksRef = useRef<Blob[]>([]);
    const recordedUrlRef = useRef<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [ready, setReady] = useState(false);
    const [recording, setRecording] = useState(false);

    const stopRecordingInternal = useCallback(
      (): Promise<WebRecordedVideo | null> =>
        new Promise(resolve => {
          const recorder = recorderRef.current;
          if (!recorder || recorder.state === 'inactive') {
            recorderRef.current = null;
            setRecording(false);
            resolve(null);
            return;
          }
          const mimeType = recorder.mimeType || 'video/webm';
          const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
          recorder.onstop = () => {
            recorderRef.current = null;
            setRecording(false);
            const parts = chunksRef.current;
            chunksRef.current = [];
            if (!parts.length) {
              resolve(null);
              return;
            }
            const blob = new Blob(parts, { type: mimeType });
            const browserUrl = (globalThis as any).URL;
            if (recordedUrlRef.current && browserUrl?.revokeObjectURL) {
              browserUrl.revokeObjectURL(recordedUrlRef.current);
            }
            const uri = browserUrl.createObjectURL(blob);
            recordedUrlRef.current = uri;
            resolve({
              uri,
              name: `proctoring-${Date.now()}.${ext}`,
              type: mimeType.split(';')[0],
            });
          };
          recorder.onerror = () => {
            recorderRef.current = null;
            chunksRef.current = [];
            setRecording(false);
            resolve(null);
          };
          try {
            recorder.stop();
          } catch {
            recorderRef.current = null;
            chunksRef.current = [];
            setRecording(false);
            resolve(null);
          }
        }),
      [],
    );

    const startRecordingInternal = useCallback(() => {
      const stream = streamRef.current;
      const MR = (globalThis as any).MediaRecorder;
      if (!stream || !MR || recorderRef.current) return;
      try {
        const mimeType = pickWebMimeType();
        const recorder = new MR(stream, {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: 350_000,
        });
        chunksRef.current = [];
        recorder.ondataavailable = (event: any) => {
          if (event?.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };
        recorder.start(5000);
        recorderRef.current = recorder;
        setRecording(true);
      } catch (err) {
        console.warn('[WebAssessmentCamera] Could not start recording:', err);
      }
    }, []);

    const startCamera = useCallback(async () => {
      if (streamRef.current) return;
      try {
        const media = (globalThis as any).navigator?.mediaDevices;
        if (!media?.getUserMedia) throw new Error('unsupported');
        const stream = await media.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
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
    }, []);

    useEffect(() => {
      if (!active) {
        void stopRecordingInternal();
        streamRef.current
          ?.getTracks()
          .forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
        setReady(false);
        return;
      }

      void startCamera().catch(() => {});
      return () => {
        void stopRecordingInternal();
        streamRef.current
          ?.getTracks()
          .forEach((track: MediaStreamTrack) => track.stop());
        streamRef.current = null;
        const browserUrl = (globalThis as any).URL;
        if (recordedUrlRef.current && browserUrl?.revokeObjectURL) {
          browserUrl.revokeObjectURL(recordedUrlRef.current);
          recordedUrlRef.current = null;
        }
      };
    }, [active, startCamera, stopRecordingInternal]);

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
        startRecording: startRecordingInternal,
        stopRecording: stopRecordingInternal,
      }),
      [ready, startCamera, startRecordingInternal, stopRecordingInternal],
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
            <Text style={styles.badgeText}>
              {recording ? 'REC · PROCTORED' : 'PROCTORED'}
            </Text>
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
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
