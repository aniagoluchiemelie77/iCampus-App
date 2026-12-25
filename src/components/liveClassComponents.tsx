import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  TouchableOpacity,
  FlatList,
  Animated,
  Modal,
  Pressable,
  useWindowDimensions,
} from 'react-native';
import { StyleSheet } from 'react-native';
import {PRIMARY_COLOR, PRIMARY_COLOR_TINT} from '../assets/styles/colors';
import MaterialIcons from 'react-native-vector-icons/MaterialIcons';
import { UserIdentity } from './UserIdentity';
import { formatUserIdentity } from '../utils/userIdentity';
import { UserAvatar } from './UserAvatar';
import { useTheme } from '../context/ThemeContext';
import { CustomButton } from '../assets/components/AppUIComponents';

/**
 * Bottom sheet on React Native's own Modal. These used react-native-paper's
 * Portal, which crashes because the app has no Paper Provider.
 */
const BottomSheet = ({
  visible,
  onDismiss,
  children,
}: {
  visible: boolean;
  onDismiss: () => void;
  children: React.ReactNode;
}) => (
  <Modal
    visible={visible}
    transparent
    animationType="slide"
    statusBarTranslucent
    onRequestClose={onDismiss}
  >
    <View style={styles.bottomOverlay}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onDismiss} />
      {/* Capped and centred, so on a desktop browser the sheet isn't a
          monitor-wide strip. */}
      <View style={styles.sheetFrame}>{children}</View>
    </View>
  </Modal>
);

interface GroupToastProps {
  activeUsers: any[];
  onHide: () => void;
}
interface LiveControlButtonProps {
  icon: string;
  label: string;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  badge?: number;
}
/** Round icon button used in the live-class control dock. */
export const LiveControlButton = ({
  icon,
  label,
  onPress,
  active = false,
  danger = false,
  disabled = false,
  badge = 0,
}: LiveControlButtonProps) => {
  const { colors: themeColors } = useTheme();
  const bg = danger
    ? '#E53935'
    : active
      ? PRIMARY_COLOR
      : 'rgba(120,120,120,0.16)';
  const fg = danger || active ? '#fff' : themeColors.textDarker;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.8}
      style={[styles.controlBtnWrap, disabled && { opacity: 0.4 }]}
    >
      <View style={[styles.controlBtn, { backgroundColor: bg }]}>
        <MaterialIcons name={icon} size={22} color={fg} />
        {badge > 0 && (
          <View style={styles.controlBadge}>
            <Text style={styles.controlBadgeText}>
              {badge > 99 ? '99+' : badge}
            </Text>
          </View>
        )}
      </View>
      <Text
        style={[styles.controlLabel, { color: themeColors.text }]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
};
export const WavingToast = ({ activeUsers, onHide }: GroupToastProps) => {
  const { colors: themeColors } = useTheme();
  const slideAnim = useRef(new Animated.Value(-100)).current;
  const userCount = activeUsers.length;
  let displayMessage = '';

  if (userCount === 1) {
    displayMessage = `👋 ${activeUsers[0].firstname} is waving`;
  } else if (userCount === 2) {
    displayMessage = `👋 ${activeUsers[0].firstname} and ${activeUsers[1].firstname} are waving`;
  } else if (userCount > 2) {
    displayMessage = `👋 ${activeUsers[0].firstname} and ${
      userCount - 1
    } others are waving`;
  }

  useEffect(() => {
    if (userCount === 0) return;
    Animated.spring(slideAnim, {
      toValue: 20,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 500,
        useNativeDriver: true,
      }).start(() => onHide());
    }, 6000);

    return () => clearTimeout(timer);
  }, [userCount, onHide, slideAnim]);

  if (userCount === 0) return null;

  return (
    <Animated.View
      style={[
        styles.waveToast,
        { transform: [{ translateY: slideAnim }] },
        { backgroundColor: themeColors.backgroundSecondary },
      ]}
    >
      <Text
        style={[styles.waveText, { color: themeColors.text }]}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {displayMessage}
      </Text>
    </Animated.View>
  );
};

export const SpeakerToast = ({ activeUsers, onHide }: GroupToastProps) => {
  const { colors: themeColors } = useTheme();
  const slideAnim = useRef(new Animated.Value(-100)).current;

  const userCount = activeUsers.length;
  let displayMessage = '';

  if (userCount === 1) {
    displayMessage = `${activeUsers[0].firstname} is speaking...`;
  } else if (userCount === 2) {
    displayMessage = `${activeUsers[0].firstname} & ${activeUsers[1].firstname} are speaking...`;
  } else if (userCount > 2) {
    displayMessage = `${activeUsers[0].firstname} and ${
      userCount - 1
    } others are speaking...`;
  }

  useEffect(() => {
    if (userCount === 0) return;

    Animated.spring(slideAnim, {
      toValue: 20,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(slideAnim, {
        toValue: -100,
        duration: 500,
        useNativeDriver: true,
      }).start(() => onHide());
    }, 5000);

    return () => clearTimeout(timer);
  }, [userCount, onHide, slideAnim]);

  if (userCount === 0) return null;

  return (
    <Animated.View
      style={[
        styles.speakerToast,
        { transform: [{ translateY: slideAnim }] },
        { backgroundColor: themeColors.backgroundSecondary },
      ]}
    >
      <MaterialIcons name="mic" size={18} color={themeColors.primary} />
      <Text
        style={[styles.speakerText, { color: themeColors.text }]}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {displayMessage}
      </Text>
    </Animated.View>
  );
};
const formatMessageTime = (timestamp?: any) => {
  if (!timestamp) return 'Just now';
  const date =
    typeof timestamp === 'object' && 'toDate' in timestamp
      ? timestamp.toDate()
      : typeof timestamp === 'object' &&
          timestamp !== null &&
          'seconds' in timestamp
        ? new Date(timestamp.seconds * 1000)
        : new Date(timestamp);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return `${date.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })} · ${date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })}`;
};

const MessageBubble = React.memo(
  ({ msg, isOwnMessage, isHost, colors }: any) => {
    const firstName = msg.firstName || msg.firstname || '';
    const lastName = msg.lastName || msg.lastname || '';
    const username = msg.username || msg.userName || '';
    const role = isHost
      ? 'Host'
      : msg.role ||
        msg.senderRole ||
        (msg.usertype === 'lecturer'
          ? 'Host'
          : msg.usertype === 'student'
            ? 'Class participant'
            : msg.isExternalGuest
              ? 'Guest'
              : 'Class participant');
    const identity = formatUserIdentity(
      {
        firstname: firstName,
        lastname: lastName,
        username,
        displayName: msg.displayName,
        name: msg.name,
      },
      'Class participant',
    );
    const timestamp = msg.timestamp || msg.createdAt || msg.sentAt;

    return (
      <View
        style={[
          styles.messageRow,
          isOwnMessage ? styles.myMessageRow : styles.theirMessageRow,
        ]}
      >
        {!isOwnMessage && (
          <UserAvatar
            profilePic={msg.profilePic}
            firstName={firstName}
            lastName={lastName}
            username={username}
            style={styles.messageAvatar}
          />
        )}
        <View
          style={[
            styles.messageBubble,
            isOwnMessage ? styles.myMessage : styles.theirMessage,
          ]}
        >
          <View style={styles.senderHeader}>
            <UserIdentity
              firstname={identity}
              lastname={lastName}
              username=""
              tier={msg.tier || 'free'}
              isVerified={!!msg.isVerified}
              size="small"
              containerStyle={{
                ...styles.senderIdentity,
                backgroundColor: 'transparent',
              }}
            />
            <Text
              style={[
                styles.senderRole,
                { color: isOwnMessage ? colors.btnTextColor : colors.text },
              ]}
            >
              {role}
            </Text>
          </View>
          <Text
            style={[
              styles.messageText,
              { color: isOwnMessage ? colors.btnTextColor : colors.text },
            ]}
          >
            {msg.text}
          </Text>
          <Text
            style={[
              styles.messageTimestamp,
              { color: isOwnMessage ? colors.btnTextColor : colors.text },
            ]}
          >
            {formatMessageTime(timestamp)}
          </Text>
        </View>
        {isOwnMessage && (
          <UserAvatar
            profilePic={msg.profilePic}
            firstName={firstName}
            lastName={lastName}
            username={username}
            style={styles.messageAvatar}
          />
        )}
      </View>
    );
  },
);
const EMOJIS = ['😀','😂','😍','👍','👏','🎉','🙏','❤️','😊','🔥','👋','✅'];
const ChatInput = ({ text, onChangeText, onSend, colors }: any) => {
  const [emojiOpen, setEmojiOpen] = useState(false);
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {emojiOpen && (
        <View style={[styles.emojiRow, { backgroundColor: colors.backgroundSecondary, borderColor: colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {EMOJIS.map(emoji => (
              <TouchableOpacity
                key={emoji}
                onPress={() => {
                  onChangeText(`${text}${emoji}`);
                  setEmojiOpen(false);
                }}
                style={styles.emojiButton}
                accessibilityLabel={`Insert ${emoji}`}
              >
                <Text style={styles.emojiText}>{emoji}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <View
        style={[
          styles.chatInputRow,
          {
            backgroundColor: colors.background,
            borderColor: colors.border + '80',
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => setEmojiOpen(open => !open)}
          style={styles.emojiToggle}
          accessibilityRole="button"
          accessibilityLabel="Choose emoji"
        >
          <Text style={styles.emojiToggleText}>😊</Text>
        </TouchableOpacity>
        <TextInput
          placeholder="Type a message..."
          value={text}
          onChangeText={onChangeText}
          placeholderTextColor={colors.inputTextHolder}
          style={[styles.chatInput, { color: colors.text }]}
          onSubmitEditing={onSend}
        />
        <TouchableOpacity
          onPress={onSend}
          disabled={!text.trim()}
          style={styles.sendBtn}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          <MaterialIcons
            name="send"
            color={text.trim() ? colors.primary : colors.text}
            size={20}
          />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};
const AttendeeRow = React.memo(({ student, isWaving, colors }: any) => (
  <View style={styles.studentRow}>
    <UserAvatar
      profilePic={student.profilePic}
      firstName={student.firstname}
      lastName={student.lastname}
      username={student.username}
      style={styles.attendeesAvatar}
    />
    <View style={styles.studentInfo}>
      <UserIdentity
        firstname={student.firstname!}
        lastname={student.lastname}
        username={student.username}
        tier={student.tier || 'free'}
        isVerified={student.isVerified}
        size="small"
      />
    </View>
    {isWaving && (
      <MaterialIcons
        name="waving-hand"
        size={22}
        color={colors.primary}
        style={styles.waveIcon}
      />
    )}
  </View>
));
export const ChatModal = ({
  visible,
  onDismiss,
  messages,
  sendMessage,
  inputText,
  setInputText,
  colors,
  user,
  hostId,
}: any) => {
  const scrollViewRef = useRef<ScrollView>(null);
  // A fixed height (not "70%" of an auto-sized parent) so the message list
  // can flex and scroll on every platform.
  const { height: windowHeight } = useWindowDimensions();
  const sheetHeight = Math.min(windowHeight * 0.75, 720);
  useEffect(() => {
    if (visible) {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }
  }, [messages, visible]);

  return (
    <BottomSheet visible={visible} onDismiss={onDismiss}>
      <View
        style={[
          styles.bottomModalContainer,
          styles.chatSheet,
          { height: sheetHeight, backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <View style={styles.modalHandle} />
        <Text style={[styles.chatHeader, { color: colors.textDarker }]}>
          Live Class Chat
        </Text>

        <ScrollView
          ref={scrollViewRef}
          style={styles.messageList}
          contentContainerStyle={styles.messageListContent}
          showsVerticalScrollIndicator={false}
        >
          {messages.length === 0 && (
            <Text style={[styles.chatEmpty, { color: colors.text }]}>
              No messages yet. Say hello!
            </Text>
          )}
          {messages.map((msg: any) => (
            <MessageBubble
              key={msg.id}
              msg={msg}
              isOwnMessage={(msg.userId || msg.senderId) === user.uid}
              isHost={(msg.userId || msg.senderId) === hostId}
              colors={colors}
            />
          ))}
        </ScrollView>

        <ChatInput
          text={inputText}
          onChangeText={setInputText}
          onSend={sendMessage}
          colors={colors}
        />
      </View>
    </BottomSheet>
  );
};
export const AttendeeListModal = ({
  visible,
  onDismiss,
  attendees,
  wavers,
  colors,
}: any) => {
  // "70%" resolved against the auto-height sheet frame, so on web the list
  // grew past the window instead of scrolling.
  const { height: windowHeight } = useWindowDimensions();
  return (
    <BottomSheet visible={visible} onDismiss={onDismiss}>
      <View
        style={[
          styles.bottomModalContainer,
          {
            maxHeight: windowHeight * 0.7,
            backgroundColor: colors.backgroundSecondary,
          },
        ]}
      >
        <View style={styles.modalHandle} />
        <Text style={[styles.attendeeListTitle, { color: colors.textDarker }]}>
          Class Attendees ({attendees.length})
        </Text>
        <FlatList
          data={attendees}
          style={styles.attendeeFlatList}
          ListEmptyComponent={
            <Text style={[styles.chatEmpty, { color: colors.text }]}>
              No one has joined yet.
            </Text>
          }
          keyExtractor={item => item.uid}
          renderItem={({ item }) => (
            <AttendeeRow
              student={item}
              isWaving={wavers.some((w: any) => w.uid === item.uid)}
              colors={colors}
            />
          )}
        />
      </View>
    </BottomSheet>
  );
};
export const ConfirmationModal = ({
  visible,
  onDismiss,
  onConfirm,
  title,
  subText,
  colors,
  islecturer,
}: any) => (
  <Modal
    visible={visible}
    transparent
    animationType="fade"
    statusBarTranslucent
    onRequestClose={onDismiss}
  >
    <View style={styles.modalOverlay}>
      <View
        style={[
          styles.modalContainer,
          { backgroundColor: colors.backgroundSecondary },
        ]}
      >
        <MaterialIcons name="info-outline" size={50} color={colors.primary} />

        <Text style={[styles.modalTitle, { color: colors.textDarker }]}>
          {title}
        </Text>

        <Text style={[styles.modalSubText, { color: colors.text }]}>
          {subText}
        </Text>

        {/* Equal halves: CustomButton is full width by default, which pushed
            Cancel off the row. */}
        <View style={styles.modalButtonRow}>
          <TouchableOpacity
            onPress={onDismiss}
            style={[styles.modalButtonRowBtn, { borderColor: colors.primary }]}
            accessibilityRole="button"
          >
            <Text
              style={[styles.modalButtonRowBtnText, { color: colors.primary }]}
            >
              Cancel
            </Text>
          </TouchableOpacity>

          <CustomButton
            title={islecturer ? 'End Now' : 'Leave'}
            onPress={onConfirm}
            style={[
              styles.modalButtonRowBtn2,
              { backgroundColor: colors.btnColor },
            ]}
          />
        </View>
      </View>
    </View>
  </Modal>
);
/**
 * Compact "who's here" chip: a few overlapping avatars (latest profile pic,
 * or initials) followed by "+N" for everyone else. Kept small on purpose.
 */
export const ParticipantStack = ({
  participants,
  max = 3,
  onPress,
}: {
  participants: any[];
  max?: number;
  onPress?: () => void;
}) => {
  const { colors: themeColors } = useTheme();
  if (participants.length === 0) return null;
  const shown = participants.slice(0, max);
  const extra = participants.length - shown.length;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.8}
      style={styles.stackRow}
      accessibilityRole="button"
      accessibilityLabel={`${participants.length} participants`}
    >
      {shown.map((p, i) => (
        <View
          key={p.uid || i}
          style={[
            styles.stackRing,
            { borderColor: themeColors.background, zIndex: max - i },
            i > 0 && styles.stackOverlap,
          ]}
        >
          <UserAvatar
            profilePic={p.profilePic}
            firstName={p.firstname}
            lastName={p.lastname}
            username={p.username}
            style={styles.stackAvatar}
          />
        </View>
      ))}
      {extra > 0 && (
        <View
          style={[
            styles.stackRing,
            styles.stackOverlap,
            styles.stackMore,
            { borderColor: themeColors.background },
          ]}
        >
          <Text style={styles.stackMoreText}>+{extra > 99 ? '99' : extra}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};
const styles = StyleSheet.create({
  controlBtnWrap: { alignItems: 'center', width: 58 },
  controlBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBadge: {
    position: 'absolute',
    top: -4,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  controlLabel: { fontSize: 11, fontWeight: '700', marginTop: 5 },
  messageBubble: {
    padding: 10,
    borderRadius: 12,
    marginVertical: 4,
    maxWidth: '80%',
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 6,
    gap: 8,
  },
  myMessageRow: { justifyContent: 'flex-end' },
  theirMessageRow: { justifyContent: 'flex-start' },
  messageAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  senderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 6,
  },
  senderIdentity: {
    flexShrink: 1,
  },
  senderRole: {
    fontSize: 10,
    fontWeight: '700',
    opacity: 0.75,
    textTransform: 'capitalize',
  },
  myMessage: {
    alignSelf: 'flex-end',
    backgroundColor: PRIMARY_COLOR,
    borderBottomRightRadius: -5,
  },
  theirMessage: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: -5,
    borderColor: PRIMARY_COLOR_TINT,
    borderWidth: 0.8,
  },
  messageText: { fontSize: 14 },
  messageTimestamp: {
    fontSize: 10,
    opacity: 0.72,
    marginTop: 6,
    textAlign: 'right',
  },
  bottomOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheetFrame: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  chatSheet: { maxHeight: '100%', paddingBottom: 16 },
  messageListContent: { paddingBottom: 12, flexGrow: 1 },
  chatEmpty: {
    textAlign: 'center',
    opacity: 0.7,
    marginTop: 24,
    fontSize: 13.5,
  },
  stackRow: { flexDirection: 'row', alignItems: 'center' },
  stackRing: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    overflow: 'hidden',
  },
  stackOverlap: { marginLeft: -9 },
  stackAvatar: { width: '100%', height: '100%', borderRadius: 13 },
  stackMore: {
    backgroundColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stackMoreText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  lecturerTabAvatar: { width: 90, height: 90, borderRadius: 45 },
  bottomModalContainer: {
    padding: 20,
    width: '100%',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    maxHeight: '70%',
    paddingBottom: 40,
    position: 'relative',
  },
  chatHeader: {
    fontWeight: 'bold',
    fontSize: 18,
    marginBottom: 15,
  },
  messageList: { flex: 1 },
  attendeeFlatList: { flexGrow: 0 },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingLeft: 14,
    marginTop: 8,
  },
  emojiToggle: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiToggleText: { fontSize: 20 },
  emojiRow: {
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    marginTop: 8,
    overflow: 'hidden',
  },
  emojiButton: {
    width: 46,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: { fontSize: 22 },
  chatInput: {
    flex: 1,
    height: 48,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  studentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 15,
    width: '100%',
  },
  attendeesAvatar: {
    width: 45,
    height: 45,
    borderRadius: 22.5,
  },
  studentInfo: {
    marginLeft: 15,
    flex: 1,
  },
  waveIcon: {
    marginLeft: 7,
  },
  modalHandle: {
    width: 40,
    height: 5,
    backgroundColor: PRIMARY_COLOR_TINT,
    borderRadius: 10,
    alignSelf: 'center',
    marginBottom: 15,
  },
  attendeeListTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 20,
  },
  attendeeScrollList: {
    paddingBottom: 20,
  },
  modalContainer: {
    padding: 24,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    width: '90%',
    maxWidth: 420,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginVertical: 15,
  },
  modalSubText: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    marginBottom: 15,
  },
  modalButtonRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    alignItems: 'center',
    marginTop: 10,
  },
  modalButtonRowBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  modalButtonRowBtn2: {
    flex: 1,
    width: 'auto',
    height: 46,
    borderRadius: 14,
  },
  modalButtonRowBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 15,
  },
  previewVideo: {
    position: 'absolute',
    top: 45,
    right: 20,
    width: 70,
    height: 90,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: PRIMARY_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewVideoText: {
    fontSize: 12,
    marginTop: 10,
    fontWeight: 'bold',
  },
  overlayBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  muteAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginRight: 6,
  },
  muteAllText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginLeft: 4,
  },
  waveText: { fontSize: 14, flex: 1 },
  waveToast: {
    position: 'absolute',
    top: 20,
    right: 20,
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 25,
    elevation: 5,
    shadowColor: PRIMARY_COLOR_TINT,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    zIndex: 100,
    maxWidth: '70%',
  },
  speakerToast: {
    position: 'absolute',
    bottom: 80,
    right: 20,
    padding: 15,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '70%',
    zIndex: 100,
  },
  speakerText: {
    fontSize: 14,
    marginLeft: 5,
  },
  lecturerTab: {
    position: 'absolute',
    right: 15,
    bottom: 15,
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 1,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    zIndex: 100,
  },
  mediaContainer: {
    flex: 1,
    overflow: 'hidden',
    position: 'absolute', // Fills the parent
    top: 0,
    left: 0,
  },
  lecturerVideo: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  otherSection: {
    width: '100%',
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  nameText: {
    fontSize: 12,
    fontWeight: 'bold',
    marginRight: 5,
  },
});
export interface MiniPlayerAction {
  icon: string;
  onPress: () => void;
  danger?: boolean;
  active?: boolean;
}

/**
 * The live class shrunk to a floating player (see LiveClassContext). Tapping
 * the video expands it again; `actions` are the few controls worth keeping.
 */
export const LiveMiniPlayerCard = ({
  video,
  isLive,
  title,
  onExpand,
  actions = [],
}: {
  video: React.ReactNode;
  isLive: boolean;
  title: string;
  onExpand: () => void;
  actions?: MiniPlayerAction[];
}) => {
  const { colors } = useTheme();
  return (
    <View style={miniStyles.container}>
      <Pressable style={miniStyles.video} onPress={onExpand}>
        {video}
        <View style={[miniStyles.livePill, !isLive && miniStyles.livePillWaiting]}>
          <View style={miniStyles.liveDot} />
          <Text style={miniStyles.livePillText}>{isLive ? 'LIVE' : 'WAITING'}</Text>
        </View>
        <View style={miniStyles.expandBadge}>
          <MaterialIcons name="open-in-full" size={13} color="#fff" />
        </View>
      </Pressable>
      <View style={miniStyles.strip}>
        <Text
          style={[miniStyles.title, { color: colors.textDarker }]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {actions.map(a => (
          <TouchableOpacity
            key={a.icon}
            onPress={a.onPress}
            hitSlop={6}
            style={[
              miniStyles.action,
              a.danger && { backgroundColor: '#E53935' },
              a.active && { backgroundColor: PRIMARY_COLOR },
            ]}
          >
            <MaterialIcons
              name={a.icon}
              size={17}
              color={a.danger || a.active ? '#fff' : colors.textDarker}
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const miniStyles = StyleSheet.create({
  container: { flex: 1 },
  video: {
    flex: 1,
    backgroundColor: '#0d0d0f',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  livePill: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#E53935',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  livePillWaiting: { backgroundColor: 'rgba(120,120,120,0.7)' },
  liveDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#fff' },
  livePillText: { color: '#fff', fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  expandBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    padding: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  strip: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    gap: 6,
  },
  title: { flex: 1, fontSize: 12, fontWeight: '700' },
  action: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(120,120,120,0.16)',
  },
});
