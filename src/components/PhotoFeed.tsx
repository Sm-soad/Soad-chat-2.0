import React, { useState } from 'react';
import { User, Post } from '../types';
import { toggleLikePost, addCommentToPost } from '../services/api';
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  MoreHorizontal,
  Send,
  MapPin,
  Sparkles,
  MessageSquare,
  BadgeCheck,
  UserCheck
} from 'lucide-react';

interface PhotoFeedProps {
  currentUser: User | null;
  posts: Post[];
  users: User[];
  onStartDirectChat: (author: User) => void;
  onOpenProfile: (userId: string) => void;
  onPostUpdated: (post: Post) => void;
}

export const PhotoFeed: React.FC<PhotoFeedProps> = ({
  currentUser,
  posts,
  users,
  onStartDirectChat,
  onOpenProfile,
  onPostUpdated,
}) => {
  const [commentInputs, setCommentInputs] = useState<{ [postId: string]: string }>({});
  const [activeCommentsPostId, setActiveCommentsPostId] = useState<string | null>(null);

  const handleLike = async (postId: string) => {
    if (!currentUser) return;
    try {
      const updated = await toggleLikePost(postId, currentUser.id);
      onPostUpdated(updated);
    } catch (err) {
      console.error('Failed toggling like:', err);
    }
  };

  const handleCommentSubmit = async (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const text = commentInputs[postId];
    if (!text || !text.trim()) return;

    try {
      await addCommentToPost(postId, currentUser.id, text);
      setCommentInputs((prev) => ({ ...prev, [postId]: '' }));
    } catch (err) {
      console.error('Failed adding comment:', err);
    }
  };

  return (
    <div id="photo-feed-container" className="max-w-2xl mx-auto py-4 px-2 sm:px-4 space-y-6">
      {/* Top Stories Circles Bar */}
      <div id="stories-bar" className="p-4 bg-zinc-900/80 border border-zinc-800 rounded-2xl flex items-center gap-4 overflow-x-auto no-scrollbar shadow-lg">
        {users.map((u) => (
          <button
            key={u.id}
            id={`story-circle-${u.id}`}
            onClick={() => onOpenProfile(u.id)}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="p-0.5 rounded-full bg-gradient-to-tr from-amber-500 via-pink-500 to-purple-600 group-hover:scale-105 transition-all">
              <img
                src={u.avatar}
                alt={u.name}
                className="w-14 h-14 rounded-full object-cover border-2 border-zinc-900"
              />
            </div>
            <span className="text-[11px] text-zinc-300 font-medium truncate max-w-[64px] group-hover:text-pink-400">
              {u.username}
            </span>
          </button>
        ))}
      </div>

      {/* Feed Filter Header */}
      <div id="feed-header" className="flex items-center justify-between px-2">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <span>Public Photo Feed</span>
          <span className="text-xs font-normal text-zinc-400">({posts.length} photos)</span>
        </h2>
        <span className="text-xs text-pink-400 font-semibold bg-pink-500/10 px-3 py-1 rounded-full border border-pink-500/20">
          Public Gallery
        </span>
      </div>

      {/* Posts Stream */}
      <div id="posts-stream" className="space-y-6">
        {posts.map((post) => {
          const author = users.find((u) => u.id === post.userId);
          const isLiked = currentUser ? post.likes.includes(currentUser.id) : false;

          return (
            <article
              key={post.id}
              id={`post-card-${post.id}`}
              className="bg-zinc-900 border border-zinc-800/80 rounded-2xl overflow-hidden shadow-xl text-zinc-100 transition-all hover:border-zinc-700/80"
            >
              {/* Post Header */}
              <div className="p-3.5 px-4 flex items-center justify-between border-b border-zinc-800/60 bg-zinc-950/40">
                <div className="flex items-center gap-3">
                  <button onClick={() => onOpenProfile(post.userId)} className="relative group">
                    <img
                      src={post.userAvatar}
                      alt={post.username}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-pink-500/30 group-hover:ring-pink-500 transition-all"
                    />
                  </button>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onOpenProfile(post.userId)}
                        className="font-bold text-xs text-white hover:text-pink-400 transition-all"
                      >
                        {post.username}
                      </button>
                      {author?.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-sky-400" />}
                      {author && (
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-pink-400 font-mono">
                          #{author.idNumber}
                        </span>
                      )}
                    </div>
                    {post.location && (
                      <p className="text-[11px] text-zinc-400 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-pink-400" />
                        <span>{post.location}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Direct DM Button on Photo */}
                <div className="flex items-center gap-2">
                  {author && currentUser?.id !== author.id && (
                    <button
                      id={`btn-chat-post-${post.id}`}
                      onClick={() => onStartDirectChat(author)}
                      className="px-3 py-1.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-semibold rounded-xl shadow transition-all flex items-center gap-1.5"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chat</span>
                    </button>
                  )}
                  <button className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800">
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Media Display (Photo or Video) */}
              <div
                onDoubleClick={() => handleLike(post.id)}
                className="relative aspect-square sm:aspect-video w-full bg-zinc-950 overflow-hidden cursor-pointer group flex items-center justify-center"
              >
                {post.videoUrl ? (
                  <video
                    src={post.videoUrl}
                    controls
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <img
                    src={post.imageUrl}
                    alt={post.caption}
                    className="w-full h-full object-cover group-hover:scale-102 transition-all duration-300"
                  />
                )}
                {post.filter && post.filter !== 'Normal' && !post.videoUrl && (
                  <span className="absolute top-3 right-3 px-2 py-1 bg-black/60 backdrop-blur-md text-[10px] text-white font-medium rounded-lg">
                    {post.filter} Filter
                  </span>
                )}
              </div>

              {/* Action Icons Bar */}
              <div className="p-3.5 px-4 flex items-center justify-between border-t border-zinc-800/60">
                <div className="flex items-center gap-4">
                  <button
                    id={`btn-like-${post.id}`}
                    onClick={() => handleLike(post.id)}
                    className="flex items-center gap-1.5 group text-zinc-300 hover:text-pink-500 transition-all"
                  >
                    <Heart
                      className={`w-6 h-6 transition-all ${
                        isLiked ? 'fill-pink-500 text-pink-500 scale-110' : 'group-hover:scale-110'
                      }`}
                    />
                    <span className="text-xs font-bold">{post.likes.length}</span>
                  </button>

                  <button
                    id={`btn-comment-${post.id}`}
                    onClick={() => setActiveCommentsPostId(activeCommentsPostId === post.id ? null : post.id)}
                    className="flex items-center gap-1.5 text-zinc-300 hover:text-purple-400 transition-all"
                  >
                    <MessageSquare className="w-6 h-6" />
                    <span className="text-xs font-bold">{post.comments.length}</span>
                  </button>

                  {author && currentUser?.id !== author.id && (
                    <button
                      onClick={() => onStartDirectChat(author)}
                      className="text-zinc-300 hover:text-indigo-400 transition-all"
                      title="Send photo in Direct Message"
                    >
                      <Send className="w-5 h-5" />
                    </button>
                  )}
                </div>

                <button className="text-zinc-400 hover:text-white transition-all">
                  <Bookmark className="w-5 h-5" />
                </button>
              </div>

              {/* Caption & Info */}
              <div className="px-4 pb-3 text-xs space-y-1.5">
                <p className="text-zinc-200 leading-relaxed">
                  <span className="font-bold text-white mr-2">@{post.username}</span>
                  {post.caption}
                </p>

                <p className="text-[10px] text-zinc-500">
                  {new Date(post.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>

              {/* Inline Comments Section */}
              <div className="border-t border-zinc-800/60 bg-zinc-950/60 p-3 px-4">
                {post.comments.length > 0 && (
                  <div className="space-y-2 mb-3 max-h-36 overflow-y-auto">
                    {post.comments.map((c) => (
                      <div key={c.id} className="text-xs flex items-start justify-between">
                        <div>
                          <span className="font-bold text-pink-300 mr-2">@{c.username}</span>
                          <span className="text-zinc-300">{c.text}</span>
                        </div>
                        <span className="text-[9px] text-zinc-500 shrink-0 ml-2">
                          {new Date(c.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Comment Input */}
                {currentUser ? (
                  <form onSubmit={(e) => handleCommentSubmit(post.id, e)} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      placeholder="Add a comment..."
                      className="flex-1 px-3 py-1.5 bg-zinc-800/80 border border-zinc-700/60 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                    />
                    <button
                      type="submit"
                      disabled={!commentInputs[post.id]?.trim()}
                      className="text-xs font-semibold text-pink-400 hover:text-pink-300 disabled:opacity-40 px-2"
                    >
                      Post
                    </button>
                  </form>
                ) : (
                  <p className="text-[11px] text-zinc-500 text-center italic">Sign in to leave a comment</p>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
