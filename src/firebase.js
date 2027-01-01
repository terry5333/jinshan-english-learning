import { initializeApp, getApps } from 'firebase/app';
import { browserLocalPersistence, getAuth, GoogleAuthProvider, setPersistence, signInWithPopup, signOut } from 'firebase/auth';
import { addDoc, collection, doc, getDoc, getFirestore, setDoc, serverTimestamp } from 'firebase/firestore';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};
export const firebaseReady = ['apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId'].every((key) => Boolean(config[key]));
const app = firebaseReady ? (getApps()[0] || initializeApp(config)) : null;
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;
export const analytics = app && typeof window !== 'undefined' && config.measurementId
  ? import('firebase/analytics').then(async ({ getAnalytics, isSupported }) => (await isSupported()) ? getAnalytics(app) : null).catch(() => null)
  : Promise.resolve(null);

export async function signInWithGoogle() {
  if (!auth) throw new Error('Firebase 尚未設定，請先填寫 .env.local。');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  await setPersistence(auth, browserLocalPersistence);
  return signInWithPopup(auth, provider);
}
export async function signOutUser() { if (auth) await signOut(auth); }
export async function getUserProfile(uid) {
  if (!db) throw new Error('Firebase 尚未設定。');
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? snapshot.data() : null;
}
export async function claimStaffInvite(user) {
  if (!db || !user?.email) return null;
  const snapshot = await getDoc(doc(db, 'staffInvites', user.email.toLowerCase()));
  if (!snapshot.exists()) return null;
  const invite = snapshot.data();
  const profile = { role: invite.role, classIds: invite.classIds || [], email: user.email.toLowerCase(), displayName: user.displayName || user.email, createdAt: serverTimestamp() };
  await setDoc(doc(db, 'users', user.uid), profile);
  return profile;
}
export async function uploadR2File(file, category, itemLabel) {
  if (!auth?.currentUser) throw new Error('請先以教師或管理員 Google 帳號登入。');
  const token = await auth.currentUser.getIdToken();
  const response = await fetch('/api/r2-upload-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ filename: file.name, contentType: file.type, category, itemLabel }),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || '無法建立 R2 上傳連結');
  const uploaded = await fetch(result.uploadUrl, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
  if (!uploaded.ok) throw new Error('R2 上傳失敗，請確認 bucket CORS 設定');
  await addDoc(collection(db, 'media'), {
    category, itemLabel, objectKey: result.objectKey, fileName: file.name,
    contentType: file.type, uploadedBy: auth.currentUser.uid, createdAt: serverTimestamp(),
  });
  return result.objectKey;
}
export const uploadSpeakingAudio = (file, category, itemLabel) => uploadR2File(file, category, itemLabel);
