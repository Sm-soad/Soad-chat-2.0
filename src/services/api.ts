import { User, Post, Message, ChatThread, WsMessagePayload } from '../types';

const API_BASE = '/api';

export async function loginUser(idOrUsername: string, password: string): Promise<{ user: User }> {
  const res = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idOrUsername, password }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to login');
  }
  return res.json();
}

export async function registerUser(data: {
  username: string;
  name: string;
  password: string;
  avatar?: string;
  bio?: string;
}): Promise<{ user: User }> {
  const res = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Failed to register');
  }
  return res.json();
}

export async function fetchUsers(): Promise<User[]> {
  const res = await fetch(`${API_BASE}/users`);
  if (!res.ok) throw new Error('Failed to fetch users');
  return res.json();
}

export async function fetchUserById(id: string): Promise<User> {
  const res = await fetch(`${API_BASE}/users/${id}`);
  if (!res.ok) throw new Error('Failed to fetch user');
  return res.json();
}

export async function updateUserProfile(id: string, data: { name?: string; bio?: string; avatar?: string }): Promise<User> {
  const res = await fetch(`${API_BASE}/users/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update user profile');
  return res.json();
}

export async function fetchPosts(): Promise<Post[]> {
  const res = await fetch(`${API_BASE}/posts`);
  if (!res.ok) throw new Error('Failed to fetch posts');
  return res.json();
}

export async function createPost(postData: {
  userId: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video';
  caption?: string;
  filter?: string;
  location?: string;
}): Promise<Post> {
  const res = await fetch(`${API_BASE}/posts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(postData),
  });
  if (!res.ok) throw new Error('Failed to create post');
  return res.json();
}

export async function toggleLikePost(postId: string, userId: string): Promise<Post> {
  const res = await fetch(`${API_BASE}/posts/${postId}/like`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });
  if (!res.ok) throw new Error('Failed to like post');
  return res.json();
}

export async function addCommentToPost(postId: string, userId: string, text: string) {
  const res = await fetch(`${API_BASE}/posts/${postId}/comment`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, text }),
  });
  if (!res.ok) throw new Error('Failed to comment on post');
  return res.json();
}

export async function fetchMessages(currentUserId: string, targetUserId: string): Promise<Message[]> {
  const res = await fetch(`${API_BASE}/messages?currentUserId=${currentUserId}&targetUserId=${targetUserId}`);
  if (!res.ok) throw new Error('Failed to fetch messages');
  return res.json();
}

export async function sendMessage(msgData: {
  senderId: string;
  receiverId: string;
  text?: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string;
  replyToId?: string;
}): Promise<Message> {
  const res = await fetch(`${API_BASE}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(msgData),
  });
  if (!res.ok) throw new Error('Failed to send message');
  return res.json();
}

export async function fetchThreads(userId: string): Promise<ChatThread[]> {
  const res = await fetch(`${API_BASE}/threads/${userId}`);
  if (!res.ok) throw new Error('Failed to fetch chat threads');
  return res.json();
}

// WebSocket Manager
class WebSocketManager {
  private socket: WebSocket | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();
  private currentUserId: string | null = null;

  connect(userId: string) {
    if (this.socket && this.currentUserId === userId && this.socket.readyState === WebSocket.OPEN) {
      return;
    }
    this.currentUserId = userId;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    this.socket = new WebSocket(`${protocol}//${host}`);

    this.socket.onopen = () => {
      this.send({ type: 'auth', userId });
    };

    this.socket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        const callbacks = this.listeners.get(payload.type);
        if (callbacks) {
          callbacks.forEach(cb => cb(payload));
        }
        // Also fire wildcards 'all'
        const allCallbacks = this.listeners.get('all');
        if (allCallbacks) {
          allCallbacks.forEach(cb => cb(payload));
        }
      } catch (err) {
        console.error('Error parsing WS message:', err);
      }
    };

    this.socket.onclose = () => {
      // Reconnect after delay if user is still logged in
      setTimeout(() => {
        if (this.currentUserId) {
          this.connect(this.currentUserId);
        }
      }, 3000);
    };
  }

  send(payload: WsMessagePayload | any) {
    if (this.socket && this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(payload));
    }
  }

  isConnected(): boolean {
    return !!this.socket && this.socket.readyState === WebSocket.OPEN;
  }

  on(type: string, callback: (data: any) => void) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(callback);
    return () => {
      this.listeners.get(type)?.delete(callback);
    };
  }

  disconnect() {
    this.currentUserId = null;
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}

export const wsManager = new WebSocketManager();
