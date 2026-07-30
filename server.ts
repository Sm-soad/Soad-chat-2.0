import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { SEED_ACCOUNTS, INITIAL_POSTS, INITIAL_MESSAGES } from './src/data/seedUsers.js';
import { User, Post, Message, Comment, Reaction } from './src/types.js';
import {
  loadFirestoreData,
  saveFirestoreUser,
  saveFirestorePost,
  saveFirestoreMessage,
  StoredUser
} from './src/lib/firebaseStore.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '15mb' }));

// Memory Data Store (backed by Firestore)
let users: StoredUser[] = [...SEED_ACCOUNTS];
let posts: Post[] = [...INITIAL_POSTS];
let messages: Message[] = [...INITIAL_MESSAGES];

const DB_FILE = path.join(process.cwd(), 'db.json');

async function loadData() {
  // First load local db.json if available
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const data = JSON.parse(raw);
      if (Array.isArray(data.users) && data.users.length > 0) users = data.users;
      if (Array.isArray(data.posts) && data.posts.length > 0) posts = data.posts;
      if (Array.isArray(data.messages) && data.messages.length > 0) messages = data.messages;
    }
  } catch (err) {
    console.error('[Database] Error reading local db.json:', err);
  }

  // Next sync with Firebase Firestore (permanent cloud database) by merging
  try {
    const fsData = await loadFirestoreData();
    if (fsData) {
      // Merge users
      const userMap = new Map<string, StoredUser>();
      users.forEach(u => userMap.set(u.id, u));
      (fsData.users || []).forEach(u => userMap.set(u.id, u));
      users = Array.from(userMap.values());

      // Merge posts
      const postMap = new Map<string, Post>();
      posts.forEach(p => postMap.set(p.id, p));
      (fsData.posts || []).forEach(p => postMap.set(p.id, p));
      posts = Array.from(postMap.values());
      posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      // Merge messages
      const msgMap = new Map<string, Message>();
      messages.forEach(m => msgMap.set(m.id, m));
      (fsData.messages || []).forEach(m => msgMap.set(m.id, m));
      messages = Array.from(msgMap.values());
      messages.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

      // Persist all merged posts to Firestore as backup
      posts.forEach(p => saveFirestorePost(p));
      users.forEach(u => saveFirestoreUser(u));
    }
  } catch (err) {
    console.error('[Database] Firestore load failed, falling back to cached/seed data:', err);
  }

  saveData();
}

function saveData() {
  try {
    const data = { users, posts, messages };
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Database] Error writing db.json:', err);
  }
}

// Map of userId -> Set of connected WebSockets
const userSockets = new Map<string, Set<WebSocket>>();

// Utility to broadcast to specific user
function sendToUser(userId: string, payload: any) {
  const sockets = userSockets.get(userId);
  if (sockets) {
    const dataStr = JSON.stringify(payload);
    sockets.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(dataStr);
      }
    });
  }
}

// Utility to broadcast to all connected users
function broadcastAll(payload: any) {
  const dataStr = JSON.stringify(payload);
  userSockets.forEach(sockets => {
    sockets.forEach(ws => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(dataStr);
      }
    });
  });
}

// REST Endpoints
app.get('/api/health', (_req, res) => {
  res.json({ status: 'active', timestamp: new Date().toISOString() });
});

app.post('/api/auth/login', (req, res) => {
  const { idOrUsername, password } = req.body;
  if (!idOrUsername || !password) {
    return res.status(400).json({ error: 'User ID / Username and Password are required.' });
  }

  const user = users.find(
    u =>
      (u.id === String(idOrUsername).trim() ||
        u.idNumber === Number(idOrUsername) ||
        u.username.toLowerCase() === String(idOrUsername).trim().toLowerCase()) &&
      u.password === password
  );

  if (!user) {
    return res.status(401).json({ error: 'Invalid User ID number, username, or password.' });
  }

  const { password: _, ...userWithoutPass } = user;
  res.json({ user: userWithoutPass });
});

app.post('/api/auth/register', (req, res) => {
  const { username, name, password, avatar, bio } = req.body;
  if (!username || !password || !name) {
    return res.status(400).json({ error: 'Username, Name, and Password are required.' });
  }

  const existing = users.find(u => u.username.toLowerCase() === username.toLowerCase());
  if (existing) {
    return res.status(400).json({ error: 'Username is already taken.' });
  }

  const maxIdNum = users.reduce((max, u) => Math.max(max, u.idNumber || 1000), 1000);
  const nextIdNum = maxIdNum + 1;
  const newUserId = String(nextIdNum);

  const newUser: User & { password?: string } = {
    id: newUserId,
    idNumber: nextIdNum,
    username: username.toLowerCase().replace(/\s+/g, '_'),
    name,
    password,
    avatar: avatar || `https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=300`,
    bio: bio || '✨ New member on TalkVerse!',
    isOnline: true,
    isVerified: false,
    postsCount: 0,
    followersCount: 0,
    followingCount: 0,
  };

  users.push(newUser);
  saveData();
  saveFirestoreUser(newUser);

  const { password: _, ...userWithoutPass } = newUser;
  broadcastAll({ type: 'user_registered', user: userWithoutPass });

  res.status(201).json({ user: userWithoutPass });
});

app.get('/api/users', (req, res) => {
  const safeUsers = users.map(({ password, ...u }) => u);
  res.json(safeUsers);
});

app.get('/api/users/:id', (req, res) => {
  const user = users.find(u => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const { password, ...safeUser } = user;
  res.json(safeUser);
});

app.put('/api/users/:id', (req, res) => {
  const { id } = req.params;
  const user = users.find(u => u.id === id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const { name, bio, avatar } = req.body;
  if (name !== undefined) user.name = name;
  if (bio !== undefined) user.bio = bio;
  if (avatar !== undefined) user.avatar = avatar;

  saveData();
  saveFirestoreUser(user);

  const { password, ...safeUser } = user;
  broadcastAll({ type: 'user_updated', user: safeUser });
  res.json(safeUser);
});

app.get('/api/posts', (req, res) => {
  res.json(posts);
});

app.post('/api/posts', (req, res) => {
  const { userId, imageUrl, videoUrl, mediaType, caption, filter, location } = req.body;
  const author = users.find(u => u.id === userId);
  if (!author) return res.status(400).json({ error: 'User not found' });
  if (!imageUrl && !videoUrl) return res.status(400).json({ error: 'Image or Video is required' });

  const newPost: Post = {
    id: `post-${Date.now()}`,
    userId: author.id,
    username: author.username,
    userAvatar: author.avatar,
    imageUrl: imageUrl || '',
    videoUrl: videoUrl || '',
    mediaType: mediaType || (videoUrl ? 'video' : 'image'),
    caption: caption || '',
    filter: filter || 'Normal',
    likes: [],
    comments: [],
    createdAt: new Date().toISOString(),
    location: location || '',
  };

  author.postsCount = (author.postsCount || 0) + 1;
  posts.unshift(newPost);
  saveData();
  saveFirestorePost(newPost);
  saveFirestoreUser(author);

  broadcastAll({ type: 'post_created', post: newPost });
  res.status(201).json(newPost);
});

app.post('/api/posts/:id/like', (req, res) => {
  const { id } = req.params;
  const { userId } = req.body;
  const post = posts.find(p => p.id === id);
  if (!post) return res.status(404).json({ error: 'Post not found' });

  const likedIndex = post.likes.indexOf(userId);
  if (likedIndex > -1) {
    post.likes.splice(likedIndex, 1);
  } else {
    post.likes.push(userId);
  }

  saveData();
  saveFirestorePost(post);
  broadcastAll({ type: 'post_updated', post });
  res.json(post);
});

app.post('/api/posts/:id/comment', (req, res) => {
  const { id } = req.params;
  const { userId, text } = req.body;
  const post = posts.find(p => p.id === id);
  const author = users.find(u => u.id === userId);

  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (!author) return res.status(400).json({ error: 'User not found' });
  if (!text || !text.trim()) return res.status(400).json({ error: 'Comment text required' });

  const newComment: Comment = {
    id: `c-${Date.now()}`,
    postId: id,
    userId: author.id,
    username: author.username,
    userAvatar: author.avatar,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };

  post.comments.push(newComment);
  saveData();
  saveFirestorePost(post);

  broadcastAll({ type: 'post_updated', post });
  res.status(201).json(newComment);
});

app.get('/api/messages', (req, res) => {
  const { currentUserId, targetUserId } = req.query;
  if (!currentUserId || !targetUserId) {
    return res.status(400).json({ error: 'currentUserId and targetUserId required' });
  }

  const threadMessages = messages.filter(
    m =>
      (m.senderId === currentUserId && m.receiverId === targetUserId) ||
      (m.senderId === targetUserId && m.receiverId === currentUserId)
  );

  let updatedRead = false;
  // Mark messages as read for current user
  threadMessages.forEach(m => {
    if (m.receiverId === currentUserId && m.status !== 'read') {
      m.status = 'read';
      updatedRead = true;
      saveFirestoreMessage(m);
    }
  });

  if (updatedRead) {
    saveData();
  }

  res.json(threadMessages);
});

app.post('/api/messages', (req, res) => {
  const { senderId, receiverId, text, imageUrl, videoUrl, audioUrl, replyToId } = req.body;
  if (!senderId || !receiverId) {
    return res.status(400).json({ error: 'senderId and receiverId are required' });
  }

  const newMsg: Message = {
    id: `msg-${Date.now()}`,
    senderId,
    receiverId,
    text: text || '',
    imageUrl,
    videoUrl,
    audioUrl,
    createdAt: new Date().toISOString(),
    replyToId,
    status: 'sent',
    reactions: [],
  };

  messages.push(newMsg);

  // Send real-time WS message to receiver and sender instantly!
  sendToUser(receiverId, { type: 'chat_message', message: newMsg });
  sendToUser(senderId, { type: 'chat_message', message: newMsg });

  res.status(201).json(newMsg);

  // Background persistence
  saveData();
  saveFirestoreMessage(newMsg).catch(err => console.error('Firestore save error:', err));
});

app.get('/api/threads/:userId', (req, res) => {
  const { userId } = req.params;
  const userMap = new Map<string, { lastMessage?: Message; unreadCount: number }>();

  // Filter messages involving userId
  const myMessages = messages.filter(m => m.senderId === userId || m.receiverId === userId);

  myMessages.forEach(m => {
    const otherId = m.senderId === userId ? m.receiverId : m.senderId;
    if (!userMap.has(otherId)) {
      userMap.set(otherId, { unreadCount: 0 });
    }
    const entry = userMap.get(otherId)!;
    if (!entry.lastMessage || new Date(m.createdAt) > new Date(entry.lastMessage.createdAt)) {
      entry.lastMessage = m;
    }
    if (m.receiverId === userId && m.status !== 'read') {
      entry.unreadCount += 1;
    }
  });

  const threads = Array.from(userMap.entries()).map(([otherId, data]) => {
    const otherUser = users.find(u => u.id === otherId);
    if (!otherUser) return null;
    const { password, ...safeOther } = otherUser;
    return {
      otherUser: safeOther,
      lastMessage: data.lastMessage,
      unreadCount: data.unreadCount,
    };
  }).filter(Boolean);

  res.json(threads);
});

// Create HTTP server
const server = createServer(app);

// WebSocket Server attached to HTTP server
const wss = new WebSocketServer({ server });

wss.on('connection', (ws) => {
  let authenticatedUserId: string | null = null;

  ws.on('message', (messageStr) => {
    try {
      const data = JSON.parse(messageStr.toString());

      if (data.type === 'auth') {
        authenticatedUserId = data.userId;
        if (authenticatedUserId) {
          if (!userSockets.has(authenticatedUserId)) {
            userSockets.set(authenticatedUserId, new Set());
          }
          userSockets.get(authenticatedUserId)!.add(ws);

          // Update user status
          const user = users.find(u => u.id === authenticatedUserId);
          if (user) {
            user.isOnline = true;
            broadcastAll({ type: 'status_change', userId: authenticatedUserId, isOnline: true });
          }
        }
      } else if (data.type === 'chat_message') {
        const { senderId, receiverId, text, imageUrl, audioUrl, replyToId } = data.data;
        if (senderId && receiverId) {
          const newMsg: Message = {
            id: `msg-${Date.now()}`,
            senderId,
            receiverId,
            text: text || '',
            imageUrl,
            audioUrl,
            replyToId,
            createdAt: new Date().toISOString(),
            status: 'sent',
            reactions: [],
          };
          messages.push(newMsg);

          // Send real-time WS message to receiver and sender instantly!
          sendToUser(receiverId, { type: 'chat_message', message: newMsg });
          sendToUser(senderId, { type: 'chat_message', message: newMsg });

          // Async background persistence
          saveData();
          saveFirestoreMessage(newMsg).catch(err => console.error('Firestore WS save error:', err));
        }
      } else if (data.type === 'typing') {
        const { senderId, receiverId, isTyping } = data;
        sendToUser(receiverId, { type: 'typing', senderId, receiverId, isTyping });
      } else if (data.type === 'reaction') {
        const { messageId, emoji, userId } = data;
        const msg = messages.find(m => m.id === messageId);
        if (msg) {
          if (!msg.reactions) msg.reactions = [];
          const existingIdx = msg.reactions.findIndex(r => r.userId === userId);
          if (existingIdx > -1) {
            if (msg.reactions[existingIdx].emoji === emoji) {
              msg.reactions.splice(existingIdx, 1);
            } else {
              msg.reactions[existingIdx].emoji = emoji;
            }
          } else {
            msg.reactions.push({ emoji, userId });
          }

          saveData();
          saveFirestoreMessage(msg);

          sendToUser(msg.senderId, { type: 'reaction', message: msg });
          sendToUser(msg.receiverId, { type: 'reaction', message: msg });
        }
      }
    } catch (err) {
      console.error('WS Error:', err);
    }
  });

  ws.on('close', () => {
    if (authenticatedUserId && userSockets.has(authenticatedUserId)) {
      const set = userSockets.get(authenticatedUserId)!;
      set.delete(ws);
      if (set.size === 0) {
        userSockets.delete(authenticatedUserId);
        const user = users.find(u => u.id === authenticatedUserId);
        if (user) {
          user.isOnline = false;
          user.lastSeen = 'Just now';
          broadcastAll({ type: 'status_change', userId: authenticatedUserId, isOnline: false });
        }
      }
    }
  });
});

async function start() {
  // Load data from Firebase Firestore before accepting requests
  await loadData();

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  if (process.env.VERCEL) {
    // On Vercel serverless, preload data asynchronously
    loadData().catch(console.error);
  } else {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`TalkVerse Server running on http://0.0.0.0:${PORT}`);
    });
  }
}

start();

export default app;
