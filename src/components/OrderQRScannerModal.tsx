import React, { useEffect, useMemo, useRef } from 'react';
import {
  Linking,
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { PRIMARY_COLOR } from '../assets/styles/colors';

// Browsers use OrderQRScannerModal.web.tsx.

interface OrderScannerProps {
  isVisible: boolean;
  onClose: () => void;
  onSuccess: (orderId: string) => void;
  instructionText?: string;
}

/**
 * Loaded on first use: the package looks up its native module on import, so
 * an app binary built without it would crash at startup.
 */
const createScannerOutput = (onCode: (value: string) => void) => {
  try {
    const {
      createBarcodeScannerOutput,
    } = require('react-native-vision-camera-barcode-scanner') as typeof import('react-native-vision-camera-barcode-scanner');
    return createBarcodeScannerOutput({
      barcodeFormats: ['qr-code'],
      outputResolution: 'preview',
      onBarcodeScanned: barcodes => {
        const value = barcodes.find(code => code.rawValue)?.rawValue?.trim();
        if (value) onCode(value);
      },
      // One unreadable frame; the next one is tried anyway.
      onError: error => console.warn('[OrderScanner] Frame skipped:', error),
    });
  } catch (error) {
    console.warn('[OrderScanner] Scanner unavailable:', error);
    return null;
  }
};

const ScannerMessage = ({
  text,
  action,
  onAction,
  onClose,
}: {
  text: string;
  action?: string;
  onAction?: () => void;
  onClose: () => void;
}) => (
  <View style={styles.centerContainer}>
    <Text style={styles.errorText}>{text}</Text>
    {!!action && (
      <TouchableOpacity
        style={[styles.permissionBtn, { backgroundColor: PRIMARY_COLOR }]}
        onPress={onAction}
      >
        <Text style={styles.permissionBtnText}>{action}</Text>
      </TouchableOpacity>
    )}
    <TouchableOpacity
      style={styles.closeBtn}
      onPress={onClose}
      accessibilityLabel="Close scanner"
    >
      <MaterialIcons name="close" size={30} color="#FFF" />
    </TouchableOpacity>
  </View>
);

const ScannerBody = ({
  onClose,
  onSuccess,
  instructionText,
}: Omit<OrderScannerProps, 'isVisible'>) => {
  const { hasPermission, canRequestPermission, requestPermission } =
    useCameraPermission();
  const device = useCameraDevice('back');
  // The scanner reports the same code many times a second; hand it over once
  // per opening so one scan can't start several order completions.
  const handledRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    if (!hasPermission && canRequestPermission) requestPermission();
    // Ask once on opening; after that the button does it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const outputs = useMemo(() => {
    const output = createScannerOutput(value => {
      if (handledRef.current) return;
      handledRef.current = true;
      onSuccessRef.current(value);
    });
    return output && [output];
  }, []);

  if (!hasPermission) {
    return (
      <ScannerMessage
        text="Camera permission is required to scan QR codes."
        action={canRequestPermission ? 'Grant Permission' : 'Open Settings'}
        onAction={() =>
          canRequestPermission ? requestPermission() : Linking.openSettings()
        }
        onClose={onClose}
      />
    );
  }
  if (!device) {
    return <ScannerMessage text="Back camera device not found." onClose={onClose} />;
  }
  if (!outputs) {
    return (
      <ScannerMessage
        text="Update iCampus to the latest version to scan order codes."
        onClose={onClose}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive
        outputs={outputs}
      />
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.maskTop} />
        <View style={styles.maskCenter}>
          <View style={styles.maskSide} />
          <View style={styles.scanFrame}>
            <Text style={styles.instruction}>
              {instructionText || 'Align Order QR within the frame'}
            </Text>
          </View>
          <View style={styles.maskSide} />
        </View>
        <View style={styles.maskBottom} />
      </View>
      <TouchableOpacity
        style={styles.closeBtn}
        onPress={onClose}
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
  container: { flex: 1, backgroundColor: '#000' },
  centerContainer: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    color: '#FFF',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
  },
  permissionBtn: {
    paddingHorizontal: 17,
    paddingVertical: 12,
    borderRadius: 10,
  },
  permissionBtnText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  maskTop: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  maskCenter: {
    flexDirection: 'row',
    height: 250, // Matches scan frame height
  },
  maskSide: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  scanFrame: {
    width: 250,
    height: 250,
    borderWidth: 2,
    borderColor: PRIMARY_COLOR,
    borderRadius: 20,
    backgroundColor: 'transparent',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  maskBottom: {
    flex: 1,
    width: '100%',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center',
  },
  instruction: {
    color: '#FFF',
    position: 'absolute',
    bottom: -45,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    width: 300,
  },
  closeBtn: {
    position: 'absolute',
    top: 50,
    right: 20,
    padding: 10,
    zIndex: 10,
  },
});
