import React, { useEffect, useState } from 'react';
import { User, Post, ChatThread, Message } from './types';
import { fetchUsers, fetchPosts, fetchThreads, wsManager } from './services/api';
import { SEED_ACCOUNTS } from './data/seedUsers';
import { Navbar } from './components/Navbar';
import { DirectMessages } from './components/DirectMessages';
import { PhotoFeed } from './components/PhotoFeed';
import { LoginModal } from './components/LoginModal';
import { CreatePostModal } from './components/CreatePostModal';
import { UserProfileModal } from './components/UserProfileModal';
import { EditProfileModal } from './components/EditProfileModal';
import { MessageCircle, Sparkles, Plus, Grid, Heart, ShieldCheck, BadgeCheck, Settings, Camera, X, Bell } from 'lucide-react';

export default function App() {
  // Splash Screen loading state
  const [isInitialSplash, setIsInitialSplash] = useState<boolean>(true);

  // Default currentUser to null so new visitors land directly on the Login & Registration page!
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<'feed' | 'messages' | 'explore' | 'profile'>('feed');
  
  const [users, setUsers] = useState<User[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  
  // DM active chat target user
  const [activeChatTargetUser, setActiveChatTargetUser] = useState<User | null>(null);

  // Realtime Toast Notification
  const [toastNotification, setToastNotification] = useState<{
    id: string;
    title: string;
    message: string;
    senderUser?: User;
  } | null>(null);

  // Modals state
  const [showLoginModal, setShowLoginModal] = useState<boolean>(false);
  const [showCreatePostModal, setShowCreatePostModal] = useState<boolean>(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState<boolean>(false);
  const [viewingProfileUserId, setViewingProfileUserId] = useState<string | null>(null);

  // Initial splash timer
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialSplash(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  // Initial Data Fetch
  useEffect(() => {
    async function initData() {
      try {
        const uList = await fetchUsers();
        setUsers(uList);
        const pList = await fetchPosts();
        const uniquePosts = pList.filter((p, index, self) => index === self.findIndex((t) => t.id === p.id));
        setPosts(uniquePosts);

        if (currentUser) {
          const tList = await fetchThreads(currentUser.id);
          setThreads(tList);
        }
      } catch (err) {
        console.error('Error fetching initial app data:', err);
      }
    }
    initData();
  }, [currentUser]);

  // Connect WebSocket when currentUser is set
  useEffect(() => {
    if (currentUser) {
      wsManager.connect(currentUser.id);

      const unsubChatMessage = wsManager.on('chat_message', (payload) => {
        const msg: Message = payload.message;
        
        // Show in-app notification if message is from another user
        if (msg.senderId !== currentUser.id) {
          fetchUsers().then((uList) => {
            const sender = uList.find((u) => u.id === msg.senderId);
            if (sender) {
              setToastNotification({
                id: `toast-${Date.now()}`,
                title: `New Message from ${sender.name}`,
                message: msg.text || (msg.videoUrl ? '🎥 Sent a video' : '📷 Sent a photo'),
                senderUser: sender,
              });

              // Request Chrome push notification if supported & granted
              if ('Notification' in window && Notification.permission === 'granted') {
                new Notification(`TalkVerse: @${sender.username}`, {
                  body: msg.text || 'Sent media',
                  icon: sender.avatar,
                });
              }
            }
          });

          // Refresh threads list
          fetchThreads(currentUser.id).then(setThreads).catch(console.error);
        }
      });

      const unsubPostCreated = wsManager.on('post_created', (payload) => {
        setPosts((prev) => {
          if (prev.some((p) => p.id === payload.post.id)) return prev;
          return [payload.post, ...prev];
        });
      });

      const unsubPostUpdated = wsManager.on('post_updated', (payload) => {
        setPosts((prev) => prev.map((p) => (p.id === payload.post.id ? payload.post : p)));
      });

      const unsubStatusChange = wsManager.on('status_change', (payload) => {
        setUsers((prev) =>
          prev.map((u) => (u.id === payload.userId ? { ...u, isOnline: payload.isOnline } : u))
        );
      });

      // Request Chrome browser Notification permission on login
      if ('Notification' in window && Notification.permission === 'default') {
        Notification.requestPermission();
      }

      return () => {
        unsubChatMessage();
        unsubPostCreated();
        unsubPostUpdated();
        unsubStatusChange();
      };
    }
  }, [currentUser]);

  // Auto-dismiss toast
  useEffect(() => {
    if (toastNotification) {
      const timer = setTimeout(() => {
        setToastNotification(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toastNotification]);

  // Handle switching active chat target user and tab
  const handleStartDirectChat = (targetUser: User) => {
    setActiveChatTargetUser(targetUser);
    setActiveTab('messages');
  };

  const totalUnreadCount = threads.reduce((sum, t) => sum + t.unreadCount, 0);

  // Show initial splash screen on first visit with TalkVerse logo and "Loading..."
  if (isInitialSplash) {
    return (
      <div id="app-splash-screen" className="min-h-screen w-full bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6 relative overflow-hidden">
        {/* Ambient Glowing Background */}
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="absolute bottom-1/4 right-1/3 w-80 h-80 bg-pink-600/15 rounded-full blur-3xl pointer-events-none" />

        <div className="z-10 flex flex-col items-center text-center space-y-6 max-w-sm">
          {/* Logo Emblem */}
          <div className="relative group">
            <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-3xl blur-md opacity-80 animate-pulse" />
            <div className="relative w-24 h-24 rounded-3xl bg-zinc-950 border border-white/20 p-1.5 flex items-center justify-center shadow-2xl">
              <div className="w-full h-full bg-gradient-to-tr from-indigo-600 via-purple-600 to-pink-500 rounded-2xl flex items-center justify-center text-white font-black text-4xl shadow-inner">
                T
              </div>
            </div>
          </div>

          {/* Social App Name */}
          <div className="space-y-1.5">
            <h1 className="text-4xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400 bg-clip-text text-transparent drop-shadow-lg">
              TalkVerse
            </h1>
            <p className="text-xs font-semibold uppercase tracking-widest text-zinc-400">
              Official Social Platform
            </p>
          </div>

          {/* Down Loading Indicator */}
          <div className="w-full space-y-2.5 pt-4">
            <div className="flex items-center justify-center gap-2 text-xs font-bold text-pink-400">
              <Sparkles className="w-4 h-4 animate-spin text-indigo-400" />
              <span className="tracking-wide">Loading...</span>
            </div>

            <div className="w-full bg-zinc-900 border border-zinc-800 rounded-full h-2.5 overflow-hidden shadow-inner p-0.5">
              <div className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full animate-pulse w-full" />
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="absolute bottom-8 text-[11px] text-zinc-500 font-mono tracking-wider uppercase">
          TalkVerse Platform • Live Server Ready
        </div>
      </div>
    );
  }

  // If user is not logged in, show the dedicated Login & Registration screen as 1st interface
  if (!currentUser) {
    return (
      <LoginModal
        isFullPage={true}
        onLoginSuccess={(user) => {
          setCurrentUser(user);
          setShowLoginModal(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans antialiased selection:bg-pink-500 selection:text-white relative">
      
      {/* Toast Notification Top Right */}
      {toastNotification && (
        <div className="fixed top-4 right-4 z-50 max-w-sm w-full bg-zinc-900 border border-pink-500/50 rounded-2xl p-4 shadow-2xl backdrop-blur-xl animate-slide-in flex items-start gap-3">
          {toastNotification.senderUser ? (
            <img src={toastNotification.senderUser.avatar} alt="Sender" className="w-10 h-10 rounded-full object-cover ring-2 ring-pink-500 shrink-0" />
          ) : (
            <div className="p-2 rounded-xl bg-pink-500/20 text-pink-400 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
          )}

          <div className="flex-1 min-w-0">
            <h4 className="text-xs font-bold text-white truncate">{toastNotification.title}</h4>
            <p className="text-xs text-zinc-300 truncate mt-0.5">{toastNotification.message}</p>
            {toastNotification.senderUser && (
              <button
                onClick={() => {
                  handleStartDirectChat(toastNotification.senderUser!);
                  setToastNotification(null);
                }}
                className="mt-2 text-[10px] font-bold text-pink-400 hover:text-pink-300 flex items-center gap-1"
              >
                <MessageCircle className="w-3 h-3" />
                <span>Open Direct Chat</span>
              </button>
            )}
          </div>

          <button onClick={() => setToastNotification(null)} className="p-1 text-zinc-400 hover:text-white rounded-lg">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation */}
      <Navbar
        currentUser={currentUser}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        unreadCount={totalUnreadCount}
        onOpenCreatePost={() => setShowCreatePostModal(true)}
        onOpenLogin={() => setShowLoginModal(true)}
        onLogout={() => {
          setCurrentUser(null);
          wsManager.disconnect();
          setShowLoginModal(true);
        }}
        isDarkMode={true}
        onToggleTheme={() => {}}
      />

      {/* Main Content Area */}
      <main className="md:ml-64 pb-20 md:pb-8 pt-4 px-3 sm:px-6 transition-all">
        
        {/* Top Header Bar for Mobile/Tablet */}
        <div id="top-mobile-header" className="md:hidden flex items-center justify-between mb-4 pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white font-black text-lg shadow-md shadow-purple-500/20">
              T
            </div>
            <span className="font-black text-lg bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400 bg-clip-text text-transparent">TalkVerse</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowLoginModal(true)}
              className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs"
            >
              <img src={currentUser.avatar} alt="Me" className="w-5 h-5 rounded-full object-cover" />
              <span className="font-mono text-pink-400">#{currentUser.idNumber}</span>
            </button>
          </div>
        </div>

        {/* TAB 1: PUBLIC PHOTO & VIDEO FEED */}
        {activeTab === 'feed' && (
          <PhotoFeed
            currentUser={currentUser}
            posts={posts}
            users={users}
            onStartDirectChat={handleStartDirectChat}
            onOpenProfile={(id) => setViewingProfileUserId(id)}
            onPostUpdated={(updatedPost) => {
              setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
            }}
          />
        )}

        {/* TAB 2: INSTAGRAM DIRECT MESSAGING (IG DM) */}
        {activeTab === 'messages' && (
          <DirectMessages
            currentUser={currentUser}
            activeChatTargetUser={activeChatTargetUser}
            onSelectUser={(u) => setActiveChatTargetUser(u)}
            onOpenProfile={(id) => setViewingProfileUserId(id)}
          />
        )}

        {/* TAB 3: EXPLORE / PUBLIC PHOTO & VIDEO GALLERY */}
        {activeTab === 'explore' && (
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div>
                <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                  <Grid className="w-6 h-6 text-pink-400" />
                  <span>Public Media Explore Grid</span>
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Browse all uploaded photos and videos from registered users
                </p>
              </div>
              <button
                onClick={() => setShowCreatePostModal(true)}
                className="px-4 py-2 bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-semibold rounded-xl shadow flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Upload Media</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {posts.map((post) => {
                const author = users.find((u) => u.id === post.userId);
                return (
                  <div
                    key={post.id}
                    className="relative aspect-square rounded-2xl overflow-hidden bg-zinc-900 border border-zinc-800 group cursor-pointer"
                    onClick={() => setViewingProfileUserId(post.userId)}
                  >
                    {post.videoUrl ? (
                      <video src={post.videoUrl} className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={post.imageUrl}
                        alt={post.caption}
                        className="w-full h-full object-cover group-hover:scale-110 transition-all duration-300"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-all p-3 flex flex-col justify-end text-white text-xs">
                      <div className="flex items-center gap-2 mb-1">
                        <img src={post.userAvatar} alt={post.username} className="w-6 h-6 rounded-full object-cover" />
                        <span className="font-bold truncate">@{post.username}</span>
                      </div>
                      <p className="line-clamp-2 text-[11px] text-zinc-300 mb-2">{post.caption}</p>
                      {author && currentUser?.id !== author.id && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleStartDirectChat(author);
                          }}
                          className="w-full py-1.5 bg-pink-600 hover:bg-pink-500 text-white font-semibold text-[10px] rounded-lg shadow flex items-center justify-center gap-1"
                        >
                          <MessageCircle className="w-3 h-3" />
                          <span>Direct Message</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: CURRENT USER PROFILE */}
        {activeTab === 'profile' && currentUser && (
          <div className="max-w-2xl mx-auto bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-6 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center gap-4">
                <div className="relative">
                  <img src={currentUser.avatar} alt={currentUser.name} className="w-20 h-20 rounded-full object-cover ring-4 ring-pink-500/30" />
                  <button
                    onClick={() => setShowEditProfileModal(true)}
                    className="absolute bottom-0 right-0 p-1.5 bg-pink-600 hover:bg-pink-500 text-white rounded-full shadow"
                    title="Edit Profile Picture"
                  >
                    <Camera className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-bold text-white">{currentUser.name}</h3>
                    {currentUser.isVerified && <BadgeCheck className="w-5 h-5 text-sky-400 shrink-0" />}
                    <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-pink-400 font-mono font-semibold">
                      User ID #{currentUser.idNumber}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-400">@{currentUser.username}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowEditProfileModal(true)}
                  className="px-3.5 py-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-semibold rounded-xl shadow flex items-center gap-1.5"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Edit Profile</span>
                </button>
                <button
                  onClick={() => setShowLoginModal(true)}
                  className="px-3 py-2 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold rounded-xl text-zinc-200"
                >
                  Switch
                </button>
              </div>
            </div>

            <div className="p-4 bg-zinc-950/60 rounded-xl border border-zinc-800/80 text-xs text-zinc-300">
              <span className="font-semibold text-white block mb-1">Bio:</span>
              {currentUser.bio || 'No bio written yet.'}
            </div>

            <div className="grid grid-cols-3 gap-3 py-3 px-4 bg-zinc-950/80 rounded-xl text-center">
              <div>
                <div className="text-lg font-bold text-white">{posts.filter((p) => p.userId === currentUser.id).length}</div>
                <div className="text-[11px] text-zinc-400">Posts Shared</div>
              </div>
              <div>
                <div className="text-lg font-bold text-white">{currentUser.followersCount}</div>
                <div className="text-[11px] text-zinc-400">Followers</div>
              </div>
              <div>
                <div className="text-lg font-bold text-white">{currentUser.followingCount}</div>
                <div className="text-[11px] text-zinc-400">Following</div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* MODALS */}
      {showLoginModal && (
        <LoginModal
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            setShowLoginModal(false);
          }}
          onClose={() => setShowLoginModal(false)}
        />
      )}

      {showCreatePostModal && currentUser && (
        <CreatePostModal
          currentUser={currentUser}
          onClose={() => setShowCreatePostModal(false)}
          onPostCreated={(newPost) => setPosts((prev) => {
            if (prev.some((p) => p.id === newPost.id)) return prev;
            return [newPost, ...prev];
          })}
        />
      )}

      {showEditProfileModal && currentUser && (
        <EditProfileModal
          currentUser={currentUser}
          onClose={() => setShowEditProfileModal(false)}
          onProfileUpdated={(updatedUser) => {
            setCurrentUser(updatedUser);
            setUsers((prev) => prev.map((u) => (u.id === updatedUser.id ? updatedUser : u)));
          }}
        />
      )}

      {viewingProfileUserId && (
        <UserProfileModal
          userId={viewingProfileUserId}
          currentUser={currentUser}
          onClose={() => setViewingProfileUserId(null)}
          onStartDirectChat={handleStartDirectChat}
        />
      )}
    </div>
  );
}
