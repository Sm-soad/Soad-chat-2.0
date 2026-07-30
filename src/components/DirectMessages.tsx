import React, { useEffect, useState, useRef } from 'react';
import { User, Message, ChatThread } from '../types';
import { fetchThreads, fetchMessages, sendMessage, fetchUsers } from '../services/api';
import { wsManager } from '../services/api';
import {
  Send,
  Image as ImageIcon,
  Video as VideoIcon,
  Mic,
  Smile,
  Heart,
  Phone,
  Video,
  Info,
  Search,
  Check,
  CheckCheck,
  Sparkles,
  Paperclip,
  ArrowLeft,
  X,
  Play,
  MessageCircle,
  BadgeCheck,
  Upload,
  Film
} from 'lucide-react';

interface DirectMessagesProps {
  currentUser: User;
  activeChatTargetUser: User | null;
  onSelectUser: (user: User) => void;
  onOpenProfile: (userId: string) => void;
}

const EMOJI_REACTIONS = ['❤️', '😂', '🔥', '😮', '👏', '👍', '😍', '🙌'];

function compressImageFile(file: File, maxWidth = 900, maxHeight = 900, quality = 0.8): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        if (height > maxHeight) {
          width = Math.round((width * maxHeight) / height);
          height = maxHeight;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        } else {
          resolve(e.target?.result as string);
        }
      };
      img.onerror = () => resolve((e.target?.result as string) || '');
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

const SAMPLE_MEDIA_VIDEOS = [
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
];

export const DirectMessages: React.FC<DirectMessagesProps> = ({
  currentUser,
  activeChatTargetUser,
  onSelectUser,
  onOpenProfile,
}) => {
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Active chat state
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  
  // Media Modal state (Images & Videos)
  const [selectedLightboxMedia, setSelectedLightboxMedia] = useState<{ url: string; isVideo?: boolean } | null>(null);
  const [showMediaModal, setShowMediaModal] = useState(false);
  const [mediaUrlInput, setMediaUrlInput] = useState('');
  const [mediaTypeInput, setMediaTypeInput] = useState<'image' | 'video'>('image');
  
  // Typing state
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const typingTimeoutRef = useRef<any>(null);

  // Audio note state
  const [isRecording, setIsRecording] = useState(false);
  const [audioDuration, setAudioDuration] = useState(0);
  const recordingTimerRef = useRef<any>(null);

  // Reaction popover state
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);

  // Reply state
  const [replyToMessage, setReplyToMessage] = useState<Message | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Web Audio Notification Chime
  const playNotificationSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      // AudioContext playback error ignored if browser restricts autoplay
    }
  };

  // Load threads and users
  useEffect(() => {
    async function loadData() {
      try {
        const uList = await fetchUsers();
        setAllUsers(uList.filter(u => u.id !== currentUser.id));

        const tList = await fetchThreads(currentUser.id);
        setThreads(tList);
      } catch (err) {
        console.error('Failed loading DM threads:', err);
      }
    }
    loadData();
  }, [currentUser.id]);

  // Load chat messages when target user changes
  useEffect(() => {
    if (!activeChatTargetUser) return;

    async function loadChat() {
      try {
        const msgs = await fetchMessages(currentUser.id, activeChatTargetUser.id);
        setMessages(msgs);
        
        // Refresh threads list to update unread count
        const updatedThreads = await fetchThreads(currentUser.id);
        setThreads(updatedThreads);
      } catch (err) {
        console.error('Failed loading chat messages:', err);
      }
    }
    loadChat();
  }, [currentUser.id, activeChatTargetUser]);

  // WebSocket Subscription
  useEffect(() => {
    const unsubMessage = wsManager.on('chat_message', (payload) => {
      const msg: Message = payload.message;

      // Play audio chime if message is received from someone else
      if (msg.senderId !== currentUser.id) {
        playNotificationSound();
      }

      if (
        activeChatTargetUser &&
        ((msg.senderId === activeChatTargetUser.id && msg.receiverId === currentUser.id) ||
          (msg.senderId === currentUser.id && msg.receiverId === activeChatTargetUser.id))
      ) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          // Replace matching temporary optimistic message if present
          const tempIdx = prev.findIndex((m) =>
            m.id.startsWith('temp-') &&
            m.senderId === msg.senderId &&
            m.receiverId === msg.receiverId &&
            m.text === msg.text
          );
          if (tempIdx !== -1) {
            const updated = [...prev];
            updated[tempIdx] = msg;
            return updated;
          }
          return [...prev, msg];
        });
      }

      // Refresh threads list
      fetchThreads(currentUser.id).then(setThreads).catch(console.error);
    });

    const unsubTyping = wsManager.on('typing', (payload) => {
      if (activeChatTargetUser && payload.senderId === activeChatTargetUser.id) {
        setIsOtherTyping(payload.isTyping);
      }
    });

    const unsubReaction = wsManager.on('reaction', (payload) => {
      const updatedMsg: Message = payload.message;
      setMessages((prev) => prev.map((m) => (m.id === updatedMsg.id ? updatedMsg : m)));
    });

    return () => {
      unsubMessage();
      unsubTyping();
      unsubReaction();
    };
  }, [currentUser.id, activeChatTargetUser]);

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOtherTyping]);

  // Handle typing notification
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputText(e.target.value);
    if (!activeChatTargetUser) return;

    wsManager.send({
      type: 'typing',
      senderId: currentUser.id,
      receiverId: activeChatTargetUser.id,
      isTyping: true,
    });

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      wsManager.send({
        type: 'typing',
        senderId: currentUser.id,
        receiverId: activeChatTargetUser.id,
        isTyping: false,
      });
    }, 1500);
  };

  // Handle media file upload from device gallery
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    if (isVideo) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setMediaUrlInput(event.target.result as string);
          setMediaTypeInput('video');
        }
      };
      reader.readAsDataURL(file);
    } else {
      compressImageFile(file).then((compressed) => {
        setMediaUrlInput(compressed);
        setMediaTypeInput('image');
      });
    }
  };

  // Send Message with instant zero-latency optimistic rendering
  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && !mediaUrlInput) || !activeChatTargetUser) return;

    const textToSend = inputText.trim();
    const mediaToSend = mediaUrlInput;
    const mediaType = mediaTypeInput;
    const replyId = replyToMessage?.id;
    
    setInputText('');
    setMediaUrlInput('');
    setShowMediaModal(false);
    setShowEmojiPicker(false);
    setReplyToMessage(null);

    // Create optimistic message for instant 0ms user feedback
    const tempMsgId = `temp-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const optimisticMsg: Message = {
      id: tempMsgId,
      senderId: currentUser.id,
      receiverId: activeChatTargetUser.id,
      text: textToSend,
      imageUrl: mediaType === 'image' && mediaToSend ? mediaToSend : undefined,
      videoUrl: mediaType === 'video' && mediaToSend ? mediaToSend : undefined,
      replyToId: replyId,
      createdAt: new Date().toISOString(),
      status: 'sent',
      reactions: [],
    };

    setMessages((prev) => [...prev, optimisticMsg]);

    const msgPayload = {
      senderId: currentUser.id,
      receiverId: activeChatTargetUser.id,
      text: textToSend,
      imageUrl: mediaType === 'image' && mediaToSend ? mediaToSend : undefined,
      videoUrl: mediaType === 'video' && mediaToSend ? mediaToSend : undefined,
      replyToId: replyId,
    };

    if (wsManager.isConnected()) {
      wsManager.send({
        type: 'chat_message',
        data: msgPayload,
      });
    } else {
      try {
        await sendMessage(msgPayload);
      } catch (err) {
        console.error('Failed sending message:', err);
      }
    }
  };

  // React to message
  const handleReactToMessage = (messageId: string, emoji: string) => {
    wsManager.send({
      type: 'reaction',
      messageId,
      emoji,
      userId: currentUser.id,
    });
    setActiveReactionMsgId(null);
  };

  // Voice note simulator
  const toggleRecording = () => {
    if (!isRecording) {
      setIsRecording(true);
      setAudioDuration(0);
      recordingTimerRef.current = setInterval(() => {
        setAudioDuration((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(recordingTimerRef.current);
      setIsRecording(false);
      if (activeChatTargetUser) {
        sendMessage({
          senderId: currentUser.id,
          receiverId: activeChatTargetUser.id,
          text: `🎤 Voice note (${audioDuration}s)`,
          audioUrl: `audio-voice-${Date.now()}`,
        });
      }
      setAudioDuration(0);
    }
  };

  // Filter users by search
  const filteredUsers = allUsers.filter(
    (u) =>
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(u.idNumber).includes(searchQuery)
  );

  // SORT USERS/THREADS SO MOST RECENT ACTIVE CHAT IS AT THE TOP OF THE INBOX
  const sortedFilteredUsers = [...filteredUsers].sort((a, b) => {
    const threadA = threads.find(t => t.otherUser.id === a.id);
    const threadB = threads.find(t => t.otherUser.id === b.id);
    const timeA = threadA?.lastMessage ? new Date(threadA.lastMessage.createdAt).getTime() : 0;
    const timeB = threadB?.lastMessage ? new Date(threadB.lastMessage.createdAt).getTime() : 0;
    return timeB - timeA;
  });

  return (
    <div id="dm-container" className="flex h-[calc(100vh-80px)] max-w-6xl mx-auto bg-zinc-950 border border-zinc-800 rounded-2xl overflow-hidden shadow-2xl text-zinc-100 my-2">
      
      {/* LEFT SIDEBAR: Conversations List */}
      <div
        id="dm-sidebar"
        className={`w-full md:w-80 lg:w-96 border-r border-zinc-800 flex flex-col bg-zinc-900/90 ${
          activeChatTargetUser ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Sidebar Header */}
        <div id="dm-sidebar-header" className="p-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-lg text-white tracking-tight">Direct Inbox</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-400 font-semibold border border-pink-500/30">
              Live Top Chat
            </span>
          </div>
          <div className="text-xs font-mono font-semibold text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-lg">
            #{currentUser.idNumber}
          </div>
        </div>

        {/* Active Online Users Bar */}
        <div id="active-users-bar" className="p-3 border-b border-zinc-800/80 overflow-x-auto flex items-center gap-3 no-scrollbar bg-zinc-950/40">
          {allUsers.map((u) => (
            <button
              key={u.id}
              id={`user-circle-${u.id}`}
              onClick={() => onSelectUser(u)}
              className="flex flex-col items-center gap-1 shrink-0 group"
            >
              <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-yellow-500 via-pink-500 to-purple-600 group-hover:scale-105 transition-all">
                <img src={u.avatar} alt={u.name} className="w-11 h-11 rounded-full object-cover border-2 border-zinc-900" />
                {u.isOnline && (
                  <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-zinc-900 rounded-full" />
                )}
              </div>
              <span className="text-[10px] text-zinc-400 font-medium truncate max-w-[56px] group-hover:text-zinc-200">
                {u.username}
              </span>
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div id="dm-search-container" className="p-3">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
            <input
              id="input-dm-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search user ID # or username..."
              className="w-full pl-9 pr-4 py-2 bg-zinc-800/80 border border-zinc-700/60 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
            />
          </div>
        </div>

        {/* Sorted Inbox Threads List (Latest Message On Top) */}
        <div id="dm-threads-list" className="flex-1 overflow-y-auto px-2 space-y-1">
          {sortedFilteredUsers.length === 0 ? (
            <div className="p-8 text-center text-xs text-zinc-500">No users found matching "{searchQuery}"</div>
          ) : (
            sortedFilteredUsers.map((user) => {
              const thread = threads.find((t) => t.otherUser.id === user.id);
              const isSelected = activeChatTargetUser?.id === user.id;

              return (
                <button
                  key={user.id}
                  id={`thread-item-${user.id}`}
                  onClick={() => onSelectUser(user)}
                  className={`w-full p-3 rounded-xl flex items-center gap-3 transition-all text-left ${
                    isSelected
                      ? 'bg-gradient-to-r from-pink-500/20 via-purple-500/20 to-transparent border border-pink-500/30 shadow'
                      : 'hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img src={user.avatar} alt={user.name} className="w-12 h-12 rounded-full object-cover border border-zinc-700" />
                    {user.isOnline && (
                      <span className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-emerald-500 border-2 border-zinc-900 rounded-full" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="font-semibold text-xs text-zinc-100 truncate">{user.name}</span>
                        {user.isVerified && <BadgeCheck className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                        <span className="text-[10px] text-pink-400 font-mono">#{user.idNumber}</span>
                      </div>
                      {thread?.lastMessage && (
                        <span className="text-[10px] text-zinc-500 shrink-0">
                          {new Date(thread.lastMessage.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 truncate">
                      {thread?.lastMessage ? (
                        <span>
                          {thread.lastMessage.videoUrl
                            ? '🎥 Sent a video'
                            : thread.lastMessage.imageUrl
                            ? '📷 Sent a photo'
                            : thread.lastMessage.text || 'Sent a message'}
                        </span>
                      ) : (
                        <span className="text-zinc-500 italic">Tap to start direct messaging</span>
                      )}
                    </p>
                  </div>
                  {thread && thread.unreadCount > 0 && (
                    <span className="w-5 h-5 bg-pink-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center shrink-0 shadow animate-pulse">
                      {thread.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* RIGHT MAIN PANEL: Active Chat Thread */}
      <div id="dm-main-panel" className={`flex-1 flex-col bg-zinc-950 ${activeChatTargetUser ? 'flex' : 'hidden md:flex'}`}>
        {activeChatTargetUser ? (
          <>
            {/* Active Chat Header */}
            <div id="dm-header" className="p-3.5 px-5 border-b border-zinc-800 bg-zinc-900/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <button
                  id="btn-back-to-threads"
                  onClick={() => onSelectUser(null as any)}
                  className="md:hidden p-1.5 rounded-xl hover:bg-zinc-800 text-zinc-400"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <div
                  id="active-target-user-info"
                  onClick={() => onOpenProfile(activeChatTargetUser.id)}
                  className="flex items-center gap-3 cursor-pointer group"
                >
                  <div className="relative">
                    <img
                      src={activeChatTargetUser.avatar}
                      alt={activeChatTargetUser.name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-zinc-700 group-hover:ring-pink-500 transition-all"
                    />
                    {activeChatTargetUser.isOnline && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-zinc-900 rounded-full" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-white group-hover:text-pink-300 transition-all">
                        {activeChatTargetUser.name}
                      </span>
                      {activeChatTargetUser.isVerified && <BadgeCheck className="w-4 h-4 text-sky-400" />}
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-800 text-pink-400 font-mono">
                        #{activeChatTargetUser.idNumber}
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      {activeChatTargetUser.isOnline ? (
                        <span className="text-emerald-400 font-medium">Active now</span>
                      ) : (
                        `Active ${activeChatTargetUser.lastSeen || 'recently'}`
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Chat Actions */}
              <div className="flex items-center gap-1">
                <button
                  id="btn-call-audio"
                  onClick={() => alert(`Starting voice call with ${activeChatTargetUser.name}...`)}
                  className="p-2 rounded-xl hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                  title="Audio Call"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  id="btn-call-video"
                  onClick={() => alert(`Starting video call with ${activeChatTargetUser.name}...`)}
                  className="p-2 rounded-xl hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                  title="Video Call"
                >
                  <Video className="w-4 h-4" />
                </button>
                <button
                  id="btn-user-info"
                  onClick={() => onOpenProfile(activeChatTargetUser.id)}
                  className="p-2 rounded-xl hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
                  title="View Profile"
                >
                  <Info className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Chat Messages Body */}
            <div id="dm-messages-stream" className="flex-1 overflow-y-auto p-4 space-y-3 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-zinc-900/40 via-zinc-950 to-zinc-950">
              
              {/* Profile Intro */}
              <div className="py-6 text-center border-b border-zinc-900/80 mb-4">
                <img
                  src={activeChatTargetUser.avatar}
                  alt={activeChatTargetUser.name}
                  className="w-20 h-20 rounded-full object-cover mx-auto mb-2 ring-4 ring-pink-500/20"
                />
                <h4 className="font-bold text-base text-white">{activeChatTargetUser.name}</h4>
                <p className="text-xs text-zinc-400">@{activeChatTargetUser.username} • User ID #{activeChatTargetUser.idNumber}</p>
                <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto">{activeChatTargetUser.bio}</p>
                <button
                  onClick={() => onOpenProfile(activeChatTargetUser.id)}
                  className="mt-3 px-4 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold rounded-xl text-zinc-200 transition-all"
                >
                  View Profile
                </button>
              </div>

              {/* Messages Stream */}
              {messages.map((msg) => {
                const isMe = msg.senderId === currentUser.id;
                const repliedMsg = messages.find((m) => m.id === msg.replyToId);

                return (
                  <div
                    key={msg.id}
                    id={`msg-bubble-${msg.id}`}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} group relative`}
                  >
                    {repliedMsg && (
                      <div className="text-[11px] bg-zinc-900/90 text-zinc-400 px-3 py-1 rounded-t-xl border-l-2 border-pink-500 max-w-xs truncate mb-0.5">
                        <span className="font-semibold text-pink-400">Replying to: </span>
                        {repliedMsg.text || 'Media message'}
                      </div>
                    )}

                    <div className="flex items-center gap-1 max-w-[80%]">
                      {/* Message Bubble */}
                      <div
                        onDoubleClick={() => handleReactToMessage(msg.id, '❤️')}
                        className={`relative p-3 rounded-2xl text-xs leading-relaxed transition-all shadow ${
                          isMe
                            ? 'bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 text-white rounded-tr-xs'
                            : 'bg-zinc-800/90 border border-zinc-700/80 text-zinc-100 rounded-tl-xs'
                        }`}
                      >
                        {/* Photo Attachment */}
                        {msg.imageUrl && (
                          <img
                            src={msg.imageUrl}
                            alt="Attached photo"
                            onClick={() => setSelectedLightboxMedia({ url: msg.imageUrl! })}
                            className="w-full max-h-60 object-cover rounded-xl mb-2 cursor-pointer hover:opacity-95 transition-all"
                          />
                        )}

                        {/* Video Attachment */}
                        {msg.videoUrl && (
                          <div className="mb-2 rounded-xl overflow-hidden bg-black">
                            <video
                              src={msg.videoUrl}
                              controls
                              className="w-full max-h-60 object-contain"
                            />
                          </div>
                        )}

                        {/* Audio Voice Note */}
                        {msg.audioUrl && (
                          <div className="flex items-center gap-3 py-1 px-2 bg-black/20 rounded-xl mb-1">
                            <button className="p-1.5 rounded-full bg-pink-500 text-white">
                              <Play className="w-3.5 h-3.5 fill-white" />
                            </button>
                            <div className="h-1 flex-1 bg-zinc-600 rounded-full overflow-hidden">
                              <div className="w-1/2 h-full bg-pink-400" />
                            </div>
                            <span className="text-[10px] text-zinc-300">0:12</span>
                          </div>
                        )}

                        {msg.text && <p className="whitespace-pre-wrap">{msg.text}</p>}

                        {/* Reactions Badges */}
                        {msg.reactions && msg.reactions.length > 0 && (
                          <div className={`absolute -bottom-2 ${isMe ? 'right-2' : 'left-2'} flex items-center gap-0.5 px-1.5 py-0.5 bg-zinc-900 border border-zinc-700 rounded-full shadow-md text-[10px]`}>
                            {msg.reactions.map((r, i) => (
                              <span key={i}>{r.emoji}</span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Quick Reaction Button */}
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        <button
                          onClick={() => setActiveReactionMsgId(activeReactionMsgId === msg.id ? null : msg.id)}
                          className="p-1 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-pink-400 text-xs"
                          title="React"
                        >
                          <Smile className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setReplyToMessage(msg)}
                          className="p-1 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-pink-400 text-xs"
                          title="Reply"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Emoji Reaction Popover */}
                    {activeReactionMsgId === msg.id && (
                      <div className="mt-1 p-1.5 bg-zinc-900 border border-zinc-700 rounded-full shadow-xl flex items-center gap-1 z-20">
                        {EMOJI_REACTIONS.map((emoji) => (
                          <button
                            key={emoji}
                            onClick={() => handleReactToMessage(msg.id, emoji)}
                            className="p-1 hover:scale-125 transition-all text-sm"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Timestamp & Read Status */}
                    <div className="flex items-center gap-1 text-[10px] text-zinc-500 mt-1 px-1">
                      <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      {isMe && (
                        <span>
                          {msg.status === 'read' ? (
                            <CheckCheck className="w-3 h-3 text-sky-400" />
                          ) : (
                            <Check className="w-3 h-3 text-zinc-500" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Typing indicator */}
              {isOtherTyping && (
                <div className="flex items-center gap-2 text-xs text-zinc-400 italic bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-800 w-fit">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-pink-500 rounded-full animate-bounce" />
                    <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                    <span className="w-1.5 h-1.5 bg-indigo-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                  <span>{activeChatTargetUser.name} is typing...</span>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Reply Preview Bar */}
            {replyToMessage && (
              <div className="px-4 py-2 bg-zinc-900 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-300">
                <div className="truncate">
                  <span className="font-semibold text-pink-400">Replying to: </span>
                  <span className="italic">{replyToMessage.text || 'Media message'}</span>
                </div>
                <button onClick={() => setReplyToMessage(null)} className="p-1 text-zinc-400 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Chat Input Bar */}
            <form id="dm-input-form" onSubmit={handleSendMessage} className="p-3 border-t border-zinc-800 bg-zinc-900/90 flex items-center gap-2">
              <button
                type="button"
                id="btn-toggle-media-modal"
                onClick={() => setShowMediaModal(true)}
                className="p-2 rounded-xl hover:bg-zinc-800 text-pink-400 hover:text-pink-300 transition-all shrink-0"
                title="Attach Picture or Video"
              >
                <ImageIcon className="w-5 h-5" />
              </button>

              <button
                type="button"
                id="btn-voice-record"
                onClick={toggleRecording}
                className={`p-2 rounded-xl transition-all shrink-0 ${
                  isRecording ? 'bg-red-600 text-white animate-pulse' : 'hover:bg-zinc-800 text-zinc-400 hover:text-white'
                }`}
                title={isRecording ? 'Stop Recording' : 'Voice Note'}
              >
                <Mic className="w-5 h-5" />
              </button>

              {isRecording ? (
                <div className="flex-1 px-4 py-2 bg-red-950/40 border border-red-800/80 rounded-xl text-xs text-red-200 flex items-center justify-between font-mono">
                  <span>Recording voice note... {audioDuration}s</span>
                  <span className="text-[10px] bg-red-800 px-2 py-0.5 rounded text-white">Click mic to send</span>
                </div>
              ) : (
                <input
                  id="input-dm-text"
                  type="text"
                  value={inputText}
                  onChange={handleInputChange}
                  placeholder={`Message @${activeChatTargetUser.username}...`}
                  className="flex-1 px-4 py-2.5 bg-zinc-800 border border-zinc-700/80 rounded-2xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500"
                />
              )}

              <button
                id="btn-send-dm"
                type="submit"
                disabled={!inputText.trim() && !mediaUrlInput && !isRecording}
                className="p-2.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:opacity-40 text-white rounded-xl shadow transition-all shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
            <div className="w-20 h-20 rounded-full bg-pink-500/10 border border-pink-500/20 flex items-center justify-center mb-4 text-pink-400">
              <MessageCircle className="w-10 h-10" />
            </div>
            <h3 className="text-xl font-bold text-white mb-1">Your Direct Messages</h3>
            <p className="text-xs text-zinc-400 max-w-sm mb-6">
              Send private messages, photos, and video clips to any registered user in real-time.
            </p>
            <div className="text-xs text-pink-400 font-semibold bg-pink-950/40 px-4 py-2 rounded-xl border border-pink-800/50">
              Select a user from the left list or search by User ID (e.g. #1002)
            </div>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {selectedLightboxMedia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={() => setSelectedLightboxMedia(null)}>
          <img src={selectedLightboxMedia.url} alt="Enlarged preview" className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl object-contain" />
        </div>
      )}

      {/* Attach Media Modal (Photos & Video Clips from Device Gallery) */}
      {showMediaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Attach Photo or Video Clip</h3>
              <button onClick={() => setShowMediaModal(false)} className="text-zinc-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Media Type Selection */}
            <div className="flex items-center gap-2 p-1 bg-zinc-950 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setMediaTypeInput('image')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mediaTypeInput === 'image' ? 'bg-pink-600 text-white' : 'text-zinc-400'
                }`}
              >
                Photo
              </button>
              <button
                type="button"
                onClick={() => setMediaTypeInput('video')}
                className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  mediaTypeInput === 'video' ? 'bg-purple-600 text-white' : 'text-zinc-400'
                }`}
              >
                Video Clip
              </button>
            </div>

            {/* File Upload from Gallery */}
            <div>
              <label className="block text-xs font-semibold text-pink-400 mb-2">
                Upload from Phone / PC Gallery
              </label>
              <label className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 border border-dashed border-zinc-700 hover:border-pink-500 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-zinc-300 cursor-pointer transition-all">
                <Upload className="w-4 h-4 text-pink-400" />
                <span>Choose {mediaTypeInput === 'image' ? 'Image' : 'Video'} File</span>
                <input
                  type="file"
                  accept={mediaTypeInput === 'image' ? 'image/*' : 'video/*'}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Sample Video Clips */}
            {mediaTypeInput === 'video' && (
              <div className="space-y-1">
                <span className="text-[10px] text-zinc-500 font-bold block">Sample Videos:</span>
                <div className="flex gap-2">
                  {SAMPLE_MEDIA_VIDEOS.map((v, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setMediaUrlInput(v)}
                      className="px-2.5 py-1 bg-zinc-800 text-[10px] text-purple-300 rounded-lg border border-zinc-700"
                    >
                      Sample Clip {i + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mediaUrlInput && (
              <div className="rounded-xl overflow-hidden border border-zinc-700 max-h-48 bg-black">
                {mediaTypeInput === 'image' ? (
                  <img src={mediaUrlInput} alt="Preview" className="w-full h-40 object-cover" />
                ) : (
                  <video src={mediaUrlInput} controls className="w-full h-40 object-contain" />
                )}
              </div>
            )}

            <button
              onClick={() => handleSendMessage()}
              disabled={!mediaUrlInput}
              className="w-full py-2.5 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 disabled:opacity-40 text-white text-xs font-bold rounded-xl shadow"
            >
              Attach & Send {mediaTypeInput === 'video' ? 'Video' : 'Photo'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
