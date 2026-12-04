import React, {useState, useEffect} from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import DeviceInfo from 'react-native-device-info';
import moment from 'moment';
import { UserSession } from '../types/firebase';
import { PageHeader } from '../components/PageHeader';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { PRIMARY_COLOR } from '../assets/styles/colors';
import { revokeDeviceSession } from '../api/localPostApis';
import { useTheme } from '../context/ThemeContext';
import { fetchLinkedDevicesAPI } from '../api/localGetApis';
import Toast from 'react-native-toast-message';
import { ActionModal } from '../components/LogoutModal.tsx';

// Sessions saved before browsers reported a name have a blank one.
const nameOf = (session: UserSession) =>
  session.deviceName?.trim() || 'Unknown device';
// Servers older than the app don't send a sessionId.
const keyOf = (session: UserSession) => session.sessionId || session.deviceId;
// Browser names end in the system they run on, e.g. "Chrome on Windows".
const isComputer = (session: UserSession) =>
  session.deviceType === 'desktop' ||
  / on (Windows|Mac|Linux|ChromeOS)$/.test(session.deviceName || '');

export const LinkedDevicesScreen = () => {
  const { colors } = useTheme();
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentDeviceId, setCurrentDeviceId] = useState<string>('');
  const [isRevoking, setIsRevoking] = useState<string | null>(null);
  const [selectedDevice, setSelectedDevice] = useState<UserSession | null>(
    null,
  );

  const processRevoke = async () => {
    if (!selectedDevice) return;

    try {
      setIsRevoking(keyOf(selectedDevice));
      const result = await revokeDeviceSession(selectedDevice);
      if (result.success) {
        setSessions(prev =>
          prev.filter(s => keyOf(s) !== keyOf(selectedDevice)),
        );
      }
    } catch (error) {
      console.error('Revoke failed', error);
    } finally {
      setIsRevoking(null);
      setSelectedDevice(null);
    }
  };
  const renderItem = ({ item }: { item: UserSession }) => {
    const isCurrent = !!item.deviceId && item.deviceId === currentDeviceId;

    return (
      <View
        style={[
          styles.deviceItem,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <MaterialIcons
          name={isComputer(item) ? 'laptop' : 'smartphone'}
          size={30}
          color={colors.primary}
        />

        <View style={styles.infoContainer}>
          <Text style={[styles.deviceName, { color: colors.text }]}>
            {nameOf(item)}{' '}
            {isCurrent && <Text style={styles.thisDevice}>(This device)</Text>}
          </Text>
          <Text style={[styles.deviceMeta, { color: colors.text }]}>
            {item.location} •{' '}
            {item.lastUsed ? moment(item.lastUsed).fromNow() : 'Unknown date'}
          </Text>
        </View>

        {!isCurrent && (
          <TouchableOpacity
            onPress={() => setSelectedDevice(item)}
            disabled={isRevoking !== null}
            style={styles.removeButton}
          >
            {isRevoking === keyOf(item) ? (
              <ActivityIndicator color={colors.primary} size={'small'} />
            ) : (
              <MaterialIcons name="logout" size={20} color={colors.primary} />
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  };
  const loadDeviceData = async () => {
    try {
      setIsLoading(true);
      const id = await DeviceInfo.getUniqueId();
      setCurrentDeviceId(id);

      const response = await fetchLinkedDevicesAPI();
      if (response.success) {
        // Every session is listed, even when names repeat: two browsers can
        // both be "Chrome on Windows", and each must be removable.
        setSessions(response.data);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Failed to load devices',
          text2: response.message,
        });
      }
    } catch (error) {
      console.error('Error loading linked devices:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDeviceData();
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <PageHeader title="Linked Devices" />
      <FlatList
        data={sessions}
        keyExtractor={keyOf}
        renderItem={renderItem}
        refreshing={isLoading}
        onRefresh={loadDeviceData}
        contentContainerStyle={{ marginHorizontal: 15 }}
      />
      <ActionModal
        visible={selectedDevice !== null}
        onClose={() => {
          if (!isRevoking) {
            setSelectedDevice(null);
          }
        }}
        onContinue={processRevoke}
        title="Log Out Device?"
        subtitle={`This will sign you out of ${
          selectedDevice ? nameOf(selectedDevice) : 'this device'
        }. You will need to log in again on that device.`}
        continueText="Log Out"
        loading={isRevoking !== null}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1 },
  deviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 15,
    marginBottom: 20,
  },
  infoContainer: { flex: 1, marginLeft: 13 },
  deviceName: { fontSize: 14, fontWeight: '600' },
  thisDevice: { color: PRIMARY_COLOR, fontWeight: 'bold' },
  deviceMeta: { fontSize: 12, marginTop: 5 },
  removeButton: {
    marginLeft: 8,
  },
});