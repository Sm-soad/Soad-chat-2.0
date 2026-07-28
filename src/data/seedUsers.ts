import { User, Post, Message } from '../types';

export interface SeedAccount extends User {
  password: string;
}

export const SEED_ACCOUNTS: SeedAccount[] = [
  {
    id: '1001',
    idNumber: 1001,
    username: 'sm_soad_official',
    name: 'SM SOAD OFFICIAL',
    password: 'soad1001',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300',
    bio: '👑 Official Account of SM SOAD | Creator & Admin 🌟',
    isOnline: true,
    isVerified: true,
    postsCount: 1,
    followersCount: 14000, // 14k Followers
    followingCount: 120,
  }
];

export const INITIAL_POSTS: Post[] = [
  {
    id: 'post-1',
    userId: '1001',
    username: 'sm_soad_official',
    userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300',
    imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&q=80&w=1000',
    caption: 'Welcome to the official SOAD Chat platform! 🚀 Register your personal account to share photos, comment, like, and chat in real-time.',
    filter: 'Clarendon',
    likes: ['1001'],
    comments: [
      {
        id: 'c-1',
        postId: 'post-1',
        userId: '1001',
        username: 'sm_soad_official',
        userAvatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300',
        text: 'Official SOAD Chat feed is now live for all registered members! ✨',
        createdAt: new Date().toISOString()
      }
    ],
    createdAt: new Date().toISOString(),
    location: 'SOAD Official HQ'
  }
];

export const INITIAL_MESSAGES: Message[] = [];
