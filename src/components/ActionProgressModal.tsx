import React, { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { useTheme } from '../context/ThemeContext';

interface ActionProgressModalProps {
  action: string;
  progress: number;
  status: string;
  onComplete: () => void;
}

export const ActionProgressModal = ({
  action,
  progress,
  status,
  onComplete,
}: ActionProgressModalProps) => {
  const { colors } = useTheme();
  const complete = progress >= 100;

  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(onComplete, 900);
    return () => clearTimeout(timer);
  }, [complete, onComplete]);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => {}}>
      <View style={styles.overlay}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.backgroundSecondary,
              borderColor: colors.border,
            },
          ]}
        >
          <View
            style={[
              styles.iconWrap,
              { backgroundColor: colors.primary + '18' },
            ]}
          >
            <MaterialIcons
              name={complete ? 'check' : 'autorenew'}
              size={28}
              color={colors.primary}
            />
          </View>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>
            COURSE ACTION
          </Text>
          <Text style={[styles.title, { color: colors.textDarker }]}>
            {action}
          </Text>
          <Text style={[styles.status, { color: colors.text }]}>{status}</Text>
          <View
            style={[
              styles.track,
              { backgroundColor: colors.primaryTint + '55' },
            ]}
          >
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(100, Math.max(0, progress))}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
          <View style={styles.progressRow}>
            <Text style={[styles.progressLabel, { color: colors.text }]}>
              {complete ? 'Complete' : 'In progress'}
            </Text>
            <Text style={[styles.percent, { color: colors.primary }]}>
              {Math.round(Math.min(100, Math.max(0, progress)))}%
            </Text>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 18, 30, 0.62)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    elevation: 18,
  },
  iconWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  status: {
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    marginBottom: 22,
    textAlign: 'center',
  },
  track: {
    width: '100%',
    height: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 8,
  },
  progressRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  percent: {
    fontSize: 13,
    fontWeight: '800',
  },
});
