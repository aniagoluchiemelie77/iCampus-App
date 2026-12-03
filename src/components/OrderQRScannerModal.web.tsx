/**
 * Browser version of the order scanner. react-native-vision-camera is
 * native-only (a no-op stub on web), so this uses the browser's camera and
 * decodes frames with jsQR, which works in both Android and iPhone browsers.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import jsQR from 'jsqr';
import { PRIMARY_COLOR } from '../assets/styles/colors';

interface OrderScannerProps {
  isVisible: boolean;
  onClose: () => void;
  onSuccess: (orderId: string) => void;
  instructionText?: string;
}

const SCAN_INTERVAL_MS = 150;
// The app's TypeScript config has no DOM types.
const dom = globalThis as any;

const decode = (
  source: any,
  width: number,
  height: number,
  canvas: any,
  maxSide: number,
) => {
  if (!width || !height) return null;
  const scale = Math.min(1, maxSide / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(data, canvas.width, canvas.height)?.data.trim() || null;
};

const cameraErrorMessage = (error: any) => {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera was found on this device.';
    case 'NotReadableError':
      return 'Another app is using the camera. Close it and try again.';
    default:
      return 'The camera could not be opened in this browser.';
  }
};

const ScannerBody = ({
  onClose,
  onSuccess,
  instructionText,
}: Omit<OrderScannerProps, 'isVisible'>) => {
  const videoRef = useRef<any>(null);
  const fileRef = useRef<any>(null);
  const handledRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  // One scan per opening, so a code can't complete the order twice.
  const report = (value: string) => {
    if (handledRef.current) return;
    handledRef.current = true;
    onSuccessRef.current(value);
  };

  useEffect(() => {
    let stopped = false;
    let stream: any;
    let timer: any;
    const canvas = dom.document.createElement('canvas');

    const scan = () => {
      if (stopped) return;
      const video = videoRef.current;
      // readyState 2: the current frame is available.
      if (video?.readyState >= 2) {
        const value = decode(video, video.videoWidth, video.videoHeight, canvas, 720);
        if (value) {
          report(value);
          return;
        }
      }
      timer = setTimeout(scan, SCAN_INTERVAL_MS);
    };

    (async () => {
      setError('');
      try {
        // Missing on http:// pages and in some in-app browsers.
        const media = dom.navigator.mediaDevices;
        if (!media?.getUserMedia) throw new Error('unsupported');
        stream = await media.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
          },
        });
        if (stopped) {
          stream.getTracks().forEach((track: any) => track.stop());
          return;
        }
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        scan();
      } catch (e) {
        if (!stopped) setError(cameraErrorMessage(e));
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track: any) => track.stop());
    };
  }, [attempt]);

  const handlePhoto = async (event: any) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const url = dom.URL.createObjectURL(file);
    try {
      const image = new dom.Image();
      image.src = url;
      await image.decode();
      const value = decode(
        image,
        image.naturalWidth,
        image.naturalHeight,
        dom.document.createElement('canvas'),
        1200,
      );
      if (value) report(value);
      else setError('No QR code found in that photo. Move closer and try again.');
    } catch {
      setError('That photo could not be read. Try another one.');
    } finally {
      dom.URL.revokeObjectURL(url);
    }
  };

  return (
    <View style={styles.container}>
      {React.createElement('video', {
        ref: videoRef,
        muted: true,
        autoPlay: true,
        // Without this iPhones open the video in their own full-screen player.
        playsInline: true,
        style: {
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        },
      })}
      {React.createElement('input', {
        ref: fileRef,
        type: 'file',
        accept: 'image/*',
        capture: 'environment',
        onChange: handlePhoto,
        style: { display: 'none' },
      })}

      {error ? (
        <View style={styles.errorBox}>
          <MaterialIcons name="no-photography" size={40} color="#FFF" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setAttempt(previous => previous + 1)}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.frameArea} pointerEvents="none">
          <View style={styles.scanFrame} />
          <Text style={styles.instruction}>
            {instructionText || 'Align Order QR within the frame'}
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={styles.photoButton}
        onPress={() => fileRef.current?.click()}
        accessibilityRole="button"
      >
        <MaterialIcons name="photo-camera" size={20} color="#FFF" />
        <Text style={styles.buttonText}>Use a photo instead</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.closeButton}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close scanner"
      >
        <MaterialIcons name="close" size={30} color="#FFF" />
      </TouchableOpacity>
    </View>
  );
};

export const OrderScannerModal = ({ isVisible, ...props }: OrderScannerProps) => (
  <Modal
    visible={isVisible}
    animationType="slide"
    transparent={false}
    onRequestClose={props.onClose}
  >
    {/* Mounted only while open, so the camera is off otherwise. */}
    {isVisible && <ScannerBody {...props} />}
  </Modal>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000', overflow: 'hidden' },
  frameArea: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderWidth: 3,
    borderColor: PRIMARY_COLOR,
    borderRadius: 20,
  },
  instruction: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  errorBox: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
    backgroundColor: '#000',
  },
  errorText: {
    color: '#FFF',
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 360,
  },
  primaryButton: {
    backgroundColor: PRIMARY_COLOR,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  photoButton: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: 'rgba(60,60,60,0.85)',
  },
  buttonText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  closeButton: { position: 'absolute', top: 24, right: 20, padding: 10 },
});
