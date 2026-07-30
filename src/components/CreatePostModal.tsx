import React, { useState } from 'react';
import { User, Post } from '../types';
import { createPost } from '../services/api';
import { X, Image as ImageIcon, Video as VideoIcon, Sparkles, MapPin, UploadCloud, Film } from 'lucide-react';

interface CreatePostModalProps {
  currentUser: User;
  onClose: () => void;
  onPostCreated: (post: Post) => void;
}

const FILTERS = [
  { name: 'Normal', class: '' },
  { name: 'Clarendon', class: 'contrast-125 brightness-105 saturate-125' },
  { name: 'Juno', class: 'saturate-150 contrast-110 hue-rotate-15' },
  { name: 'Ludwig', class: 'saturate-125 contrast-105 brightness-95' },
  { name: 'Moon', class: 'grayscale contrast-125' },
  { name: 'Crema', class: 'sepia-20 brightness-110 saturate-90' },
];

const SAMPLE_VIDEOS = [
  { name: 'Ocean Beach Waves', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4' },
  { name: 'Cinematic Nature', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4' },
  { name: 'City Night Lights', url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4' },
];

function compressImageFile(file: File, maxWidth = 1000, maxHeight = 1000, quality = 0.8): Promise<string> {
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
      img.onerror = () => resolve(e.target?.result as string || '');
      img.src = e.target?.result as string;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

export const CreatePostModal: React.FC<CreatePostModalProps> = ({ currentUser, onClose, onPostCreated }) => {
  const [mediaType, setMediaType] = useState<'image' | 'video'>('image');
  const [imageUrl, setImageUrl] = useState('https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&q=80&w=1000');
  const [videoUrl, setVideoUrl] = useState('');
  
  const [caption, setCaption] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('Normal');
  const [location, setLocation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sampleImages = [
    'https://images.unsplash.com/photo-1518005020951-eccb494ad742?auto=format&fit=crop&q=80&w=1000',
    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&q=80&w=1000',
    'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&q=80&w=1000',
    'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&q=80&w=1000',
  ];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    if (isVideo) {
      setMediaType('video');
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setVideoUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      setMediaType('image');
      compressImageFile(file).then((compressed) => {
        setImageUrl(compressed);
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mediaType === 'image' && !imageUrl) {
      setError('Please upload or select an image');
      return;
    }
    if (mediaType === 'video' && !videoUrl) {
      setError('Please upload or select a video');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const post = await createPost({
        userId: currentUser.id,
        imageUrl: mediaType === 'image' ? imageUrl : '',
        videoUrl: mediaType === 'video' ? videoUrl : '',
        mediaType,
        caption,
        filter: selectedFilter,
        location,
      });
      onPostCreated(post);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create post');
    } finally {
      setLoading(false);
    }
  };

  const currentFilterObj = FILTERS.find(f => f.name === selectedFilter);

  return (
    <div id="create-post-overlay" className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      <div id="create-post-container" className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden text-zinc-100 my-8">
        
        {/* Header */}
        <div id="create-post-header" className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/80">
          <div className="flex items-center gap-2 text-pink-400 font-bold text-sm">
            <Sparkles className="w-4 h-4" />
            <span>Create Public Photo & Video Post</span>
          </div>
          <button
            id="btn-close-create-post"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form id="create-post-form" onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div id="create-post-error" className="p-3 bg-red-950/50 border border-red-800 text-red-200 text-xs rounded-xl text-center">
              {error}
            </div>
          )}

          {/* Media Type Switcher: Photo or Video */}
          <div className="flex items-center gap-3 p-1 bg-zinc-950 rounded-xl border border-zinc-800">
            <button
              type="button"
              onClick={() => setMediaType('image')}
              className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                mediaType === 'image'
                  ? 'bg-pink-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Photo Upload</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMediaType('video');
                if (!videoUrl) setVideoUrl(SAMPLE_VIDEOS[0].url);
              }}
              className={`flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-2 transition-all ${
                mediaType === 'video'
                  ? 'bg-purple-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <VideoIcon className="w-4 h-4" />
              <span>Video Clip Upload</span>
            </button>
          </div>

          {/* Media Preview Box */}
          <div className="space-y-3">
            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center group">
              {mediaType === 'image' ? (
                <img
                  src={imageUrl}
                  alt="Preview"
                  className={`w-full h-full object-cover transition-all ${currentFilterObj?.class || ''}`}
                />
              ) : (
                <video
                  src={videoUrl}
                  controls
                  className="w-full h-full object-contain bg-black"
                />
              )}

              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3">
                <label className="cursor-pointer px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow">
                  <UploadCloud className="w-4 h-4" />
                  <span>Choose File from Device</span>
                  <input
                    type="file"
                    accept={mediaType === 'image' ? 'image/*' : 'video/*'}
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Presets */}
            {mediaType === 'image' ? (
              <div className="flex items-center gap-2 text-xs text-zinc-400 overflow-x-auto pb-1">
                <span className="shrink-0 text-zinc-500 font-medium">Sample Photos:</span>
                {sampleImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setImageUrl(img)}
                    className={`shrink-0 w-8 h-8 rounded-lg overflow-hidden border-2 transition-all ${
                      imageUrl === img ? 'border-pink-500 scale-105' : 'border-zinc-700 hover:border-zinc-500'
                    }`}
                  >
                    <img src={img} alt={`Preset ${idx}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-zinc-400 overflow-x-auto pb-1">
                <span className="shrink-0 text-zinc-500 font-medium">Sample HD Videos:</span>
                {SAMPLE_VIDEOS.map((v, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setVideoUrl(v.url)}
                    className={`shrink-0 px-2.5 py-1 bg-zinc-800 border rounded-lg text-[11px] font-semibold flex items-center gap-1 transition-all ${
                      videoUrl === v.url ? 'border-purple-500 text-purple-300' : 'border-zinc-700 text-zinc-400'
                    }`}
                  >
                    <Film className="w-3 h-3 text-purple-400" />
                    <span>{v.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Filter Bar (for photos) */}
          {mediaType === 'image' && (
            <div>
              <label id="lbl-filter" className="block text-xs font-semibold text-zinc-300 mb-2">
                Select Filter Style
              </label>
              <div className="grid grid-cols-6 gap-2">
                {FILTERS.map((f) => (
                  <button
                    key={f.name}
                    type="button"
                    onClick={() => setSelectedFilter(f.name)}
                    className={`py-2 px-1 rounded-xl border text-[11px] font-medium text-center transition-all ${
                      selectedFilter === f.name
                        ? 'bg-pink-500/20 border-pink-500 text-pink-300 shadow'
                        : 'bg-zinc-800/80 border-zinc-700 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Caption */}
          <div>
            <label id="lbl-caption" className="block text-xs font-semibold text-zinc-300 mb-1">
              Caption & Hashtags
            </label>
            <textarea
              id="input-caption"
              rows={3}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a caption... #TalkVerse #Video #Vibes"
              className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          {/* Location */}
          <div>
            <label id="lbl-location" className="block text-xs font-semibold text-zinc-300 mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-pink-400" />
              <span>Location Tag (Optional)</span>
            </label>
            <input
              id="input-location"
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g. New York, Tokyo, Sunset Beach"
              className="w-full px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-pink-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-zinc-800">
            <button
              id="btn-cancel-post"
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white transition-all"
            >
              Cancel
            </button>
            <button
              id="btn-submit-post"
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 hover:from-pink-500 hover:to-indigo-500 text-white text-xs font-semibold rounded-xl shadow-lg transition-all"
            >
              {loading ? 'Publishing...' : `Share Public ${mediaType === 'video' ? 'Video' : 'Photo'}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
