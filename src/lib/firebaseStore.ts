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

function cleanForFirestore(obj: any): any {
  if (obj === null || obj === undefined) {
    return null;
  }
  if (Array.isArray(obj)) {
    return obj.map(item => cleanForFirestore(item));
  }
  if (typeof obj === 'object') {
    const cleaned: any = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        cleaned[key] = cleanForFirestore(value);
      }
    }
    return cleaned;
  }
  return obj;
}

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

    // Ensure seed users exist in map, overridden by loaded users
    const userMap = new Map<string, StoredUser>();
    for (const u of SEED_ACCOUNTS) {
      userMap.set(u.id, u);
    }
    for (const u of loadedUsers) {
      userMap.set(u.id, u);
    }
    const finalUsers = Array.from(userMap.values());

    // Ensure seed posts exist in map, overridden by loaded posts
    const postMap = new Map<string, Post>();
    for (const p of INITIAL_POSTS) {
      postMap.set(p.id, p);
    }
    for (const p of loadedPosts) {
      postMap.set(p.id, p);
    }
    const finalPosts = Array.from(postMap.values());

    // Ensure seed messages exist in map, overridden by loaded messages
    const messageMap = new Map<string, Message>();
    for (const m of INITIAL_MESSAGES) {
      messageMap.set(m.id, m);
    }
    for (const m of loadedMessages) {
      messageMap.set(m.id, m);
    }
    const finalMessages = Array.from(messageMap.values());

    // Sync seed defaults to Firestore if they were missing
    if (loadedUsers.length === 0) {
      for (const u of finalUsers) {
        await saveFirestoreUser(u);
      }
    }
    if (loadedPosts.length === 0) {
      for (const p of finalPosts) {
        await saveFirestorePost(p);
      }
    }
    if (loadedMessages.length === 0) {
      for (const m of finalMessages) {
        await saveFirestoreMessage(m);
      }
    }

    // Sort posts newest first
    finalPosts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    // Sort messages oldest first
    finalMessages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    console.log(`[Firebase] Successfully loaded from Firestore: ${finalUsers.length} users, ${finalPosts.length} posts, ${finalMessages.length} messages.`);
    return { users: finalUsers, posts: finalPosts, messages: finalMessages };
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
    const cleaned = cleanForFirestore(user);
    await setDoc(doc(db, 'users', String(user.id)), cleaned, { merge: true });
  } catch (err) {
    console.error(`[Firebase] Error saving user ${user.id}:`, err);
  }
}

export async function saveFirestorePost(post: Post): Promise<void> {
  if (!db || !post || !post.id) return;
  try {
    const cleaned = cleanForFirestore(post);
    await setDoc(doc(db, 'posts', String(post.id)), cleaned, { merge: true });
  } catch (err) {
    console.error(`[Firebase] Error saving post ${post.id}:`, err);
  }
}

export async function saveFirestoreMessage(message: Message): Promise<void> {
  if (!db || !message || !message.id) return;
  try {
    const cleaned = cleanForFirestore(message);
    await setDoc(doc(db, 'messages', String(message.id)), cleaned, { merge: true });
  } catch (err) {
    console.error(`[Firebase] Error saving message ${message.id}:`, err);
  }
}
