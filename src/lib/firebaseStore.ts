import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  doc,
  setDoc,
  getDocs,
  collection
} from 'firebase/firestore';
import fs from 'fs';
import path from 'path';
import { User, Post, Message } from '../types.js';
import { SEED_ACCOUNTS, INITIAL_POSTS, INITIAL_MESSAGES } from '../data/seedUsers.js';

let db: any = null;

try {
  const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(configPath)) {
    const configData = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    const app = getApps().length === 0 ? initializeApp(configData) : getApps()[0];
    const databaseId = configData.firestoreDatabaseId || '(default)';
    db = getFirestore(app, databaseId);
    console.log(`[Firebase] Initialized Firestore successfully for database: ${databaseId}`);
  } else {
    console.warn('[Firebase] firebase-applet-config.json not found!');
  }
} catch (error) {
  console.error('[Firebase] Initialization error:', error);
}

export type StoredUser = User & { password?: string };

export async function loadFirestoreData(): Promise<{
  users: StoredUser[];
  posts: Post[];
  messages: Message[];
}> {
  if (!db) {
    console.warn('[Firebase] Firestore not initialized, returning seed defaults.');
    return {
      users: [...SEED_ACCOUNTS],
      posts: [...INITIAL_POSTS],
      messages: [...INITIAL_MESSAGES],
    };
  }

  try {
    // 1. Fetch Users
    const usersSnapshot = await getDocs(collection(db, 'users'));
    let loadedUsers: StoredUser[] = [];
    usersSnapshot.forEach(docSnap => {
      loadedUsers.push(docSnap.data() as StoredUser);
    });

    // 2. Fetch Posts
    const postsSnapshot = await getDocs(collection(db, 'posts'));
    let loadedPosts: Post[] = [];
    postsSnapshot.forEach(docSnap => {
      loadedPosts.push(docSnap.data() as Post);
    });

    // 3. Fetch Messages
    const messagesSnapshot = await getDocs(collection(db, 'messages'));
    let loadedMessages: Message[] = [];
    messagesSnapshot.forEach(docSnap => {
      loadedMessages.push(docSnap.data() as Message);
    });

    // If Firestore is empty, seed it initially
    if (loadedUsers.length === 0) {
      console.log('[Firebase] Empty database detected. Seeding initial data to Firestore...');
      for (const u of SEED_ACCOUNTS) {
        await saveFirestoreUser(u);
      }
      for (const p of INITIAL_POSTS) {
        await saveFirestorePost(p);
      }
      for (const m of INITIAL_MESSAGES) {
        await saveFirestoreMessage(m);
      }
      loadedUsers = [...SEED_ACCOUNTS];
      loadedPosts = [...INITIAL_POSTS];
      loadedMessages = [...INITIAL_MESSAGES];
    } else {
      // Sort posts newest first
      loadedPosts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      // Sort messages oldest first
      loadedMessages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }

    console.log(`[Firebase] Successfully loaded from Firestore: ${loadedUsers.length} users, ${loadedPosts.length} posts, ${loadedMessages.length} messages.`);
    return { users: loadedUsers, posts: loadedPosts, messages: loadedMessages };
  } catch (err) {
    console.error('[Firebase] Error loading data from Firestore:', err);
    return {
      users: [...SEED_ACCOUNTS],
      posts: [...INITIAL_POSTS],
      messages: [...INITIAL_MESSAGES],
    };
  }
}

export async function saveFirestoreUser(user: StoredUser): Promise<void> {
  if (!db || !user || !user.id) return;
  try {
    await setDoc(doc(db, 'users', String(user.id)), user, { merge: true });
  } catch (err) {
    console.error(`[Firebase] Error saving user ${user.id}:`, err);
  }
}

export async function saveFirestorePost(post: Post): Promise<void> {
  if (!db || !post || !post.id) return;
  try {
    await setDoc(doc(db, 'posts', String(post.id)), post, { merge: true });
  } catch (err) {
    console.error(`[Firebase] Error saving post ${post.id}:`, err);
  }
}

export async function saveFirestoreMessage(message: Message): Promise<void> {
  if (!db || !message || !message.id) return;
  try {
    await setDoc(doc(db, 'messages', String(message.id)), message, { merge: true });
  } catch (err) {
    console.error(`[Firebase] Error saving message ${message.id}:`, err);
  }
}
