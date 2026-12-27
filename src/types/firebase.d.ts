import { NavigationProp } from '@react-navigation/native';

export type UserType = 'student' | 'lecturer' | 'otherUser' | 'enterprise';
export type TransactionType = 'buy' | 'withdraw' | 'transfer' | 'recieve';
export type PurchaseTransactionType = 'pending' | 'successful' | 'rejected';
export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'seen' | 'deleted';
export type AttachmentType = 'image' | 'video' | 'file';
export type DeliveryGateway = 'drop_off' | 'home_delivery';
export type UserTier = 'free' | 'pro' | 'premium'; 
export type InstitutionTier = 'basic' | 'pro' | 'premium';
export type ThemeType = 'light' | 'dark' | 'system';
export type AdminRole = "super_admin" | "moderator" | "support" | "finance" | "analyst" | 'school_administrator';
export type SuspiciousActivityType = 
  | "UNRECOGNIZED_LOCATION"
  | "SESSION_REVOKED";
export interface SuspiciousActivity {
  type: SuspiciousActivityType;
  timestamp: string; 
}
export interface PhoneNumber {
  number: string;
  isVerified: boolean;
  verifiedVia: 'sms' | 'whatsapp';
  addedAt: string;
}
type WelcomePayload = { userName: string };
type OrderCancelledPayload = {
  orderId: string;
  productName: string;
  reason: string;
  buyerName: string;
  date: Date | string;
  time: Date | string;
};
type NewOrderPayload = { 
  orderId: string;
  productName: string;
  buyerName: string;
  amount: number;
  deliveryMethod: string;
  stationName: string;
  stationAddress: string;
  buyerAddress: string;
  buyerPhoneNumber: string;
  date: Date | string;
  time: Date | string; 
};
type OrderDroppedOffPayload = { 
  userName: string;
  productName: string;
  orderId: string;
  stationName: string;
  stationAddress: string;
};
type AgentAwaitingPickupPayload = { 
  agentName: string;
  productName: string;
  orderId: string;
  stationName: string;
  date: Date | string;
  time: Date | string;
};
type NewLoginPayload = { 
  userName: string;
  ipAddress: string;
  location: string;
  date: Date | string;
  time: Date | string;
};
type PasswordChangedPayload = { 
  userName: string;
  date: Date | string;
  time: Date | string;
};
type OrderCompletedPayload = { 
  amount: string;
  userName: string;
  productName: string;
  orderId: string;
  role: "agent" | 'seller';
};
type PostDeletionPayload = { 
  username: string;
  postId: string;
};
type LearningReminderPayload = { 
  productId: string;
  currentProgress: number
};
type TestSubmittedPayload = { 
  testId: string;
  submissionId: string;
  isFlagged: boolean;
  actionEnforced: "SCORE_NULLIFIED" | "RECORDED";
  title: string;
};
type ExceptionSubmittedPayload = { 
  exceptionId: string;
  newBalance: number;
  courseTitle: string;
  lectureTitle: string;
};
type CoursesExtractedPayload = { 
  courseCount: number;
  level: string;
  matricNo: string;
  semester: string;
  session: string;
};
type PasswordResetCodePayload = { 
  code: number;
  userName: string;
  expiryTime: Date | string;
};
type EmailVerificationPayload = { 
  code: number;
};
type LectureReminderPayload = { 
  courseId: string;
  lectureId: string;
  topicName: string;
  startTime: Date | string;
  endTime?: Date | string;
  date?: Date | string;
  location?: string;
  lectureType: 'Physical' | 'Online' | 'Recorded';
  isLecturer?: boolean;
  userName: string;
};
type AssessmentReminderPayload = {
  courseId: string;
  assessmentId: string;
  testTitle: string;
  reminderType:
    | 'start'
    | 'live'
    | 'deadline-day'
    | 'deadline-hour'
    | 'deadline';
  scheduledStart?: Date | string;
  dueDate?: Date | string;
  course?: {
    courseId: string;
    courseTitle?: string;
    courseCode?: string;
  };
};
type SubscriptionUpgradedPayload = { 
  userName: string;
  tier: UserTier,
  amount: number;
  currency: string;
  transactionId: string;
};
type IcashPinResetPayload = { 
  userName: string;
  date: Date | string;
  time: Date | string;
};
type CourseCompletedPayload = { 
  userName: string;
  productName: string;
  pdfUrl: string;
  productId: string;
};


type ActionPayloadMap = {
  COURSE_COMPLETED: CourseCompletedPayload;
  WELCOME_USER: WelcomePayload;
  ORDER_CANCELLED: OrderCancelledPayload;
  NEW_ORDER: NewOrderPayload;
  ORDER_DROPPED_OFF: OrderDroppedOffPayload;
  AGENT_AWAITING_PICKUP: AgentAwaitingPickupPayload;
  NEW_LOGIN: NewLoginPayload;
  PASSWORD_CHANGED: PasswordChangedPayload;
  ORDER_COMPLETED: OrderCompletedPayload;
  POST_DELETION: PostDeletionPayload;
  LEARNING_REMINDER: LearningReminderPayload;
  TEST_SUBMITTED: TestSubmittedPayload;
  EXCEPTION_SUBMITTED: ExceptionSubmittedPayload;
  COURSES_EXTRACTED: CoursesExtractedPayload;
  PASSWORD_RESET_CODE: PasswordResetCodePayload;
  EMAIL_VERIFICATION: EmailVerificationPayload;
  LECTURE_REMINDER: LectureReminderPayload;
  ASSESSMENT_REMINDER: AssessmentReminderPayload;
  SUBSCRIPTION_UPGRADED: SubscriptionUpgradedPayload;
  ICASH_PIN_RESET: IcashPinResetPayload;
  // ... add all other types here
};

export interface PostReposter {
  uid: string;
  firstname: string;
  lastname?: string;
  username?: string;
  tier: UserTier,
  organizationName?: string | null;
  profilePic: string[],
  repostedAt?: string | null;
  isVerified?: boolean;
};
export interface PostAuthor {
  uid: string;
  firstname: string;
  lastname?: string;
  username?: string;
  tier: UserTier,
  organizationName?: string | null;
  profilePic: string[],
  isVerified?: boolean;
  usertype?: UserType | null;
};
/** "public": everyone. "school": a school memo for its students and lecturers. */
export type PostAudience = 'public' | 'school';
export interface CommentMedia {
  url: string;
  previewUrl?: string;
  width?: number | null;
  height?: number | null;
}
/** A comment as returned by GET /posts/:postId/comments. */
export interface PostComment {
  commentId: string;
  postId: string;
  parentId: string | null;
  type: 'text' | 'gif' | 'sticker';
  text: string;
  media?: CommentMedia | null;
  likes: string[];
  likesCount: number;
  createdAt: string | null;
  author: PostAuthor;
  replyCount: number;
  /** Up to two replies previewed under a top-level comment. */
  replies?: PostComment[];
  /** Client-only: sending, or failed to send. */
  pending?: boolean;
  failed?: boolean;
}
export interface GifResult {
  id: string;
  url: string;
  previewUrl: string;
  width: number | null;
  height: number | null;
  title?: string;
}
export interface UserSession {
  sessionId: string;
  deviceId: string;
  deviceName: string;
  deviceType: string;
  ipAddress: string;
  location: string;
  lastUsed: Date;
  refreshToken: string
};
export interface CartItem {
  productId: string;
  quantity: number;
  selectedColor?: string; 
  selectedSize?: string;  
}
export interface User {
  uid: string;
  bio?: string;
  providerId?: string;
  schoolAvatarUrl?: string;
  institutionTier?: InstitutionTier;
  theme: ThemeType;
  subaccountId?: string;
  /** Bank account sellers withdraw to. */
  payoutAccount?: {
    bankCode: string;
    bankName?: string | null;
    accountNumber: string;
    accountName?: string | null;
    currency?: string;
  };
  subscriptionExpiresAt?: any;
  headline?: string;
  sessions?: UserSession[];
  usertype?: UserType;
  firstname?: string;
  lastname?: string;
  username?: string;
  isFirstLogin?: boolean;
  schoolName?: string;
  organizationName?: string;
  website?: string;
  jobTitle?: string;
  verificationToken?: string;
  email: string;
  pendingSalesBalance?: number;
  staffId?: string;
  likes?: string[]; 
  bookmarks?: string[];
  accessToken: string;
  password: string;
  currencyCode?: string;
  tier?: UserTier;
  matricNumber?: string;
  department?: string;
  profilePic?: string[];
  hasSubscribed: boolean;
  createdAt: string;
  isStillInSchool?: boolean;
  twoFactorEnabled?: boolean;
  lastLogin?: string;
  suspiciousActivity?: SuspiciousActivity[]; 
  phoneNumbers?: PhoneNumber[];
  country?: string;
  schoolCode?: string;
  current_level?: string;
  coursesEnrolled?: Course['courseId'];
  isVerified?: boolean;
  userToken?: string;
  tokenCreatedAt?: string,
  coursesTeaching?: Course['courseId'];
  cart?: CartItem[];
  favorites?: string[];
  purchaseHistory?: Order['orderId']; 
  salesHistory?: Order['orderId'];
  userAccountDetails?: UserBankOrCardDetails['userId'];
  secondSemesterUnits?: string,
  firstSemesterUnits?: string,
  skills?: string[]; 
  recoveryEmails?: { email: string; isVerified: boolean; addedAt: string; }[];
  isSuspended: boolean;
  isInstitutionAdmin: boolean;
};
export interface Admin {
  uid: string;
  firstname: string;
  lastname: string;
  email: string;
  adminType: AdminRole;
  profilePic: string[];
  country?: string;
  isVerified: boolean;
  lastAccessed: string;
  sessions?: UserSession[];
  createdAt: string;
  schoolCode?: string;
}
export interface Notification<T extends keyof ActionPayloadMap = any> {
  notificationId: string; 
  isRead: boolean;
  createdAt: string,
  recipientId: string;
  recipientEmail?: string;
  senderId?: string;
  recipientUserType?: string;
  category: 
    "auth" | 
    "social" |
    "classroom" |
    "store" |
    "finance" |
    "profile" |
    "security" |
    "reminder" |
    "signup" |
    "subscription"
  ;
  currency?: string;
  actionType: T;
  title: string;
  message: string;
  relatedEntity?: {
    entityId: string;
    entityType: string;
  };
  payload: ActionPayloadMap[T];
}
export interface userPreferences
  {
    userId: string;
    notifications?: {
      auth: boolean;
      social: boolean;
      classroom: boolean;
      store: boolean;
      finance: boolean;
      profile: boolean;
      security: boolean;
    };
    channels?: {
      push: boolean;
      email: boolean;
      socket: boolean;
    };
    theme: "light" | "dark" | "system-default";
    language: string;
    quietHours?: {
      enabled: boolean;
      start: string;
      end: string; 
    }
  };
export interface AudioRecording {
  id: string;
  audioRecordingId: string;
  classSessionId: ClassSession.classSessionId;
  segments?: string[];
  recordedBy: User.uid; // lecturer UID
  audioUrl: string;
  createdAt: string;
  duration?: string;
}
export interface GeolocationPosition {
  coords: {
    latitude: number;
    longitude: number;
    altitude: number | null;
    accuracy: number;
    altitudeAccuracy: number | null;
    heading: number | null;
    speed: number | null;
  };
  timestamp: number;
}
export interface GeolocationError {
  code: number;
  message: string;
  PERMISSION_DENIED: number;
  POSITION_UNAVAILABLE: number;
  TIMEOUT: number;
}
export interface DropOffStation {
  id: string;
  name: string;        
  address: string;     
  code: string;        
  contactPerson?: string; 
  agentId: string;
  images: string[];
  latitude?: number;
  longitude?: number;
  distance?: string;
  status: "pending" | "confirmed";
  createdAt:  Date | string;
}
export interface GeoPoint {
  lat: number;
  lng: number;
}
export interface Product {
  _id?: string;
  id: string;
  productId: string; 
  sellerId: string; 
  currency: string;
  nationalityOfSeller: string;
  impressions: number;
  sales: number;
  schoolName?: string;
  type: 'physical';
  category: string;
  title: string;
  description?: string;
  price: number; 
  mediaUrls: string[]; 
  amountInStock: number;
  physicalDetails?: {
    colors?: string[];
    sizes?: string[];
    inStock: string;
    weightKg: string; 
    sellerGateways: DeliveryGateway[];
    isNationalShippingAvailable?: boolean;
    dropOffAddress: DropOffStation[];
    /** Seller's maximum selling distance in km; null/absent = anywhere. */
    salesRadiusKm?: number | null;
  };
  ratings: {
    userId: string;
    score: number;
    comment: string;
  }[];
  favCount: number;
  isAvailable: boolean;
  createdAt: string;
  niche:
      "Electronics" |
      "Fashion" |
      "Stationery" |
      "Snacks and Deserts" |
      "Food" | 
      'Health & Beauty' | 
      'Footwears'
}
export interface ProductSale {
  sellerId: string;
  productId: string;
  orderId: string;
  productType: 'physical' | 'file';
  quantity: number;
  amountPaid: number;
  buyerId: string;
  netEarnings: number;
  createdAt: string | Date;
}
export interface MarketplaceOrder {
  orderId: string;
  amountPaidCurrencyCode: string;
  buyerId: string;
  sellerId: string;
  productId: string;
  productName: string;
  productType: 'physical' | 'file'; 
  deliveryMethod: DeliveryGateway;
  quantity: number;
  cancellationReason: string;
  amountPaid: number;
  status: "pending_delivery" | "completed" | "cancelled" | "dropped_off";
  selectedStation?: DropOffStation;
  fileUrl?: string;
  createdAt: string;
  agentId?: string;
  verificationQrCode?: string;
  isVerifiedByScan?: boolean;
  completedAt?: string
}
export interface iCampusOperationalInstitutionSchema {
  id?: string;
  schoolName: string;
  contactEmail: string;
  schoolCode: string;
  dateJoined: Date | string;
  timeJoined: Date | string;
  logo: string;
  currentiScoreAvg: number;
  previousiScoreAvg: number;
  createdAt: Date | string;
};
export interface Transactions {
  transactionId: string; 
  userId: string;
  type:
      "payment" |
      "refund" |
       'checkout' | 
       'payout'
  ;
  payType: 'in' | 'out';
  title: string;
  amount: number;
  status: "pending" | "success" | "failed";
  reference: string,
  currency: string,
  metadata?: TransactionMetadata,
  createdAt?: string
};
interface UserProfileSummary {
  username: User['username'];
  itagusername?: User['itagusername'];
  email?: User['email'];
}

interface TransactionMetadata {
  recipientId?: string;
  senderId?: string;
  note?: string;
}
export interface UserBillingAddressDetails {
  state?: string;
  city?: string;
  street?: string;
  zip?: string
}
export interface UserBankOrCardDetails {
  id?: string; 
  userId: string; 
  method: 'card' | 'bank';
  paymentToken: string; 
  lastFourDigits?: string;
  cardBrand?: string;
  bankName?: string;
  bankAccNumber?: string;
  bankCode?: string;
  accountHolderName?: string;
  country?: string;
  isDefault: boolean;
  expiryMonth?: string;
  expiryYear?: string;
  billingAddressDetails?: UserBillingAddressDetails;
  createdAt: string;
  updatedAt?: string;
}
export interface PollOption {
  optionId: string;
  text: string;
  votes: string[]; 
}
export interface Posts {
  _id: string;
  id: string;
  postId: string;
  content: string;
  media?: {
    mediaType: string | null;
    url: string | string[];
  };
  likes?: string[];
  /** Comments are paged separately (fetchPostCommentsAPI); only the count travels with the post. */
  commentsCount?: number;
  repostsCount?: number;
  audience?: PostAudience;
  schoolCode?: string | null;
  status?: 'visible' | 'hidden';
  bookmarks?: string[];
  impressions?: number;
  shares?: string[]; 
  isRepost: boolean;
  originalPostId?: string; 
  repostersDetails: PostReposter[],
  featuredReposter?: PostReposter | null;
  /** null for legacy posts with no recorded author. */
  postAuthorsDetails: PostAuthor | null;
  sharesCount?: number;
  createdAt: string;
  poll?: {
    options: PollOption[];
    expiresAt: string; 
    totalVotes: number;
  };
  originalAuthor?: string
  postType?: "media" | "job" | "event" | "poll";
  jobMetadata?: {
    title: string;
    company: string,
    location: string, 
    type: "Full-time" | "Part-time" | "Internship" | "Contract" | 'Freelance',
    salaryRange: string,
    applicationLink: string,
  };
  eventMetadata?: {
    title: string,
    location: string, 
    isVirtual: boolean,
    attendees: string[];
    startTime: Date;
    endTime: Date;
    date: Date;
  };
}
export interface Comment {
  commentId: string;
  userId: string; 
  comment: string;
  likes: string[];
  parentId: string;
  createdAt: string;
  replies?: Comment[];
}
export interface Lecture {
  id: string;
  _id?: string;
  courseId: Course['courseId'] | null;
  topicName: string;
  hostId?: string;
  allowExternalGuests?: boolean;
  lectureType: 'Physical' | 'Online';
  location?: string;
  startTime: Date; 
  streamUrl?: string;
  sharedScreenStreamUrl?: string;
  endTime: Date;
  date: Date;
  isLive?: boolean;
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled' | 'postponed';
  isTaught: boolean;
  videoUrl?: string; 
  resources?: string[];
  attendance?: User.uid[];
  getAttendanceMode?: 'Uploaded' | 'Online'; 
  /** Physical class: students can check in right now. */
  attendanceOpen?: boolean;
  /** Physical class: when the lecturer last finished taking attendance. */
  attendanceTakenAt?: Date | string;
  isLecturerMuted?: boolean;   
  isLecturerCameraOn?: boolean;
  lecturerCameraUrl?: string; 
  views?: number;
  likes?: number 
  comments?: Comment[];
  department?: string;
  level?: string;
}
export interface CourseResource {
  resourceId: string;
  resourceTitle: string;
  resourceUrl: string;
  resourceSize?: string | number;
  resourceMimetype?: string;
  uploadedAt?: string;
  uploadedBy?: string;
  uploadedById?: string;
}
export interface Course {
  id: string;
  _id?: string;
  courseId: string;
  courseCode?: string;
  courseTitle?: string;
  niche?: string;
  department: string;
  courseContents?: string[];
  resources?: CourseResource[];
  assignments?: Assignment[];
  level?: string;
  tests?: CreateTestPayload[];
  schoolName?: string;
  lecturerIds?: string[]; 
  studentsEnrolled: string[];
  credits?: number;
  semester?: string; 
  session?: string;
  createdAt: string; 
  isActive?: boolean;
  price?: number;            
  thumbnailUrl?: string;
  rating?: number;  
  description?: string;        
  totalReviews?: number;
  isPublished?: boolean;    
  instructorName?: string;  
  courseDuration?: string; 
  reviews?: Review[];
}
export interface CourseException {
  _id?: string;
  id: string;
  studentId: User['uid'];
  studentInfo: {
    fullname?: string;
    matricNumber?: string;
  };
  department?: string;
  courseInfo: {
    courseTitle?: string;
    courseCode?: string;
  };
  courseId: string;
  lectureId: string;
  reasonCategory: 'Medical' | 'Family Emergency' | 'Technical Issue' | 'Personal' | 'Other';
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  lecturerComment?: string;
  date: string;
  attachmentUrl?: string | null;
  createdAt: string;
}
export interface Assignment {
  _id?: string;
  id: string;
  assignmentId?: string;
  title: string;
  submissionInfo?: string;
  courseId: Course['courseId'];
  lectureId?: Lecture['id'];
  fileUrl?: string;
  fileUrls?: string[];
  attachments?: Array<{
    url: string;
    type?: 'image' | 'file';
    fileName?: string;
    mimeType?: string;
    size?: number;
  }>;
  uploadedAt?: string;
  uploadedBy?: string;
  uploadedById?: string;
  dueDate: string; 
  createdAt?: string;
  submissionMethod: 'Online' | 'Physical'; 
  submissions?: {
    studentId: string;
    fileUrl?: string; // Optional for Physical
    submittedAt: string;
    venue?: string;
    isReceived: boolean; 
  }[];
}
export type CreateLecturePayload = Omit<
  Lecture, 
  'id' | '_id' | 'isTaught' | 'attendance' | 'status'
>;
export interface Question {
  id: string;
  type: 'MCQ' | 'ShortAnswer' | 'TrueFalse';
  questionText: string;
  options?: string[];
  correctAnswer: string; 
}
export interface CreateTestPayload {
  id?: string;
  _id?: string;
  courseId: Course['courseId'];
  description?: string;
  title: string;
  duration: number; 
  totalMarks: number; 
  questions: Question[];
  isPublished: boolean;
  status: 'published' | 'draft';
  createdAt: string;
  dueDate: Date;
  scheduledStart?: Date; 
  endTime?: Date,
}

export interface TestSubmission {
  testId: string;
  totalPossibleScore?: number;
  studentId: string; 
  studentName: string;
  matricNumber: string; 
  answers: { questionId: string; studentAnswer: string }[];
  score: number;
  status: 'submitted' | 'graded' | 'pending' | 'cancelled';
  isCancelled?: boolean;
  cancellationReason?: string | null;
  isFlagged?: boolean;
  flagReasons?: string[];
  verificationStatus?: string;
  proctoringVideoUrl?: string | null;
  submittedAt: Date;
  proctoringData?: {
    deviceId: string;
    entrySelfieUrl: string;
    liveness?: string | null;
    tabSwitchCount: number;
    totalStrikes?: number;
    identityMismatches?: number;
    multipleFaceCount?: number;
    lookAwayCount?: number;
    interruptions?: Array<{
      at: string;
      seconds: number;
      kind: 'brief' | 'left';
      counted: boolean;
    }>;
    snapshots?: Array<{
      at: string;
      reason: string;
      outcome: string;
      faceCount?: number | null;
      lookingAtScreen?: boolean | null;
      suspicious?: string | null;
    }>;
    proctoringVideoUrl?: string | null;
    ipAddress: string;
  };
  startTime?: Date
}
export interface Attachment {
  url: string;
  type: AttachmentType;
  fileName?: string; 
  fileSize?: number;
}
export type AssistantMessage = {
  id?: string;
  status?: string;
  role: 'user' | 'model';
  content: string;
  attachments?: {
    url: string;
    type: 'image' | 'file';
    fileName?: string;
  }[];
};

export type VerifiedStudent = {
  firstname: string;
  lastname: string;
  department: string;
  current_level: string;
  matricNumber: string;
  schoolAvatarUrl?: string;
  isVerified: boolean;
  isStillInSchool?: boolean;
  email: string;
};
export interface SchoolMetrics {
  users: {
    verifiedStudents: number;
    verifiedLecturers: number;
    onboardingGrowth: {
      month: string;
      students: number;
      lecturers: number;
    }[];
  };
  courses: {
    totalActiveCourses: number;
    departmentBreakdown: Record<string, number>;
    allocationStatus: {
      assigned: number;
      unassigned: number;
    };
    studentEnrollmentDensity: number;
  };
  academics: {
    totalAssessmentsCreated: number;
    testSubmissionsCount: number;
    attendanceSyncVolume: number;
  };
  // Tiered analytics (utils/schoolAnalytics.js). Optional so older servers
  // that only send the legacy fields above still render.
  institution?: {
    schoolCode: string;
    name: string;
    logo: string | null;
    tier: InstitutionTier;
    tierLabel: string;
  };
  access?: { basic: boolean; professional: boolean; enterprise: boolean };
  locked?: { tier: string; label: string; features: string[] }[];
  generatedAt?: string;
  basic?: any;
  professional?: any | null;
  enterprise?: any | null;
}

export type SignupResponse = {
  verified?: boolean;
  email?: string;
  message?: string;
  token?: string;
};

export type VerifiedInstructor = {
  firstname: string;
  lastname: string;
  department: string;
  staff_id: string;
  isVerified: boolean;
  schoolAvatarUrl: string;
  email: string;
};
export interface Review {
  reviewerId: string;
  targetId: string;
  targetType: "product" | "seller" | "agent" | "course" | "lecturer";
  orderId?: string;
  rating: number;
  comment?: string;
  mediaUrls?: string[];
  attributes?: {
    deliverySpeed: number;
    accuracy: number;
    clarity: number;
  },
  createdAt: Date;
  id?: string;
  reviewId?: string;
  /** What was reviewed, resolved by the seller-reviews endpoint. */
  subject?: ReviewSubject;
};
export interface ReviewSubject {
  type: "product" | "seller" | "agent" | "course" | "lecturer" | "file";
  id: string | null;
  title: string;
  image: string | null;
  price: number | null;
  orderId: string | null;
  quantity: number | null;
  /** e.g. "Blue · M" from the order. */
  variant: string | null;
  /** The buyer rated the store (via an order), not the listing itself. */
  isStoreReview: boolean;
}
export interface ReviewSummary {
  total: number;
  averageRating: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
}
export interface ChatMessage {
  id: string;
  text?: string; 
  senderId: string;
  userId?: string;
  username?: string;
  firstname?: string;
  lastname?: string;
  tier?: 'free' | 'pro' | 'premium';
  isVerified?: boolean;
  usertype?: string;
  role?: string;
  senderRole?: string;
  recipientId?: string;
  firstName: string;
  lastName?: string;
  timestamp: string;
  createdAt?: string;
  sentAt?: string;
  profilePic?: string | string[];
  status: MessageStatus;
  attachments?: Attachment[];
  isEdited?: boolean;
  deletedBy?: string;
}
export interface SupportTicket
  {
    userId: string;
    guestEmail?: string;
    ticketRefId: string;
    source: "in-app"| "email";
    originalMessage?: string;
    category: 
     "technical" | "billing" | "content" | "other" | 'general';
    summary?: string;
    severity: "low" | "medium" | "high" | "critical";
    status: "open" | "pending";
    thread?: [
      {
        sender: string;
        message: string;
        timestamp: Date;
      },
    ],
  createdAt?: string;
  updatedAt?: string;
  };
export interface TaxEntry
  {
    transactionReference: string;
    taxType: "product_tax" | "withdrawal_tax" | "exception_tax";
    amount: number;
    currency:  string;
    date: Date;
    sourceDetails: {
      userId: string;
      relatedTransactionId: string
    },
  };

export interface EntityItem {
  id: string;
  name?: string;
  schoolName?: string;
  address?: string;
  createdAt?: string | Date;
}
export interface AdItem {
  id: string;
  type: 'image' | 'video';
  mediaUrl: string;
  targetUrl?: string;
  advertiserLogo: string;
  advertiserName: string;
  tagline?: string;
  addedBy: string;
  schoolCode?: string;
  creatorType: 'school_administrator' | 'super_admin';
}