
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getStorage } from "firebase/storage";
import { initializeAuth, inMemoryPersistence, signInWithCustomToken, signOut } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fetchFirebaseCustomToken } from "../utils/secureApi";
import {
  APIKEY,
  AUTH_DOMAIN,
  PROJECT_ID,
  STORAGE_BUCKET,
  MESSAGING_SENDER_ID,
  APP_ID,
  MEASUREMENT_ID
} from '../config/environment';

const firebaseConfig = {
  apiKey: APIKEY,
  authDomain: AUTH_DOMAIN,
  projectId: PROJECT_ID,
  storageBucket: STORAGE_BUCKET,
  messagingSenderId: MESSAGING_SENDER_ID,
  appId: APP_ID,
  measurementId: MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);
export const storage = getStorage(app); 

// Storage security rules require a signed-in iCampus user. The app signs in
// to Firebase Auth with a custom token from the backend (it carries the
// user's schoolCode / usertype claims) right before a direct upload.
// In-memory persistence: the session only needs to outlive the upload.
const auth = initializeAuth(app, { persistence: inMemoryPersistence });

// The iCampus access token the current Firebase session was created for. A
// different token (refresh, logout, another account) signs in again, so a
// session never outlives the account that created it.
let sessionFor: string | null = null;

export const ensureFirebaseUploadSession = async () => {
  const accessToken = await AsyncStorage.getItem('accessToken');
  if (auth.currentUser && accessToken && sessionFor === accessToken) return;
  if (auth.currentUser) await signOut(auth).catch(() => {});
  const token = await fetchFirebaseCustomToken();
  await signInWithCustomToken(auth, token);
  sessionFor = accessToken;
};
