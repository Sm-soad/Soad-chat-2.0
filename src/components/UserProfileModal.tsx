import React, { useEffect, useState } from 'react';
import { User, Post } from '../types';
import { fetchUserById, fetchPosts } from '../services/api';
import { X, MessageCircle, BadgeCheck, Grid, ShieldCheck, UserPlus, Heart, MessageSquare } from 'lucide-react';

interface UserProfileModalProps {
  userId: string;
  currentUser: User | null;
  onClose: () => void;
  onStartDirectChat: (targetUser: User) => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  userId,
  currentUser,
  onClose,
  onStartDirectChat,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [userPosts, setUserPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadProfile() {
      setLoading(true);
      try {
        const u = await fetchUserById(userId);
        setUser(u);
        const allPosts = await fetchPosts();
        setUserPosts(allPosts.filter(p => p.userId === userId));
      } catch (err) {
        console.error('Error loading profile:', err);
      } finally {
        setLoading(false);
      }
    }
    loadProfile();
  }, [userId]);

  if (loading || !user) {
    return (
      <div id="profile-modal-loading-overlay" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
        <div className="p-8 bg-zinc-900 rounded-2xl border border-zinc-800 text-zinc-300 text-sm">
          Loading profile...
        </div>
      </div>
    );
  }

  const isSelf = currentUser?.id === user.id;

  return (
    <div id="profile-modal-overlay" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div id="profile-modal-container" className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100 my-8">
        {/* Banner */}
        <div className="relative h-32 bg-gradient-to-r from-pink-900/40 via-purple-900/40 to-indigo-900/40 p-4">
          <button
            id="btn-close-profile"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-zinc-900/80 hover:bg-zinc-800 text-zinc-300 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Profile Info Header */}
        <div className="px-6 pb-6 relative -mt-12">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="relative">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-24 h-24 rounded-full object-cover ring-4 ring-zinc-900 bg-zinc-800"
                />
                {user.isOnline && (
                  <span className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 border-2 border-zinc-900 rounded-full" />
                )}
              </div>
              <div className="mb-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xl font-bold text-white">{user.name}</h3>
                  {user.isVerified && <BadgeCheck className="w-5 h-5 text-sky-400 shrink-0" />}
                  <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-pink-400 font-mono font-semibold border border-zinc-700">
                    ID #{user.idNumber}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 font-medium">@{user.username}</p>
              </div>
            </div>

            {/* Action Buttons */}
            {!isSelf && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  id="btn-profile-direct-dm"
                  onClick={() => {
                    onClose();
                    onStartDirectChat(user);
                  }}
                  className="flex-1 sm:flex-none px-5 py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-semibold rounded-xl shadow transition-all flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Send Direct Message</span>
                </button>
              </div>
            )}
          </div>

          {/* Bio */}
          <div className="mt-4 text-xs text-zinc-300 leading-relaxed bg-zinc-950/40 p-3 rounded-xl border border-zinc-800">
            {user.bio || 'No bio provided yet.'}
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-3 my-5 py-3 px-4 bg-zinc-950/80 rounded-xl border border-zinc-800/80 text-center">
            <div>
              <div className="text-base font-bold text-white">{userPosts.length}</div>
              <div className="text-[11px] text-zinc-400 font-medium">Photos</div>
            </div>
            <div>
              <div className="text-base font-bold text-white">{user.followersCount}</div>
              <div className="text-[11px] text-zinc-400 font-medium">Followers</div>
            </div>
            <div>
              <div className="text-base font-bold text-white">{user.followingCount}</div>
              <div className="text-[11px] text-zinc-400 font-medium">Following</div>
            </div>
          </div>

          {/* User's Photos Grid */}
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300 mb-3 border-b border-zinc-800 pb-2">
              <Grid className="w-4 h-4 text-pink-400" />
              <span>Public Photos ({userPosts.length})</span>
            </div>

            {userPosts.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                No public photos shared by this user yet.
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 max-h-80 overflow-y-auto pr-1">
                {userPosts.map((post) => (
                  <div key={post.id} className="relative aspect-square rounded-xl overflow-hidden bg-zinc-950 group">
                    <img src={post.imageUrl} alt={post.caption} className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300" />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3 text-white text-xs font-semibold">
                      <span className="flex items-center gap-1">
                        <Heart className="w-4 h-4 fill-white" />
                        {post.likes.length}
                      </span>
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-4 h-4 fill-white" />
                        {post.comments.length}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
