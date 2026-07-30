import React, { useState, useRef } from 'react';
import { User } from '../types';
import { loginUser, registerUser } from '../services/api';
import { ShieldCheck, UserPlus, LogIn, Camera, MessageCircle, Lock, BadgeCheck, Upload, Sparkles, CheckCircle2, Copy, AlertTriangle, KeyRound } from 'lucide-react';

interface LoginModalProps {
  onLoginSuccess: (user: User) => void;
  onClose?: () => void;
  isFullPage?: boolean;
}

export const LoginModal: React.FC<LoginModalProps> = ({ onLoginSuccess, isFullPage = true }) => {
  const [activeTab, setActiveTab] = useState<'register' | 'login'>('register');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Manual Login State
  const [idOrUsername, setIdOrUsername] = useState('');
  const [password, setPassword] = useState('');

  // Register State
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regBio, setRegBio] = useState('');
  const [regAvatar, setRegAvatar] = useState<string>('https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300');

  // Success credentials modal state
  const [registeredCredentials, setRegisteredCredentials] = useState<{ user: User; passwordText: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(50);

  // 50 Second Server Checking Countdown Timer during login/registration
  React.useEffect(() => {
    let interval: any = null;
    if (loading) {
      setSecondsLeft(50);
      interval = setInterval(() => {
        setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 1));
      }, 1000);
    } else {
      setSecondsLeft(50);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [loading]);

  // Profile Picture File Upload Handler (Gallery Pick)
  const handleAvatarFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file from your device gallery');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        const maxDim = 800;
        if (width > maxDim) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        }
        if (height > maxDim) {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setRegAvatar(canvas.toDataURL('image/jpeg', 0.8));
        } else {
          setRegAvatar(event.target?.result as string);
        }
        setError(null);
      };
      img.onerror = () => {
        setRegAvatar(event.target?.result as string);
        setError(null);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idOrUsername.trim() || !password.trim()) {
      setError('Please enter your User ID Number or Username and Password');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await loginUser(idOrUsername.trim(), password.trim());
      onLoginSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Invalid User ID number, username, or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regUsername.trim() || !regPassword.trim()) {
      setError('Please fill in your Name, Username, and Password');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await registerUser({
        name: regName.trim(),
        username: regUsername.trim().toLowerCase().replace(/\s+/g, '_'),
        password: regPassword.trim(),
        bio: regBio.trim() || '✨ Member on TalkVerse',
        avatar: regAvatar,
      });
      // Set registered credentials to display the mandatory credentials notice screen
      setRegisteredCredentials({ user: res.user, passwordText: regPassword.trim() });
    } catch (err: any) {
      setError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const copyCredentials = () => {
    if (!registeredCredentials) return;
    const text = `TalkVerse Credentials:\nUser ID: #${registeredCredentials.user.idNumber}\nUsername: @${registeredCredentials.user.username}\nPassword: ${registeredCredentials.passwordText}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // If registration is successful, show the Registration Credentials Notice Screen!
  if (registeredCredentials) {
    const { user, passwordText } = registeredCredentials;
    return (
      <div className="min-h-screen w-full bg-zinc-950 text-zinc-100 flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-pink-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl z-10 text-center space-y-6">
          <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-10 h-10 animate-bounce" />
          </div>

          <div>
            <h2 className="text-2xl font-black text-white tracking-tight">Account Registered Successfully!</h2>
            <p className="text-xs text-zinc-400 mt-1">
              Welcome to TalkVerse, <span className="text-pink-400 font-bold">{user.name}</span>!
            </p>
          </div>

          {/* User ID & Password Card */}
          <div className="p-5 bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 border border-pink-500/30 rounded-2xl shadow-inner text-left space-y-3">
            <div className="flex items-center gap-3 pb-3 border-b border-zinc-800">
              <img src={user.avatar} alt={user.name} className="w-12 h-12 rounded-full object-cover ring-2 ring-pink-500" />
              <div>
                <h4 className="text-sm font-bold text-white">{user.name}</h4>
                <p className="text-xs text-zinc-400">@{user.username}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold block mb-1">Assigned User ID</span>
                <span className="text-xl font-black font-mono text-pink-400">#{user.idNumber}</span>
              </div>
              <div className="p-3 bg-zinc-900 border border-zinc-800 rounded-xl">
                <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold block mb-1">Your Password</span>
                <span className="text-sm font-bold font-mono text-white truncate block">{passwordText}</span>
              </div>
            </div>

            <button
              onClick={copyCredentials}
              className="w-full py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white text-xs font-semibold rounded-xl border border-zinc-700 flex items-center justify-center gap-2 transition-all"
            >
              <Copy className="w-3.5 h-3.5 text-pink-400" />
              <span>{copied ? 'Copied to Clipboard!' : 'Copy User ID & Password'}</span>
            </button>
          </div>

          {/* Warning Notice Box */}
          <div className="p-4 bg-amber-950/40 border border-amber-800/60 rounded-2xl text-amber-200 text-xs text-left flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300 block mb-0.5">PLEASE REMEMBER YOUR NUMBER & PASSWORD</span>
              <p className="text-[11px] text-amber-200/80 leading-relaxed">
                Save your assigned User ID Number (<strong className="text-white">#{user.idNumber}</strong>) and password. You can use either your User ID Number or Username to sign in on any device.
              </p>
            </div>
          </div>

          <button
            onClick={() => onLoginSuccess(user)}
            className="w-full py-3.5 bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-extrabold text-xs rounded-2xl shadow-xl transition-all"
          >
            I Have Saved My Credentials — Enter TalkVerse
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      id="login-page-container"
      className="min-h-screen w-full bg-zinc-950 text-zinc-100 flex items-center justify-center p-4 sm:p-6 md:p-10 relative overflow-hidden selection:bg-pink-500 selection:text-white"
    >
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-pink-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 bg-zinc-900/90 border border-zinc-800/90 rounded-3xl shadow-2xl overflow-hidden backdrop-blur-xl z-10">
        
        {/* Left Side Banner */}
        <div id="login-brand-panel" className="lg:col-span-5 p-8 bg-gradient-to-b from-zinc-900 via-zinc-950 to-zinc-900 border-b lg:border-b-0 lg:border-r border-zinc-800 flex flex-col justify-between">
          <div>
            {/* Automatic Instagram-Style Brand Logo */}
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500 p-0.5 shadow-xl shadow-purple-500/30">
                <div className="w-full h-full bg-zinc-950 rounded-[14px] flex items-center justify-center text-white">
                  <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-indigo-500 to-pink-500 flex items-center justify-center text-white font-black text-xl shadow">
                    T
                  </div>
                </div>
              </div>

              <div>
                <h1 className="text-2xl font-black tracking-tight bg-gradient-to-r from-indigo-400 via-purple-300 to-pink-400 bg-clip-text text-transparent flex items-center gap-1.5">
                  <span>TalkVerse</span>
                  <BadgeCheck className="w-5 h-5 text-sky-400 shrink-0" />
                </h1>
                <p className="text-xs text-zinc-400 font-medium">Real-Time Social & DM Platform</p>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed mb-6">
              Official TalkVerse social network. Upload pictures, videos, chat in real-time, comment, and connect with registered users.
            </p>

            <div className="space-y-3.5 mb-6">
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/80">
                <div className="p-2 rounded-xl bg-pink-500/10 text-pink-400">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Realtime Direct Messages</h4>
                  <p className="text-[11px] text-zinc-400">Typing indicators, voice notes & gallery media</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/80">
                <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
                  <Camera className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Photo & Video Feed</h4>
                  <p className="text-[11px] text-zinc-400">Share pictures and videos with comments</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-2xl bg-zinc-950/60 border border-zinc-800/80">
                <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Saved Database Account</h4>
                  <p className="text-[11px] text-zinc-400">User ID number and password work everywhere</p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-800/60 flex items-center justify-between text-[11px] text-zinc-500">
            <span>TalkVerse Official Network</span>
            <span className="flex items-center gap-1 text-emerald-400 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live Server Active
            </span>
          </div>
        </div>

        {/* Right Side Form Panel */}
        <div id="login-form-panel" className="lg:col-span-7 flex flex-col justify-between">
          
          {/* Header Navigation Tabs */}
          <div id="login-tabs" className="grid grid-cols-2 bg-zinc-950/90 border-b border-zinc-800 text-xs font-semibold text-zinc-400">
            <button
              id="tab-register"
              onClick={() => { setActiveTab('register'); setError(null); }}
              className={`py-4 flex items-center justify-center gap-2 transition-all border-b-2 ${
                activeTab === 'register'
                  ? 'bg-zinc-900/80 text-pink-400 border-pink-500 font-bold'
                  : 'border-transparent hover:text-zinc-200'
              }`}
            >
              <UserPlus className="w-4 h-4 text-pink-400" />
              <span>Register New Account</span>
            </button>
            <button
              id="tab-login"
              onClick={() => { setActiveTab('login'); setError(null); }}
              className={`py-4 flex items-center justify-center gap-2 transition-all border-b-2 ${
                activeTab === 'login'
                  ? 'bg-zinc-900/80 text-purple-400 border-purple-500 font-bold'
                  : 'border-transparent hover:text-zinc-200'
              }`}
            >
              <LogIn className="w-4 h-4 text-purple-400" />
              <span>Sign In (Existing User)</span>
            </button>
          </div>

          <div id="login-form-body" className="p-6 sm:p-8 flex-1">
            {error && (
              <div id="login-error-alert" className="mb-4 p-3 bg-red-950/60 border border-red-800/80 rounded-2xl text-red-200 text-xs font-medium text-center shadow">
                {error}
              </div>
            )}

            {loading && (
              <div id="server-checking-notice" className="mb-5 p-4 bg-gradient-to-br from-amber-950/90 via-zinc-900 to-amber-950/90 border-2 border-amber-500/70 rounded-2xl text-amber-200 text-xs shadow-2xl space-y-3">
                <div className="flex items-center justify-center gap-2 text-amber-300 font-black text-xs uppercase tracking-wider">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
                  <Sparkles className="w-4 h-4 text-amber-400 animate-spin" />
                  <span>Checking Account & Starting Server</span>
                </div>

                <p className="font-extrabold text-white text-sm leading-relaxed bg-zinc-950/90 p-3.5 rounded-xl border border-amber-500/40 text-center shadow-inner">
                  please Be patient {secondsLeft} second our server is Checking your Number And password
                </p>

                <div className="space-y-1">
                  <div className="w-full bg-zinc-800 rounded-full h-2.5 overflow-hidden border border-zinc-700">
                    <div
                      className="bg-gradient-to-r from-amber-400 via-pink-500 to-indigo-500 h-full transition-all duration-1000 ease-linear"
                      style={{ width: `${Math.max(4, ((50 - secondsLeft) / 50) * 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-zinc-400 font-mono pt-1">
                    <span>Server Verification Active</span>
                    <span className="text-amber-300 font-bold">{secondsLeft}s remaining</span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1: User Registration with Gallery Photo Selector */}
            {activeTab === 'register' && (
              <form id="register-form" onSubmit={handleRegister} className="space-y-3.5 max-w-sm mx-auto">
                <div className="text-center mb-1">
                  <h3 className="text-base font-bold text-white">Create Your TalkVerse Account</h3>
                  <p className="text-xs text-zinc-400">First upload your profile photo, then enter account details</p>
                </div>

                {/* Profile Photo Selection from Gallery (Mandatory 1st Step) */}
                <div>
                  <label id="lbl-reg-avatar" className="block text-xs font-bold text-pink-400 mb-1 flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5 text-pink-400" />
                    <span>1. Upload Profile Photo from Device Gallery</span>
                  </label>
                  
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileSelect}
                    className="hidden"
                  />

                  <div className="flex items-center gap-3 p-2.5 bg-zinc-800/80 border border-pink-500/40 rounded-2xl shadow-inner">
                    <img
                      src={regAvatar}
                      alt="Profile preview"
                      className="w-14 h-14 rounded-full object-cover ring-2 ring-pink-500 shrink-0 shadow-md"
                    />
                    <div className="flex-1 min-w-0">
                      <button
                        type="button"
                        id="btn-upload-avatar-gallery"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-3.5 py-2 bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white text-xs font-semibold rounded-xl shadow transition-all flex items-center gap-1.5"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Choose Photo from Device Gallery</span>
                      </button>
                      <p className="text-[10px] text-zinc-400 mt-1 truncate">
                        Select picture from phone or PC
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label id="lbl-reg-name" className="block text-xs font-semibold text-zinc-300 mb-1">Full Name</label>
                    <input
                      id="input-reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="e.g. John Doe"
                      className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                      required
                    />
                  </div>
                  <div>
                    <label id="lbl-reg-username" className="block text-xs font-semibold text-zinc-300 mb-1">Username</label>
                    <input
                      id="input-reg-username"
                      type="text"
                      value={regUsername}
                      onChange={(e) => setRegUsername(e.target.value)}
                      placeholder="e.g. john_d"
                      className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label id="lbl-reg-pass" className="block text-xs font-semibold text-zinc-300 mb-1">Account Password</label>
                  <input
                    id="input-reg-pass"
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Create account password"
                    className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                    required
                  />
                </div>

                <div>
                  <label id="lbl-reg-bio" className="block text-xs font-semibold text-zinc-300 mb-1">Bio / Status</label>
                  <input
                    id="input-reg-bio"
                    type="text"
                    value={regBio}
                    onChange={(e) => setRegBio(e.target.value)}
                    placeholder="e.g. Visual artist & Photographer 📸"
                    className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
                  />
                </div>

                <button
                  id="btn-submit-register"
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 mt-3 bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-xs font-extrabold rounded-2xl shadow-xl transition-all flex items-center justify-center gap-2"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>{loading ? 'Registering Account...' : 'Register & Get User ID'}</span>
                </button>
              </form>
            )}

            {/* TAB 2: Sign In */}
            {activeTab === 'login' && (
              <form id="manual-login-form" onSubmit={handleLogin} className="space-y-4 max-w-sm mx-auto py-2">
                <div className="text-center mb-1">
                  <h3 className="text-base font-bold text-white">Sign In to Your Account</h3>
                  <p className="text-xs text-zinc-400">Enter your assigned User ID Number or Username</p>
                </div>

                <div>
                  <label id="lbl-userid" className="block text-xs font-semibold text-zinc-300 mb-1">
                    User ID Number / Username
                  </label>
                  <input
                    id="input-userid"
                    type="text"
                    value={idOrUsername}
                    onChange={(e) => setIdOrUsername(e.target.value)}
                    placeholder="Enter your User ID Number or Username"
                    className="w-full px-4 py-2.5 bg-zinc-800/80 border border-zinc-700 rounded-2xl text-xs text-white focus:outline-none focus:border-pink-500"
                    required
                  />
                </div>

                <div>
                  <label id="lbl-password" className="block text-xs font-semibold text-zinc-300 mb-1">
                    Password
                  </label>
                  <input
                    id="input-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full px-4 py-2.5 bg-zinc-800/80 border border-zinc-700 rounded-2xl text-xs text-white focus:outline-none focus:border-pink-500"
                    required
                  />
                </div>

                <button
                  id="btn-submit-login"
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-xs font-bold rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 mt-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>{loading ? 'Logging in...' : 'Sign In'}</span>
                </button>

                <div className="p-3 bg-zinc-950/80 rounded-xl border border-zinc-800/80 text-[11px] text-zinc-400 space-y-1.5 shadow-inner">
                  <p className="font-semibold text-emerald-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Secure Authentication System</span>
                  </p>
                  <p className="text-zinc-400 leading-relaxed">
                    All account passwords and user IDs are encrypted and saved in the server database.
                  </p>
                </div>
              </form>
            )}
          </div>

          <div className="p-4 bg-zinc-950/60 border-t border-zinc-800 text-center text-[11px] text-zinc-400">
            Accounts and passwords are saved in the database for access across all devices.
          </div>
        </div>

      </div>
    </div>
  );
};
