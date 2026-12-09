'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth, type User as AuthUser } from '@/context/AuthContext';
import { AnimatedCount, PageFrame } from '@/components/MotionPrimitives';
import {
  ArrowLeft,
  User, 
  Mail, 
  Phone, 
  Shield, 
  CheckCircle2, 
  Save, 
  KeyRound, 
  Upload, 
  AlertCircle, 
  Image as ImageIcon, 
  Copy, 
  Check, 
  Fingerprint, 
  Send, 
  RefreshCw,
  Users,
  PencilLine,
} from 'lucide-react';

const MAX_COMBINED_PROFILE_IMAGE_BYTES = 3 * 1024 * 1024;

function getEmbeddedImageBytes(value: string): number {
  if (!value.startsWith('data:image/')) return 0;
  const base64Start = value.indexOf(',');
  if (base64Start < 0) return 0;
  const base64 = value.slice(base64Start + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(base64.length * 3 / 4) - padding);
}

export default function ProfilePage() {
  const { user, updateProfile, changePassword, sendEmailOtp } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('');
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [background, setBackground] = useState('');
  const [backgroundUrlInput, setBackgroundUrlInput] = useState('');
  const [bio, setBio] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [followers, setFollowers] = useState(0);
  const [likes, setLikes] = useState(0);
  const [blockedUsers, setBlockedUsers] = useState<Array<{ uid: string; name: string; avatar: string }>>([]);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passOtp, setPassOtp] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);

  const [copiedUid, setCopiedUid] = useState(false);
  const [infoSuccess, setInfoSuccess] = useState('');
  const [infoError, setInfoError] = useState('');
  const [savingInfo, setSavingInfo] = useState(false);
  const [passSuccess, setPassSuccess] = useState('');
  const [passError, setPassError] = useState('');
  const [submittingPass, setSubmittingPass] = useState(false);

  useEffect(() => {
    document.title = 'Vyrith Studio - Profile';
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      setAvatar(user.avatar || '');
      setBackground(user.background || '');
      setBio(user.bio || '');
    }
  }, [user]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('edit') === '1') {
      setIsEditing(true);
    }
  }, []);

  useEffect(() => {
    if (!user?.uid) return;
    const controller = new AbortController();
    fetch(`/api/community/profile/${encodeURIComponent(user.uid)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load profile statistics.');
        setFollowers(data.profile.followers);
        setLikes(data.profile.likes);
      })
      .catch((error: unknown) => {
        if (!(error instanceof Error) || error.name !== 'AbortError') {
          setInfoError(error instanceof Error ? error.message : 'Could not load profile statistics.');
        }
      });
    return () => controller.abort();
  }, [user?.uid]);

  useEffect(() => {
    if (!isEditing) return;
    fetch('/api/community/blocks', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.success) throw new Error(data.error || 'Could not load blocked accounts.');
        setBlockedUsers(data.blockedUsers);
      })
      .catch((error: unknown) => {
        setInfoError(error instanceof Error ? error.message : 'Could not load blocked accounts.');
      });
  }, [isEditing]);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (otpCountdown > 0) {
      timer = setTimeout(() => setOtpCountdown(otpCountdown - 1), 1000);
    }
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const handleCopyUid = () => {
    if (!user?.uid) return;
    navigator.clipboard.writeText(user.uid);
    setCopiedUid(true);
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.currentTarget.value = '';

    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setInfoError('Choose a JPG, PNG, WebP, or GIF image.');
      return;
    }

    if (file.size > 2.8 * 1024 * 1024) {
      setInfoError('Image size cannot exceed 2.8MB.');
      return;
    }
    if (file.size + getEmbeddedImageBytes(background) > MAX_COMBINED_PROFILE_IMAGE_BYTES) {
      setInfoError('Keep the combined size of your uploaded avatar and cover at or below 3 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setInfoError('Could not read the selected image.');
        return;
      }
      setAvatar(reader.result);
      setInfoError('');
    };
    reader.onerror = () => setInfoError('Could not read the selected image.');
    reader.readAsDataURL(file);
  };

  const handleBackgroundUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.currentTarget.files?.[0];
    e.currentTarget.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setInfoError('Choose a JPG, PNG, WebP, or GIF cover image.');
      return;
    }
    if (file.size > 2.8 * 1024 * 1024) {
      setInfoError('Cover image size cannot exceed 2.8MB.');
      return;
    }
    if (file.size + getEmbeddedImageBytes(avatar) > MAX_COMBINED_PROFILE_IMAGE_BYTES) {
      setInfoError('Keep the combined size of your uploaded avatar and cover at or below 3 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setInfoError('Could not read the selected cover image.');
        return;
      }
      setBackground(reader.result);
      setInfoError('');
    };
    reader.onerror = () => setInfoError('Could not read the selected cover image.');
    reader.readAsDataURL(file);
  };

  const handleApplyUrl = () => {
    const value = avatarUrlInput.trim();
    if (!value) return;
    try {
      const imageUrl = value.startsWith('/') && !value.startsWith('//')
        ? value
        : new URL(value).protocol === 'https:' ? value : '';
      if (!imageUrl) throw new Error('HTTPS is required.');
      setAvatar(imageUrl);
      setInfoError('');
    } catch {
      setInfoError('Enter a valid HTTPS image URL or a site-local path.');
      return;
    }
    setAvatarUrlInput('');
  };

  const handleApplyBackgroundUrl = () => {
    const value = backgroundUrlInput.trim();
    if (!value) return;
    try {
      const imageUrl = value.startsWith('/') && !value.startsWith('//')
        ? value
        : new URL(value).protocol === 'https:' ? value : '';
      if (!imageUrl) throw new Error('HTTPS is required.');
      setBackground(imageUrl);
      setInfoError('');
      setBackgroundUrlInput('');
    } catch {
      setInfoError('Enter a valid HTTPS image URL or a site-local path for the cover.');
    }
  };

  const clearEditQuery = () => {
    const query = new URLSearchParams(window.location.search);
    const hasEditQuery = query.get('edit') === '1';
    if (hasEditQuery) query.delete('edit');
    const serializedQuery = query.toString();
    const editorHash = ['#profile-details', '#account-security', '#blocked-accounts'].includes(window.location.hash)
      ? ''
      : window.location.hash;
    if (!hasEditQuery && editorHash === window.location.hash) return;
    const nextUrl = `${window.location.pathname}${serializedQuery ? `?${serializedQuery}` : ''}${editorHash}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setInfoError('');
    setInfoSuccess('');
    if (savingInfo) return;

    if (!name.trim() || !phone.trim()) {
      setInfoError('Please fill in your name and phone number.');
      return;
    }
    if (!/^[+()\d .-]{5,32}$/.test(phone.trim())) {
      setInfoError('Enter a valid phone number (5–32 characters).');
      return;
    }

    setSavingInfo(true);
    const profileUpdates: Partial<AuthUser> = {
      name: name.trim(),
      phone: phone.trim(),
      bio: bio.trim(),
    };
    if (avatar !== (user?.avatar || '')) profileUpdates.avatar = avatar;
    if (background !== (user?.background || '')) profileUpdates.background = background;
    const result = await updateProfile(profileUpdates);
    setSavingInfo(false);
    if (!result.success) {
      setInfoError(result.error || 'Could not update your profile.');
      return;
    }
    setInfoSuccess('Profile information updated successfully.');
    setIsEditing(false);
    clearEditQuery();
    setTimeout(() => setInfoSuccess(''), 4000);
  };

  const handleUnblock = async (uid: string) => {
    try {
      const response = await fetch(`/api/community/profile/${encodeURIComponent(uid)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'unblock' }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Could not unblock this account.');
      setBlockedUsers((current) => current.filter((entry) => entry.uid !== uid));
    } catch (error) {
      setInfoError(error instanceof Error ? error.message : 'Could not unblock this account.');
    }
  };

  const cancelEditing = () => {
    setName(user?.name || '');
    setPhone(user?.phone || '');
    setAvatar(user?.avatar || '');
    setAvatarUrlInput('');
    setBackground(user?.background || '');
    setBackgroundUrlInput('');
    setBio(user?.bio || '');
    setInfoError('');
    setIsEditing(false);
    clearEditQuery();
  };

  const handleRequestPassOtp = async () => {
    if (!user?.email || otpCountdown > 0) return;

    setPassError('');
    setPassSuccess('');
    setSendingOtp(true);

    const res = await sendEmailOtp(user.email, user.name, 'change_password');
    setSendingOtp(false);

    if (res.success) {
      setOtpCountdown(60);
      setPassSuccess('6-digit OTP code has been sent to your email.');
    } else {
      setPassError(res.error || 'Failed to dispatch OTP.');
    }
  };

  const handleChangePass = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError('');
    setPassSuccess('');

    if (!oldPassword || !newPassword || !confirmPassword) {
      setPassError('Please fill in all password fields.');
      return;
    }

    if (newPassword.length < 12 || newPassword.length > 128) {
      setPassError('New password must be between 12 and 128 characters.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassError('Confirm password does not match.');
      return;
    }

    if (!passOtp.trim() || passOtp.trim().length !== 6) {
      setPassError('Please enter the 6-digit OTP code.');
      return;
    }

    setSubmittingPass(true);
    const res = await changePassword(oldPassword, newPassword, passOtp.trim());
    setSubmittingPass(false);

    if (res.success) {
      setPassSuccess('Password changed successfully.');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPassOtp('');
      setTimeout(() => setPassSuccess(''), 4000);
    } else {
      setPassError(res.error || 'Failed to change password.');
    }
  };

  const hasProfileChanges = Boolean(user && (
    name !== user.name
    || phone !== (user.phone || '')
    || avatar !== (user.avatar || '')
    || background !== (user.background || '')
    || bio !== (user.bio || '')
  ));

  useEffect(() => {
    if (!isEditing || !hasProfileChanges) return;

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [hasProfileChanges, isEditing]);

  return (
    <ProtectedRoute>
      <PageFrame className={`studio-reference studio-profile-page profile-page mx-auto w-full max-w-5xl space-y-7 px-4 py-8 sm:px-6 sm:py-12 ${isEditing ? 'profile-edit-mode' : ''}`}>
        {infoSuccess && !isEditing && <div role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-300">{infoSuccess}</div>}
        {!isEditing && user && (
          <section className="studio-profile-card overflow-hidden rounded-[2rem] border border-white/10 bg-[#111827]/90 shadow-2xl">
            <div
              className="studio-profile-cover relative h-44 bg-gradient-to-br from-blue-600/50 via-[#18253a] to-indigo-600/40 sm:h-64"
              style={background ? { backgroundImage: `linear-gradient(90deg,rgba(9,13,22,.4),rgba(9,13,22,.05)),url("${background.replace(/["\\]/g, '')}")`, backgroundPosition: 'center', backgroundSize: 'cover' } : undefined}
            >
              <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#111827] to-transparent" />
            </div>
            <div className="studio-profile-header relative -mt-14 flex flex-col gap-5 px-5 pb-6 sm:-mt-16 sm:flex-row sm:items-end sm:px-9">
              <img src={avatar || '/icons/avatar-founder.jpg'} alt="" className="h-28 w-28 rounded-[1.7rem] border-4 border-[#111827] bg-[#090D16] object-cover shadow-xl sm:h-36 sm:w-36" />
              <div className="min-w-0 flex-1 pb-1">
                <div className="flex items-center gap-2"><h1 className="text-2xl font-bold text-white sm:text-3xl">{user.name}</h1><Shield className="h-4 w-4 text-blue-300" /></div>
                <p className="mt-1 font-mono text-xs text-slate-400">{user.uid}</p>
                <p className="mt-3 line-clamp-2 whitespace-pre-wrap text-sm text-slate-300">{bio || 'Add a short introduction to your profile.'}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/profile/${encodeURIComponent(user.uid)}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10"><Users className="h-4 w-4" /> View public profile</Link>
                <button type="button" onClick={() => setIsEditing(true)} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"><PencilLine className="h-4 w-4" /> Edit profile</button>
              </div>
            </div>
            <div className="studio-profile-stats grid grid-cols-2 gap-3 border-t border-white/[0.08] px-5 py-4 sm:px-9">
              <div className="rounded-xl bg-white/[0.035] px-4 py-3"><p className="text-lg font-bold text-white"><AnimatedCount value={followers} /></p><p className="text-xs text-slate-400">Followers</p></div>
              <div className="rounded-xl bg-white/[0.035] px-4 py-3"><p className="text-lg font-bold text-white"><AnimatedCount value={likes} /></p><p className="text-xs text-slate-400">Likes</p></div>
            </div>
            <div className="border-t border-white/[0.08] p-5 sm:px-9">
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-6 text-center">
                <p className="font-semibold text-white">Your community space</p>
                <p className="mt-1 text-sm text-slate-400">Your approved forum posts and project showcases appear on your public profile.</p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Link href="/forum" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"><Users className="h-3.5 w-3.5" /> Visit the forum</Link>
                  <Link href={`/profile/${encodeURIComponent(user.uid)}`} className="inline-flex min-h-10 items-center justify-center rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.05] hover:text-white">View your profile</Link>
                </div>
              </div>
            </div>
          </section>
        )}

      {isEditing && <div className="profile-edit-heading">
        <div>
          <button type="button" onClick={cancelEditing} className="profile-edit-back"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Profile</button>
          <h1>Edit profile</h1>
          <p>Update how you appear on Vyrith Studio. The preview updates as you type.</p>
        </div>
      </div>}

      {isEditing && <nav aria-label="Profile editor sections" className="flex flex-wrap gap-2">
        <a href="#profile-details" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-blue-400/20 bg-blue-500/10 px-3.5 py-2 text-xs font-semibold text-blue-200 transition-colors hover:bg-blue-500/15"><Users className="h-3.5 w-3.5" /> Public profile</a>
        <a href="#account-security" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white"><KeyRound className="h-3.5 w-3.5" /> Account security</a>
        {blockedUsers.length > 0 && <a href="#blocked-accounts" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-slate-300 transition-colors hover:bg-white/[0.07] hover:text-white"><Shield className="h-3.5 w-3.5" /> Blocked accounts</a>}
      </nav>}
        
        {/* Profile Info */}
      <div className={isEditing ? 'profile-editor-layout' : ''}>
      <div id="profile-details" className={`${isEditing ? 'block profile-editor-form' : 'hidden'} scroll-mt-28 space-y-8 rounded-3xl border border-white/10 bg-[#121826]/70 p-6 backdrop-blur-xl sm:p-10`}>
          
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 border-b border-white/[0.08] pb-6 text-center sm:text-left">
            <div className="relative group shrink-0">
              <img
                src={avatar || user?.avatar || '/icons/avatar-founder.jpg'}
                alt={user?.name}
                className="w-24 h-24 rounded-2xl object-cover border-2 border-blue-500/50 shadow-md bg-[#090D16]"
                onError={(e) => {
                  e.currentTarget.src = '/icons/avatar-founder.jpg';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Upload a profile picture"
                className="absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-2xl bg-black/60 text-[11px] text-white opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100"
              >
                <Upload className="w-4 h-4" />
                <span>Upload</span>
              </button>
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h1 className="text-xl sm:text-2xl font-bold text-white">{user?.name}</h1>
                
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-blue-500/30 bg-[#090D16] shadow-[0_0_15px_-3px_rgba(59,130,246,0.3)]">
                  <Fingerprint className="w-4 h-4 text-blue-400 shrink-0" />
                  <span className="text-xs font-mono font-bold text-blue-300 tracking-wider">
                    {user?.uid || 'VYR-0000-0000'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="ml-1 text-[#94A3B8] hover:text-white transition-colors"
                    title="Copy UID"
                  >
                    {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <p className="text-xs text-[#94A3B8] font-mono">{user?.email}</p>
              
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/30 text-[10px] font-mono">
                  <Shield className="w-3 h-3" />
                  <span>
                    {user?.role === 'FOUNDER'
                      ? 'Executive Founder'
                      : user?.role === 'ADMIN'
                        ? 'Studio Administrator'
                        : 'Vyrith Certified Developer'}
                  </span>
                </span>
                {user?.role === 'FOUNDER' && (
                  <span className="text-[10px] text-amber-400/90 font-mono">
                    * Your avatar syncs globally with About Us page
                  </span>
                )}
              </div>
            </div>
          </div>

          {infoSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{infoSuccess}</span>
            </div>
          )}

          {infoError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{infoError}</span>
            </div>
          )}

          <form id="profile-edit-form" onSubmit={handleSaveProfile} className="space-y-6">
            <div className="flex items-start gap-3 rounded-2xl border border-blue-400/15 bg-gradient-to-r from-blue-500/[0.08] via-indigo-500/[0.05] to-transparent p-4 sm:p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-300/15 bg-blue-400/10 text-blue-200"><Users className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-white">Your public profile</h2>
                <p className="mt-1 text-xs leading-5 text-slate-400">Choose how you appear to other members. Your email address and phone number stay private.</p>
              </div>
              <span className="hidden shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400 sm:inline-flex">Profile details</span>
            </div>

            <div className="space-y-3">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] block font-mono">
                Profile images
              </label>
              
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleFileUpload}
                className="hidden"
              />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleBackgroundUpload}
                className="hidden"
                id="profile-background-upload"
              />

              <div>
                <div className="mb-2 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Profile cover</p>
                    <p className="mt-1 text-xs text-slate-500">A wide image behind your avatar personalizes your public profile.</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-blue-400/15 bg-blue-400/[0.06] px-2.5 py-1 text-[10px] font-medium text-blue-200">Public</span>
                </div>
                <div
                  className="relative flex h-36 items-end rounded-2xl border border-white/10 bg-gradient-to-br from-blue-600/40 via-[#18253a] to-indigo-600/40 bg-cover bg-center p-3"
                  style={background ? { backgroundImage: `linear-gradient(90deg,rgba(9,13,22,.35),rgba(9,13,22,.05)),url("${background.replace(/["\\]/g, '')}")` } : undefined}
                >
                  <button type="button" onClick={() => document.getElementById('profile-background-upload')?.click()} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-black/60"><Upload className="h-4 w-4" /> {background ? 'Change cover image' : 'Add cover image'}</button>
                  {background && <button type="button" onClick={() => setBackground('')} className="ml-2 rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white hover:bg-black/60">Remove</button>}
                </div>
                <p className="mt-2 text-[11px] text-slate-500">JPG, PNG, WebP, or GIF up to 2.8 MB, or use a secure image URL.</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <div className="relative min-w-0 flex-1">
                    <ImageIcon className="absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]" />
                    <input
                      type="text"
                      placeholder="Paste an HTTPS cover image URL..."
                      maxLength={2048}
                      aria-label="Profile cover image URL"
                      autoComplete="off"
                      value={backgroundUrlInput}
                      onChange={(event) => setBackgroundUrlInput(event.target.value)}
                      onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); handleApplyBackgroundUrl(); } }}
                      className="w-full rounded-xl border border-white/10 bg-[#090D16] py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <button type="button" onClick={handleApplyBackgroundUrl} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/10">
                    <ImageIcon className="h-3.5 w-3.5 text-blue-300" /> Use cover URL
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-white/10 hover:border-white/20 bg-white/5 text-xs text-white transition-all shrink-0"
                >
                  <Upload className="w-4 h-4 text-blue-400" />
                  <span>Upload from device</span>
                </button>

                <div className="w-full flex items-center gap-2">
                  <div className="relative flex-1">
                    <ImageIcon className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
                    <input
                      type="text"
                      placeholder="Paste an HTTPS avatar image URL..."
                      maxLength={2048}
                      aria-label="Profile avatar image URL"
                      autoComplete="off"
                      value={avatarUrlInput}
                      onChange={(e) => setAvatarUrlInput(e.target.value)}
                      onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); handleApplyUrl(); } }}
                      className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyUrl}
                    className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white font-medium"
                  >
                    Use avatar URL
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-slate-500">Profile photos: JPG, PNG, WebP, or GIF up to 2.8 MB.</p>
              <p className="text-[11px] text-slate-500">To upload both images, their combined file size must be at or below 3 MB.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2 block font-mono">
                  Display name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">This name appears on your public profile and community activity.</p>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2 block font-mono">About you</label>
                <textarea
                  maxLength={500}
                  rows={4}
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  placeholder="Share a little about yourself, your interests, or what you build..."
                  className="w-full resize-y rounded-xl border border-white/10 bg-[#090D16] px-4 py-3 text-sm leading-6 text-white outline-none transition-colors placeholder:text-slate-500 focus:border-blue-500"
                />
                <p className="mt-1 flex justify-between gap-3 text-[11px] text-slate-500"><span>This short introduction appears on your public profile.</span><span className="shrink-0">{bio.length}/500</span></p>
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2 block font-mono">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    required
                    maxLength={32}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">Kept private and never shown on your public profile.</p>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8] mb-2 block font-mono">
                Verified Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3.5" />
                <input
                  type="email"
                  disabled
                  value={user?.email || ''}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#090D16]/50 border border-white/5 text-xs text-[#94A3B8] cursor-not-allowed font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingInfo}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-[0_0_20px_-3px_rgba(59,130,246,0.4)] transition-all"
              >
                {savingInfo ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingInfo ? 'Saving...' : 'Save Profile Changes'}</span>
              </button>
            </div>
          </form>
        </div>
        {isEditing && user && <aside className="profile-edit-preview">
          <p className="profile-edit-preview-label">Preview</p>
          <div
            className="profile-edit-preview-cover"
            style={background ? { backgroundImage: `linear-gradient(90deg,rgba(9,13,22,.35),rgba(9,13,22,.05)),url("${background.replace(/["\\]/g, '')}")` } : undefined}
          />
          <img
            className="profile-edit-preview-avatar"
            src={avatar || '/icons/avatar-founder.jpg'}
            alt=""
            onError={(event) => { event.currentTarget.src = '/icons/avatar-founder.jpg'; }}
          />
          <div className="profile-edit-preview-copy">
            <h2>{name || user.name}</h2>
            <code>{user.uid}</code>
            <p>{bio || 'This member has not added a bio yet.'}</p>
          </div>
          <div className="profile-edit-preview-stats">
            <div><b>{followers.toLocaleString()}</b><span>Followers</span></div>
            <div><b>{likes.toLocaleString()}</b><span>Likes</span></div>
          </div>
        </aside>}
        </div>

        {isEditing && user && blockedUsers.length > 0 && (
          <section id="blocked-accounts" className="scroll-mt-28 rounded-3xl border border-white/10 bg-[#121826]/70 p-6 sm:p-8">
            <h2 className="text-base font-bold text-white">Blocked accounts</h2>
            <p className="mt-1 text-xs text-slate-400">People you unblock can see your profile and interact with you again.</p>
            <div className="mt-4 space-y-2">
              {blockedUsers.map((blockedUser) => (
                <div key={blockedUser.uid} className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <img src={blockedUser.avatar} alt="" className="h-10 w-10 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{blockedUser.name}</p><p className="font-mono text-[11px] text-slate-500">{blockedUser.uid}</p></div>
                  <button type="button" onClick={() => void handleUnblock(blockedUser.uid)} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/5">Unblock</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {isEditing && user?.role === 'ADMIN' ? (
          <div id="account-security" className="scroll-mt-28 border border-amber-500/20 bg-[#121826]/70 backdrop-blur-xl p-6 sm:p-10 rounded-3xl">
            <h2 className="text-base sm:text-lg font-bold text-white">Administrator Password</h2>
            <p className="mt-2 text-xs text-[#94A3B8]">
              This virtual account has no email inbox. Change its password by updating the ADMIN_PASSWORD secret in your deployment environment.
            </p>
          </div>
        ) : isEditing ? (
        /* Change Password with OTP */
        <div id="account-security" className="scroll-mt-28 border border-white/10 bg-[#121826]/70 backdrop-blur-xl p-6 sm:p-10 rounded-3xl space-y-6">
          <div className="flex items-center gap-3 border-b border-white/[0.08] pb-4">
            <KeyRound className="w-5 h-5 text-blue-400" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Security Passcode (Email OTP Required)</h2>
              <p className="text-xs text-[#94A3B8]">Two-factor verification via email is required to update your security passcode</p>
            </div>
          </div>

          {passSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{passSuccess}</span>
            </div>
          )}

          {passError && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{passError}</span>
            </div>
          )}

          <form onSubmit={handleChangePass} className="space-y-4">
            <div>
              <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5">
                Current Password *
              </label>
              <input
                type="password"
                required
                maxLength={256}
                autoComplete="current-password"
                placeholder="••••••••"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5">
                  New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={12}
                  maxLength={128}
                  autoComplete="new-password"
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* OTP Section */}
            <div className="pt-2">
              <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5">
                Email Verification Code (OTP) *
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={passOtp}
                  onChange={(e) => setPassOtp(e.target.value.replace(/\D/g, ''))}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-sm font-mono tracking-widest text-center text-white focus:outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={handleRequestPassOtp}
                  disabled={otpCountdown > 0 || sendingOtp}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wider flex items-center gap-1.5 shrink-0 transition-all ${
                    otpCountdown > 0 
                      ? 'bg-white/5 border border-white/10 text-[#94A3B8] cursor-not-allowed'
                      : 'bg-blue-600/20 border border-blue-500/40 text-blue-400 hover:bg-blue-600 hover:text-white'
                  }`}
                >
                  {sendingOtp ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {otpCountdown > 0 ? `${otpCountdown}s` : 'Get OTP'}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={submittingPass}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl border border-blue-500/30 bg-blue-600/15 hover:bg-blue-600 text-blue-400 hover:text-white font-semibold text-xs transition-all disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                <span>{submittingPass ? 'Verifying...' : 'Verify OTP & Update Passcode'}</span>
              </button>
            </div>
          </form>
        </div>
        ) : null}

        {isEditing && hasProfileChanges && <div className="profile-edit-savebar" role="region" aria-label="Unsaved profile changes">
          <span><i aria-hidden="true" /> Unsaved changes</span>
          <button type="button" onClick={cancelEditing}>Discard</button>
          <button type="submit" form="profile-edit-form" disabled={savingInfo}>{savingInfo ? 'Saving...' : 'Save changes'}</button>
        </div>}
        </PageFrame>
    </ProtectedRoute>
  );
}
