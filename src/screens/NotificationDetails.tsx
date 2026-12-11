import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Linking,
  Image,
  Modal,
  Pressable,
} from 'react-native';
import { useRoute, RouteProp } from '@react-navigation/native';
import { EmptyState } from '../components/EmptyFlatlistComponent';
import { fetchNotificationDetails } from '../api/localGetApis';
import { PageHeader } from '../components/PageHeader';
import { useTheme } from '../context/ThemeContext';
import { useNavigation } from '@react-navigation/native';
import { CustomButton } from '../assets/components/AppUIComponents';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { parseFirestoreDate, safeParseDate } from '../utils/dateFormatter';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';
import { requestAcademicSessionRecap } from '../api/localPostApis';
import { useContentWidth } from '../components/desktop/DesktopShell';
import { downloadFile } from '../utils/downloadHelper';
import { addAssessmentToCalendar } from '../utils/lectureCalendar';

const HIDDEN_PAYLOAD_KEYS = new Set([
  'primaryuser',
  'otherscount',
  'unreadcount',
  'imageurl',
  'attachments',
  'lecturername',
  'uploadedat',
  'username',
]);

type Attachment = {
  url: string;
  type?: string;
  fileName?: string | null;
  mimeType?: string;
  size?: number;
};

const formatBytes = (bytes?: number) => {
  if (!Number.isFinite(bytes) || !bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/** Memo images (and files) attached by school or iCampus admins. */
function NotificationAttachments({
  attachments,
}: {
  attachments: Attachment[];
}) {
  const { colors } = useTheme();
  const width = useContentWidth();
  const [viewing, setViewing] = useState<string | null>(null);
  const [downloadingUrl, setDownloadingUrl] = useState<string | null>(null);
  const images = attachments.filter(a => a.type === 'image');
  const files = attachments.filter(a => a.type === 'file');
  const handleDownload = async (attachment: Attachment) => {
    if (downloadingUrl) return;
    setDownloadingUrl(attachment.url);
    await downloadFile(
      attachment.url,
      (attachment.fileName || 'course-attachment').replace(/[\\/]/g, '-'),
    );
    setDownloadingUrl(null);
  };
  return (
    <View style={styles.attachments}>
      <View style={styles.attachmentsHeadingRow}>
        <View>
          <Text
            style={[styles.attachmentsHeading, { color: colors.textDarker }]}
          >
            Attachments
          </Text>
          <Text style={[styles.attachmentsSubheading, { color: colors.text }]}>
            {attachments.length} {attachments.length === 1 ? 'file' : 'files'}{' '}
            uploaded
          </Text>
        </View>
        <View
          style={[
            styles.attachmentsCount,
            { backgroundColor: colors.primary + '18' },
          ]}
        >
          <MaterialIcons name="attachment" size={18} color={colors.primary} />
          <Text
            style={[styles.attachmentsCountText, { color: colors.primary }]}
          >
            {attachments.length}
          </Text>
        </View>
      </View>
      <View style={styles.imageGrid}>
        {images.map(image => (
          <View key={image.url} style={styles.imageCard}>
            <Pressable
              accessibilityRole="imagebutton"
              accessibilityLabel="Open attached image"
              onPress={() => setViewing(image.url)}
              style={[
                styles.imageTile,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            >
              <Image
                source={{ uri: image.url }}
                style={styles.image}
                resizeMode="contain"
              />
            </Pressable>
            <View style={[styles.imageFooter, { borderColor: colors.border }]}>
              <View style={styles.fileCopy}>
                <Text
                  numberOfLines={1}
                  style={[styles.fileName, { color: colors.textDarker }]}
                >
                  {image.fileName || 'Uploaded image'}
                </Text>
                <Text style={[styles.fileHint, { color: colors.text }]}>
                  {formatBytes(image.size) || 'Image attachment'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Download ${image.fileName || 'image'}`}
                disabled={!!downloadingUrl}
                onPress={() => handleDownload(image)}
                style={[
                  styles.downloadButton,
                  {
                    backgroundColor: colors.primary,
                    opacity: downloadingUrl === image.url ? 0.55 : 1,
                  },
                ]}
              >
                <MaterialIcons name="download" size={20} color="#fff" />
              </Pressable>
            </View>
          </View>
        ))}
      </View>
      {files.map(file => (
        <Pressable
          key={file.url}
          disabled={!!downloadingUrl}
          onPress={() => handleDownload(file)}
          style={[
            styles.fileRow,
            {
              borderColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}
        >
          <View
            style={[
              styles.fileIcon,
              { backgroundColor: colors.primary + '18' },
            ]}
          >
            <MaterialIcons
              name="description"
              size={22}
              color={colors.primary}
            />
          </View>
          <View style={styles.fileCopy}>
            <Text
              numberOfLines={1}
              style={[styles.fileName, { color: colors.textDarker }]}
            >
              {file.fileName || 'Course attachment'}
            </Text>
            <Text style={[styles.fileHint, { color: colors.text }]}>
              {formatBytes(file.size) || 'Document'} · Tap to download
            </Text>
          </View>
          <View
            style={[
              styles.downloadButton,
              {
                backgroundColor: colors.primary,
                opacity: downloadingUrl === file.url ? 0.55 : 1,
              },
            ]}
          >
            <MaterialIcons name="download" size={20} color="#fff" />
          </View>
        </Pressable>
      ))}
      <Modal
        visible={!!viewing}
        transparent
        animationType="fade"
        onRequestClose={() => setViewing(null)}
      >
        <Pressable
          accessibilityLabel="Close image"
          style={styles.viewer}
          onPress={() => setViewing(null)}
        >
          {viewing ? (
            <Image
              source={{ uri: viewing }}
              style={{ width: width - 24, height: '80%' }}
              resizeMode="contain"
            />
          ) : null}
          <Text style={styles.viewerHint}>Tap anywhere to close</Text>
        </Pressable>
      </Modal>
    </View>
  );
}

export default function NotificationDetails() {
  const { colors } = useTheme();
  const width = useContentWidth();
  const navigation = useNavigation<any>();
  const route = useRoute<RouteProp<any, 'NotificationDetails'>>();
  const { notificationId, notification: passedNotification } =
    route.params || {};
  const isCompact = width < 600;

  const [notification, setNotification] = useState<any>(
    passedNotification || null,
  );
  const [loading, setLoading] = useState(
    !passedNotification && !!notificationId,
  );
  const [addingCalendar, setAddingCalendar] = useState(false);

  useEffect(() => {
    if (!notification && notificationId) {
      const fetchNotification = async () => {
        setLoading(true);
        try {
          const result = await fetchNotificationDetails(notificationId);
          if (result.success && result.notification) {
            setNotification(result.notification);
          }
        } catch (err) {
          console.error('Error fetching notification:', err);
        } finally {
          setLoading(false);
        }
      };
      fetchNotification();
    }
  }, [notificationId, notification]);

  const isSecurityAlert = notification?.category === 'security';
  const isBtnVisible =
    notification?.actionType === 'COURSES_EXTRACTED' ||
    notification?.actionType === 'ACADEMIC_SESSION_RECAP';

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'finance':
        return 'account-balance';
      case 'auth':
      case 'security':
        return 'security';
      case 'store':
        return 'shopping-cart';
      case 'profile':
        return 'account-circle';
      case 'reminder':
      case 'classroom':
        return 'school';
      case 'social':
        return 'people';
      case 'subscription':
        return 'verified';
      default:
        return 'notifications';
    }
  };

  const handleAction = async () => {
    if (!notification) return;
    switch (notification.actionType) {
      case 'COURSES_EXTRACTED':
        navigation.navigate('Home', { activeTab: 'classroom' });
        break;
      case 'ACADEMIC_SESSION_RECAP': {
        const previousSession = payload.previousSession;
        if (!previousSession) {
          Toast.show({
            type: 'error',
            text1: 'Session information unavailable',
          });
          return;
        }
        const result = await requestAcademicSessionRecap(previousSession);
        Toast.show({
          type: result.success ? 'success' : 'error',
          text1: result.success
            ? 'Recap requested'
            : 'Could not generate recap',
          text2: result.message,
        });
        break;
      }
    }
  };

  const parsedDate = parseFirestoreDate(notification?.createdAt);
  const payload =
    notification?.payload && typeof notification.payload === 'object'
      ? notification.payload
      : {};
  const attachments: Attachment[] = Array.isArray(payload.attachments)
    ? payload.attachments.filter((a: any) => typeof a?.url === 'string')
    : [
        ...(Array.isArray(payload.fileUrls)
          ? payload.fileUrls
          : payload.materialUrl
            ? [payload.materialUrl]
            : []
        ).map((url: string) => ({
          url,
          type: /\.(png|jpe?g|webp|gif|heic)$/i.test(url) ? 'image' : 'file',
          fileName: payload.fileName || 'Course attachment',
        })),
      ];
  const lecturerName =
    payload.lecturerName || payload.instructorName || 'Your lecturer';
  const uploadDate = payload.uploadedAt
    ? parseFirestoreDate(payload.uploadedAt)
    : null;
  const assessmentDueDate = safeParseDate(payload.dueDate);
  const assessmentStartDate =
    safeParseDate(payload.scheduledStart) || parsedDate;
  const isAssessmentNotification =
    notification?.actionType === 'TEST_CREATED' ||
    notification?.actionType === 'ASSESSMENT_REMINDER';
  const handleAddAssessmentToCalendar = async () => {
    if (!isAssessmentNotification || addingCalendar) return;
    const assessmentId =
      payload.assessmentId ||
      notification?.relatedEntity?.entityId ||
      notification?.entityId;
    if (!assessmentId || !assessmentDueDate) {
      Toast.show({
        type: 'error',
        text1: 'Calendar unavailable',
        text2: 'This assessment does not have a valid deadline.',
      });
      return;
    }
    setAddingCalendar(true);
    try {
      const result = await addAssessmentToCalendar({
        assessmentId,
        title: payload.testTitle || notification.title || 'Assessment',
        start: assessmentStartDate,
        end: assessmentDueDate,
        courseTitle: payload.courseTitle || payload.course?.courseTitle,
      });
      Toast.show({
        type: 'success',
        text1:
          result === 'exists' ? 'Already in calendar' : 'Added to calendar',
        text2:
          result === 'exists'
            ? 'This assessment is already on your device calendar.'
            : 'The assessment and reminders were added.',
      });
    } catch (error: any) {
      Toast.show({
        type: 'error',
        text1: 'Could not add to calendar',
        text2: error?.message || 'Please check calendar permissions.',
      });
    } finally {
      setAddingCalendar(false);
    }
  };
  const payloadEntries = Object.entries(payload).filter(([key, value]) => {
    return (
      !HIDDEN_PAYLOAD_KEYS.has(key.toLowerCase()) &&
      key.toLowerCase() !== 'pdfurl' &&
      value !== null &&
      typeof value !== 'object' &&
      String(value).trim() !== ''
    );
  });

  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingHorizontal: isCompact ? 16 : 32,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.pageContent}>
        <PageHeader title="Notification Detail" />
        {loading ? (
          <View style={styles.loaderContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : notification ? (
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border,
                padding: isCompact ? 20 : 32,
              },
            ]}
          >
            <View style={styles.headerRow}>
              <View style={styles.badgeRow}>
                <View
                  style={[
                    styles.badge,
                    { backgroundColor: colors.primary + '18' },
                  ]}
                >
                  <MaterialIcons
                    name={getCategoryIcon(notification.category)}
                    size={16}
                    color={colors.primary}
                  />
                  <Text style={[styles.badgeText, { color: colors.primary }]}>
                    {notification.category
                      ? notification.category
                          .replace(/([A-Z])/g, ' $1')
                          .toUpperCase()
                      : 'GENERAL'}
                  </Text>
                </View>
                <View
                  style={[
                    styles.readBadge,
                    {
                      backgroundColor: notification.isRead
                        ? colors.background
                        : colors.primary + '18',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.readDot,
                      {
                        backgroundColor: notification.isRead
                          ? colors.textDarker
                          : colors.primary,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.readBadgeText,
                      {
                        color: notification.isRead
                          ? colors.textDarker
                          : colors.primary,
                      },
                    ]}
                  >
                    {notification.isRead ? 'Read' : 'Unread'}
                  </Text>
                </View>
              </View>
              <View style={styles.dateRow}>
                <MaterialIcons
                  name="schedule"
                  size={16}
                  color={colors.textDarker}
                />
                <Text style={[styles.timeText, { color: colors.textDarker }]}>
                  {parsedDate
                    ? dayjs(parsedDate).format('MMM D, YYYY · h:mm A')
                    : 'Recent'}
                </Text>
              </View>
            </View>

            <Text
              style={[
                styles.title,
                { color: colors.text, fontSize: isCompact ? 24 : 30 },
              ]}
            >
              {notification.title}
            </Text>
            <Text style={[styles.message, { color: colors.text }]}>
              {notification.message}
            </Text>

            {(notification.actionType === 'ASSIGNMENT_CREATED' ||
              notification.actionType === 'MATERIAL_UPLOADED') && (
              <View
                style={[
                  styles.uploadMeta,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.uploadMetaIcon,
                    { backgroundColor: colors.primary + '18' },
                  ]}
                >
                  <MaterialIcons
                    name={
                      notification.actionType === 'ASSIGNMENT_CREATED'
                        ? 'assignment'
                        : 'library-books'
                    }
                    size={22}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.uploadMetaCopy}>
                  <Text
                    style={[styles.uploadMetaLabel, { color: colors.text }]}
                  >
                    {notification.actionType === 'ASSIGNMENT_CREATED'
                      ? 'Posted by'
                      : 'Uploaded by'}
                  </Text>
                  <Text
                    style={[
                      styles.uploadMetaValue,
                      { color: colors.textDarker },
                    ]}
                  >
                    {lecturerName}
                  </Text>
                  <Text style={[styles.uploadMetaTime, { color: colors.text }]}>
                    {uploadDate
                      ? dayjs(uploadDate).format('MMM D, YYYY · h:mm A')
                      : dayjs(parsedDate).format('MMM D, YYYY · h:mm A')}
                  </Text>
                </View>
              </View>
            )}

            {attachments.length > 0 && (
              <NotificationAttachments attachments={attachments} />
            )}

            {isAssessmentNotification && (
              <CustomButton
                title={addingCalendar ? 'Adding...' : 'Add to Calendar'}
                onPress={handleAddAssessmentToCalendar}
                disabled={addingCalendar}
                isLoading={addingCalendar}
                iconName="event"
                iconColor="#fff"
                style={styles.calendarButton}
              />
            )}

            {payloadEntries.length > 0 && (
              <View
                style={[
                  styles.payloadContainer,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text style={[styles.detailsHeading, { color: colors.text }]}>
                  More details
                </Text>
                {payloadEntries.map(([key, value], index) => {
                  return (
                    <View
                      key={key}
                      style={[
                        styles.payloadRow,
                        {
                          borderBottomColor: colors.border,
                          borderBottomWidth:
                            index === payloadEntries.length - 1
                              ? 0
                              : StyleSheet.hairlineWidth,
                          flexDirection: isCompact ? 'column' : 'row',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.payloadKey,
                          { color: colors.textDarker },
                        ]}
                      >
                        {key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ')}
                      </Text>
                      <Text
                        style={[
                          styles.payloadValue,
                          {
                            color: colors.text,
                            textAlign: isCompact ? 'left' : 'right',
                          },
                        ]}
                      >
                        {String(value)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            )}

            {isSecurityAlert && (
              <View
                style={[
                  styles.securityWarningBox,
                  { backgroundColor: '#FF3B3015', borderColor: '#FF3B30' },
                ]}
              >
                <MaterialIcons
                  name="warning"
                  size={20}
                  color="#FF3B30"
                  style={styles.warningIcon}
                />
                <Text
                  style={[styles.securityWarningText, { color: colors.text }]}
                >
                  If this wasn't you, please immediately contact{' '}
                  <Text
                    style={{ color: colors.primary, fontWeight: 'bold' }}
                    onPress={() =>
                      Linking.openURL('mailto:support@icampus.com')
                    }
                  >
                    support@icampus.com
                  </Text>
                </Text>
              </View>
            )}
            {isBtnVisible && (
              <CustomButton
                title={
                  notification.actionType === 'ACADEMIC_SESSION_RECAP'
                    ? 'Email My Recap'
                    : 'View Details'
                }
                onPress={handleAction}
                iconName="arrow-forward"
                iconColor="#fff"
                style={styles.actionButton}
              />
            )}
          </View>
        ) : (
          <EmptyState
            title="Notification not found, please retry."
            iconName="notifications-none"
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    paddingTop: 12,
    paddingBottom: 40,
  },
  pageContent: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
  },
  loaderContainer: {
    minHeight: 260,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 900,
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 3,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 26,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  readBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 14,
  },
  readDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  readBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 7,
  },
  timeText: {
    fontSize: 13,
    opacity: 0.7,
  },
  title: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: '800',
    marginBottom: 12,
  },
  message: {
    fontSize: 16,
    lineHeight: 26,
    marginBottom: 24,
    opacity: 0.92,
  },
  uploadMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 24,
  },
  uploadMetaIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadMetaCopy: {
    flex: 1,
  },
  uploadMetaLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    opacity: 0.72,
  },
  uploadMetaValue: {
    fontSize: 15,
    fontWeight: '800',
    marginTop: 2,
  },
  uploadMetaTime: {
    fontSize: 12,
    marginTop: 3,
    opacity: 0.72,
  },
  attachments: {
    gap: 10,
    marginBottom: 24,
  },
  attachmentsHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  attachmentsHeading: {
    fontSize: 18,
    fontWeight: '800',
  },
  attachmentsSubheading: {
    fontSize: 12,
    marginTop: 3,
    opacity: 0.72,
  },
  attachmentsCount: {
    minWidth: 48,
    height: 36,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
  },
  attachmentsCountText: {
    fontSize: 13,
    fontWeight: '800',
  },
  imageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  imageCard: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
  },
  imageTile: {
    width: '100%',
    aspectRatio: 16 / 10,
    minHeight: 220,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  imageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 0,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  fileIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileCopy: {
    flex: 1,
  },
  fileName: {
    fontSize: 14,
    fontWeight: '700',
  },
  fileHint: {
    fontSize: 12,
    marginTop: 3,
    opacity: 0.72,
  },
  downloadButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewer: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  viewerHint: {
    color: '#ffffffaa',
    fontSize: 13,
  },
  payloadContainer: {
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderWidth: 1,
    marginBottom: 24,
  },
  detailsHeading: {
    fontSize: 15,
    fontWeight: '700',
    paddingTop: 10,
    paddingBottom: 4,
  },
  payloadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 13,
  },
  payloadKey: {
    fontSize: 12,
    opacity: 0.75,
    fontWeight: '600',
    flex: 0.9,
    textTransform: 'capitalize',
  },
  payloadValue: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    lineHeight: 20,
    overflow: 'hidden',
  },
  securityWarningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
  },
  warningIcon: {
    marginRight: 10,
  },
  securityWarningText: {
    fontSize: 14,
    flex: 1,
    lineHeight: 21,
  },
  actionButton: {
    width: 'auto',
    alignSelf: 'flex-start',
    paddingHorizontal: 24,
    borderRadius: 14,
  },
  calendarButton: {
    width: 'auto',
    alignSelf: 'flex-start',
    paddingHorizontal: 24,
    borderRadius: 14,
    marginBottom: 24,
  },
});
