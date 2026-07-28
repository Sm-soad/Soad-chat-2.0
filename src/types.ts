export interface User {
  id: string; // e.g. "1001"
  idNumber: number; // e.g. 1001
  username: string;
  name: string;
  avatar: string;
  bio: string;
  isOnline: boolean;
  lastSeen?: string;
  isVerified?: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
}

export interface Reaction {
  emoji: string;
  userId: string;
}

export interface Message {
  id: string;
  senderId: string;
  receiverId: string;
  text: string;
  imageUrl?: string;
  videoUrl?: string;
  audioUrl?: string; // voice message duration or URL
  createdAt: string; // ISO string or timestamp
  reactions?: Reaction[];
  replyToId?: string;
  status: 'sent' | 'delivered' | 'read';
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  username: string;
  userAvatar: string;
  text: string;
  createdAt: string;
}

export interface Post {
  id: string;
  userId: string;
  username: string;
  userAvatar: string;
  imageUrl: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video';
  caption: string;
  filter?: string;
  likes: string[]; // array of userIds
  comments: Comment[];
  createdAt: string;
  location?: string;
}

export interface ChatThread {
  otherUser: User;
  lastMessage?: Message;
  unreadCount: number;
}

export interface WsMessagePayload {
  type: 'auth' | 'chat_message' | 'typing' | 'reaction' | 'post_created' | 'like_post' | 'comment_post' | 'status_change';
  senderId?: string;
  receiverId?: string;
  data?: any;
}
