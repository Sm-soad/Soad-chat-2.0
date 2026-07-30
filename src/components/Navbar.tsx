import React from 'react';
import { User } from '../types';
import {
  Home,
  MessageCircle,
  PlusSquare,
  Compass,
  User as UserIcon,
  LogOut,
  Sparkles,
  ShieldCheck,
  Moon,
  Sun
} from 'lucide-react';

interface NavbarProps {
  currentUser: User | null;
  activeTab: 'feed' | 'messages' | 'explore' | 'profile';
  setActiveTab: (tab: 'feed' | 'messages' | 'explore' | 'profile') => void;
  unreadCount: number;
  onOpenCreatePost: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  activeTab,
  setActiveTab,
  unreadCount,
  onOpenCreatePost,
  onOpenLogin,
  onLogout,
  isDarkMode,
  onToggleTheme,
}) => {
  return (
    <>
      {/* DESKTOP SIDEBAR */}
      <aside id="desktop-sidebar" className="hidden md:flex flex-col w-64 h-screen fixed left-0 top-0 bg-zinc-950 border-r border-zinc-800/80 p-5 z-40 text-zinc-100">
        {/* Brand Logo */}
        <div id="brand-logo" className="flex items-center gap-3 mb-8 px-2 cursor-pointer group" onClick={() => setActiveTab('feed')}>
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 flex items-center justify-center text-white font-black text-2xl shadow-xl shadow-purple-500/30 group-hover:scale-105 transition-transform border border-white/20">
            T
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400 bg-clip-text text-transparent drop-shadow">
              TalkVerse
            </h1>
            <p className="text-[10px] text-zinc-400 font-semibold tracking-wider uppercase">Next-Gen Social App</p>
          </div>
        </div>

        {/* Navigation Items */}
        <nav id="desktop-nav" className="flex-1 space-y-1.5">
          <button
            id="nav-tab-feed"
            onClick={() => setActiveTab('feed')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
              activeTab === 'feed'
                ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-400 border border-pink-500/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <Home className="w-5 h-5" />
            <span>Feed / Home</span>
          </button>

          <button
            id="nav-tab-messages"
            onClick={() => setActiveTab('messages')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
              activeTab === 'messages'
                ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-400 border border-pink-500/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <div className="flex items-center gap-4">
              <MessageCircle className="w-5 h-5" />
              <span>Direct Messages</span>
            </div>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 bg-pink-600 text-white text-xs font-bold rounded-full shadow">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            id="nav-tab-create"
            onClick={onOpenCreatePost}
            className="w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-semibold text-zinc-400 hover:text-white hover:bg-zinc-900 transition-all"
          >
            <PlusSquare className="w-5 h-5 text-pink-400" />
            <span>Create Photo Post</span>
          </button>

          <button
            id="nav-tab-explore"
            onClick={() => setActiveTab('explore')}
            className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
              activeTab === 'explore'
                ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-400 border border-pink-500/30'
                : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
            }`}
          >
            <Compass className="w-5 h-5" />
            <span>Public Explore</span>
          </button>

          {currentUser && (
            <button
              id="nav-tab-profile"
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl text-sm font-semibold transition-all ${
                activeTab === 'profile'
                  ? 'bg-gradient-to-r from-pink-500/20 to-purple-500/20 text-pink-400 border border-pink-500/30'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-900'
              }`}
            >
              <UserIcon className="w-5 h-5" />
              <span>My Profile</span>
            </button>
          )}
        </nav>

        {/* User Footer Profile & Actions */}
        <div id="desktop-nav-footer" className="pt-4 border-t border-zinc-800 space-y-3">
          {currentUser ? (
            <div className="p-3 bg-zinc-900 rounded-2xl border border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-pink-500/40 shrink-0"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-xs text-white truncate">{currentUser.name}</span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-pink-400 font-mono">
                      #{currentUser.idNumber}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-400 truncate">@{currentUser.username}</p>
                </div>
              </div>
              <button
                id="btn-switch-account"
                onClick={onOpenLogin}
                className="p-1.5 text-zinc-400 hover:text-pink-400 rounded-lg hover:bg-zinc-800"
                title="Switch / Login Account"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              id="btn-sidebar-login"
              onClick={onOpenLogin}
              className="w-full py-2.5 bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-2xl shadow-lg transition-all"
            >
              Sign In / Select Account
            </button>
          )}
        </div>
      </aside>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <nav id="mobile-bottom-nav" className="md:hidden fixed bottom-0 left-0 right-0 bg-zinc-950 border-t border-zinc-800 px-4 py-2 z-40 flex items-center justify-around text-zinc-400">
        <button
          id="mobile-tab-feed"
          onClick={() => setActiveTab('feed')}
          className={`p-2 rounded-xl flex flex-col items-center gap-0.5 text-[10px] ${
            activeTab === 'feed' ? 'text-pink-400 font-bold' : ''
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Feed</span>
        </button>

        <button
          id="mobile-tab-messages"
          onClick={() => setActiveTab('messages')}
          className={`p-2 rounded-xl flex flex-col items-center gap-0.5 text-[10px] relative ${
            activeTab === 'messages' ? 'text-pink-400 font-bold' : ''
          }`}
        >
          <MessageCircle className="w-5 h-5" />
          <span>DMs</span>
          {unreadCount > 0 && (
            <span className="absolute top-1 right-2 w-4 h-4 bg-pink-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
              {unreadCount}
            </span>
          )}
        </button>

        <button
          id="mobile-tab-create"
          onClick={onOpenCreatePost}
          className="p-2.5 rounded-2xl bg-gradient-to-tr from-pink-600 to-purple-600 text-white shadow-lg -mt-4"
        >
          <PlusSquare className="w-6 h-6" />
        </button>

        <button
          id="mobile-tab-explore"
          onClick={() => setActiveTab('explore')}
          className={`p-2 rounded-xl flex flex-col items-center gap-0.5 text-[10px] ${
            activeTab === 'explore' ? 'text-pink-400 font-bold' : ''
          }`}
        >
          <Compass className="w-5 h-5" />
          <span>Explore</span>
        </button>

        <button
          id="mobile-tab-profile"
          onClick={currentUser ? () => setActiveTab('profile') : onOpenLogin}
          className={`p-2 rounded-xl flex flex-col items-center gap-0.5 text-[10px] ${
            activeTab === 'profile' ? 'text-pink-400 font-bold' : ''
          }`}
        >
          {currentUser ? (
            <img src={currentUser.avatar} alt="Profile" className="w-5 h-5 rounded-full object-cover ring-1 ring-pink-500" />
          ) : (
            <UserIcon className="w-5 h-5" />
          )}
          <span>Account</span>
        </button>
      </nav>
    </>
  );
};
