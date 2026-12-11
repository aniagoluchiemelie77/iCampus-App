import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import dayjs from 'dayjs';
import { useTheme } from '../context/ThemeContext';
import { parseFirestoreDate } from '../utils/dateFormatter';

export const NotificationItem = ({
  item,
  handleNotificationPress,
}: {
  item: any;
  handleNotificationPress: (item: any) => void;
}) => {
  const { colors } = useTheme();
  const isWelcomeNotification = item.actionType === 'WELCOME_USER';
  const isUnread = item.isRead !== true;
  const getIcon = () => {
    if (isWelcomeNotification) {
      return { name: 'celebration' };
    }

    switch (item.category) {
      case 'finance':
        return { name: 'account-balance' };
      case 'auth':
        return { name: 'security' };
      case 'store':
        return { name: 'shopping-cart' };
      case 'profile':
        return { name: 'account-circle' };
      case 'security':
        return { name: 'security' };
      case 'reminder':
      case 'classroom':
        return { name: 'school' };
      case 'social':
        return { name: 'people' };
      case 'subscription':
        return { name: 'verified' };
      default:
        return { name: 'notifications-on' };
    }
  };
  const iconConfig = getIcon();
  const formatNotificationMessage = (i: any) => {
    const { actionType, payload } = i;

    switch (actionType) {
      case 'PROFILE_VIEW':
        if (payload.othersCount > 0) {
          return `${payload.primaryUser} and ${payload.othersCount} others viewed your profile`;
        }
        return `${payload.primaryUser} viewed your profile`;

      case 'NEW_FOLLOWER':
        if (payload.othersCount > 0) {
          return `${payload.primaryUser} and ${payload.othersCount} others started following you`;
        }
        return `${payload.primaryUser} started following you`;

      case 'POST_LIKED':
        return payload.othersCount > 0
          ? `${payload.primaryUser} and ${payload.othersCount} others liked your post`
          : `${payload.primaryUser} liked your post`;

      case 'POST_MENTION':
        return payload.othersCount > 0
          ? `${payload.primaryUser} and ${payload.othersCount} mentioned you in their posts`
          : `${payload.primaryUser} mentioned you in a post`;

      case 'POST_COMMENTED':
        return payload.othersCount > 0
          ? `${payload.primaryUser} and ${payload.othersCount} others commented on your post`
          : `${payload.primaryUser} commented on your post`;

      case 'POST_REPOSTED':
        return payload.othersCount > 0
          ? `${payload.primaryUser} and ${payload.othersCount} others reshared on your post`
          : `${payload.primaryUser} reshared your post`;

      default:
        return item.message;
    }
  };
  const parsedDate = parseFirestoreDate(item?.createdAt);
  const attachment = Array.isArray(item.payload?.attachments)
    ? item.payload.attachments.find((item: any) => item?.type === 'image')
    : null;
  const hasAttachments =
    Array.isArray(item.payload?.attachments) &&
    item.payload.attachments.length > 0;
  const attachmentType = hasAttachments
    ? item.payload.attachments[0]?.type
    : null;
  const lecturerName =
    item.payload?.lecturerName || item.payload?.instructorName;
  const isCourseUpload =
    item.actionType === 'ASSIGNMENT_CREATED' ||
    item.actionType === 'MATERIAL_UPLOADED';
  const categoryLabel =
    item.category === 'classroom'
      ? 'Classroom'
      : item.category
        ? `${item.category.charAt(0).toUpperCase()}${item.category.slice(1)}`
        : 'Update';

  return (
    <TouchableOpacity
      onPress={handleNotificationPress}
      activeOpacity={0.82}
      style={[
        styles.card,
        isWelcomeNotification
          ? {
              ...styles.welcomeCard,
              backgroundColor: colors.backgroundSecondary,
              borderColor: colors.primaryTint,
            }
          : isUnread
            ? {
                backgroundColor: colors.primary + '10',
                borderColor: colors.primary + '38',
              }
            : {
                backgroundColor: colors.backgroundSecondary,
                borderColor: colors.border + '80',
              },
      ]}
    >
      {isUnread && (
        <View
          style={[styles.unreadRail, { backgroundColor: colors.primary }]}
        />
      )}
      <View
        style={[
          styles.iconContainer,
          {
            backgroundColor: isUnread
              ? colors.primary + '18'
              : colors.background,
            borderColor: isUnread ? colors.primary + '22' : colors.border,
          },
          isWelcomeNotification && styles.welcomeIconContainer,
        ]}
      >
        <MaterialIcons
          name={iconConfig.name}
          size={isWelcomeNotification ? 25 : 24}
          color={isWelcomeNotification ? '#fff' : colors.primary}
        />
      </View>

      <View style={styles.content}>
        <View style={styles.metaRow}>
          <Text
            style={[
              styles.category,
              { color: isUnread ? colors.primary : colors.text },
            ]}
          >
            {isWelcomeNotification ? 'YOUR ACCOUNT IS READY' : categoryLabel}
          </Text>
          {isUnread && (
            <View
              style={[styles.unreadBadge, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.unreadBadgeText}>NEW</Text>
            </View>
          )}
        </View>
        <Text
          style={[
            styles.title,
            isWelcomeNotification && styles.welcomeTitle,
            { color: colors.text },
          ]}
          numberOfLines={isWelcomeNotification ? 2 : 1}
          ellipsizeMode="tail"
        >
          {item.title}
        </Text>
        <Text
          style={[styles.message, { color: colors.text }]}
          numberOfLines={isWelcomeNotification ? 3 : 1}
          ellipsizeMode="tail"
        >
          {formatNotificationMessage(item)}
        </Text>
        {isCourseUpload && lecturerName ? (
          <Text style={[styles.actor, { color: colors.textDarker }]}>
            {lecturerName}
          </Text>
        ) : null}
        {attachment?.url ? (
          <Image
            source={{ uri: attachment.url }}
            style={[styles.thumbnail, { borderColor: colors.border }]}
            resizeMode="cover"
          />
        ) : null}
        {hasAttachments ? (
          <View style={styles.attachmentHint}>
            <MaterialIcons
              name={attachmentType === 'file' ? 'description' : 'image'}
              size={14}
              color={colors.primary}
            />
            <Text style={[styles.attachmentText, { color: colors.primary }]}>
              {item.payload.attachments.length === 1
                ? '1 attachment'
                : `${item.payload.attachments.length} attachments`}
            </Text>
          </View>
        ) : null}
        <View style={styles.footer}>
          <Text style={[styles.time, { color: colors.text }]}>
            {parsedDate
              ? dayjs(parsedDate).format('MMM D, YYYY • h:mm A')
              : 'Recent'}
          </Text>
          <MaterialIcons
            name="chevron-right"
            size={20}
            color={isUnread ? colors.primary : colors.text}
          />
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    marginBottom: 12,
    elevation: 2,
    padding: 16,
    alignItems: 'flex-start',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  unreadRail: {
    position: 'absolute',
    left: 0,
    top: 16,
    bottom: 16,
    width: 4,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 14,
    marginRight: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  welcomeCard: {
    borderWidth: 1,
    padding: 18,
    borderRadius: 16,
    elevation: 2,
  },
  welcomeIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 16,
  },
  content: { flex: 1 },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 5,
  },
  category: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  unreadBadge: {
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  unreadBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  attachmentHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  attachmentText: { fontSize: 12, fontWeight: '600' },
  actor: { fontSize: 12, fontWeight: '700', marginBottom: 8 },
  thumbnail: {
    width: '100%',
    height: 118,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  title: { fontWeight: '800', fontSize: 15, lineHeight: 20, marginBottom: 5 },
  welcomeTitle: { fontSize: 17, marginBottom: 7 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  time: { fontSize: 11, opacity: 0.68 },
  message: { fontSize: 13, lineHeight: 20, marginBottom: 8, opacity: 0.88 },
});
