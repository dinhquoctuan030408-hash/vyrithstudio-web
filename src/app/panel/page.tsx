'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { STUDIO_CONFIG, UpcomingProject, AppProjectStatus, ProjectAttachment, AppItem, FeedbackThread, AboutUsContent, DEFAULT_ABOUT_US_CONTENT, DashboardContent, DashboardAchievement, DEFAULT_DASHBOARD_CONTENT, getAppDocumentation } from '@/data/config';
import { 
  fetchAndSyncCloudData,
  fetchFeedbackThreads,
  fetchAboutUsContent,
  saveAboutUsContent,
  saveLiveProjects, 
  saveLiveApps, 
  fetchDashboardContent,
  saveDashboardContent,
  saveFeedbackThreads, 
  replyFeedbackMessage 
} from '@/data/projectManager';
import StudioIcon from '@/components/StudioIcon';
import StatusBadge from '@/components/StatusBadge';
import DocumentationExplorer from '@/components/DocumentationExplorer';
import VisibilityField from '@/components/VisibilityField';
import DataSyncHUD, { SyncStatusState } from '@/components/DataSyncHUD';
import ForumModerationPanel from '@/components/ForumModerationPanel';
import { 
  LayoutDashboard, 
  Plus, 
  Edit, 
  Trash2, 
  Save, 
  X, 
  Upload, 
  Image as ImageIcon, 
  FileText, 
  Eye, 
  Layers, 
  Cpu, 
  MessageSquare, 
  Pin, 
  Send, 
  Tag as TagIcon,
  ToggleLeft,
  ToggleRight,
  Download,
  Info,
  ArrowRight,
  LoaderCircle,
  Code2,
  FolderKanban,
  Search,
  ShieldCheck
} from 'lucide-react';

export default function FounderPanelPage() {
  const { user, isAuthenticated, isAuthLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'dashboard' | 'projects' | 'apps' | 'forum' | 'feedback' | 'about'>('dashboard');
  const [editorSubTab, setEditorSubTab] = useState<'general' | 'docs' | 'media' | 'tags'>('general');
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [catalogSearch, setCatalogSearch] = useState('');
  const commandInputRef = useRef<HTMLInputElement>(null);

  const [syncStatus, setSyncStatus] = useState<SyncStatusState>({
    isOpen: false,
    dataType: '',
    stageText: '',
    progress: 0,
    isComplete: false,
    isError: false,
  });

  // Projects State
  const [projects, setProjects] = useState<UpcomingProject[]>([]);
  const [editingProj, setEditingProj] = useState<UpcomingProject | null>(null);
  const [isCreatingProj, setIsCreatingProj] = useState(false);
  const [projTagInput, setProjTagInput] = useState('');
  const [techStackInput, setTechStackInput] = useState('');
  
  const iconInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  // Apps State
  const [apps, setApps] = useState<AppItem[]>([]);
  const [editingApp, setEditingApp] = useState<AppItem | null>(null);
  const [isCreatingApp, setIsCreatingApp] = useState(false);
  const [appTagInput, setAppTagInput] = useState('');
  const appIconInputRef = useRef<HTMLInputElement>(null);

  // Feedback State
  const [threads, setThreads] = useState<FeedbackThread[]>([]);
  const [selectedThreadUser, setSelectedThreadUser] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'needs-reply' | 'pinned'>('all');
  const [feedbackError, setFeedbackError] = useState('');
  const [feedbackBusy, setFeedbackBusy] = useState(false);
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  const [feedbackLoaded, setFeedbackLoaded] = useState(false);
  const [aboutContent, setAboutContent] = useState<AboutUsContent>(DEFAULT_ABOUT_US_CONTENT);
  const [aboutSaving, setAboutSaving] = useState(false);
  const [aboutSaveMessage, setAboutSaveMessage] = useState('');
  const [dashboardContent, setDashboardContent] = useState<DashboardContent>(DEFAULT_DASHBOARD_CONTENT);
  const [dashboardSaving, setDashboardSaving] = useState(false);
  const [dashboardSaveMessage, setDashboardSaveMessage] = useState('');
  const [dashboardPreview, setDashboardPreview] = useState(false);

  const isFounder = user?.role === 'FOUNDER'
    || user?.role === 'ADMIN'
    || user?.email?.toLowerCase() === STUDIO_CONFIG.founderAuth.email.toLowerCase();

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
      } else if (event.key === 'Escape') {
        setCommandOpen(false);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    if (commandOpen) commandInputRef.current?.focus();
    else setCommandQuery('');
  }, [commandOpen]);

  useEffect(() => {
    document.title = user?.role === 'ADMIN' ? 'Vyrith Studio - Admin Panel' : 'Vyrith Studio - Founder Panel';
    if (isAuthLoading) return;
    if (!isAuthenticated) {
      router.push('/login?redirect=/panel');
      return;
    }
    if (!isFounder) {
      router.push('/dashboard');
      return;
    }

    Promise.all([fetchAndSyncCloudData(false), fetchAboutUsContent(), fetchDashboardContent()]).then(([data, aboutUs, dashboard]) => {
      setProjects(data.projects);
      setApps(data.apps);
      setAboutContent(aboutUs);
      setDashboardContent(dashboard);
    });
  }, [isAuthLoading, isAuthenticated, isFounder, router]);

  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    if (requestedTab === 'dashboard' || requestedTab === 'projects' || requestedTab === 'apps' || requestedTab === 'forum' || requestedTab === 'feedback' || requestedTab === 'about') {
      setActiveTab(requestedTab);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== 'feedback' || feedbackLoaded) return;
    const controller = new AbortController();
    setFeedbackLoading(true);
    setFeedbackError('');
    fetchFeedbackThreads(controller.signal)
      .then((nextThreads) => {
        if (controller.signal.aborted) return;
        setThreads(nextThreads);
        setSelectedThreadUser((current) => current || nextThreads[0]?.userId || null);
        setFeedbackLoaded(true);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setFeedbackError(error instanceof Error ? error.message : 'Could not load feedback conversations.');
      })
      .finally(() => { if (!controller.signal.aborted) setFeedbackLoading(false); });
    return () => controller.abort();
  }, [activeTab, feedbackLoaded]);

  if (isAuthLoading || !isAuthenticated || !isFounder) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  // ================= PROJECTS HANDLERS =================
  const handleOpenCreateProj = () => {
    setIsCreatingProj(true);
    setEditorSubTab('general');
    setProjTagInput('');
    setTechStackInput('Luau');
    setEditingProj({
      id: 'proj-' + Date.now().toString(36),
      visibility: 'everyone',
      name: '',
      tagline: 'Roblox Experience',
      status: 'In Development',
      progress: 50,
      icon: '/icons/prj1.png',
      techStack: ['Luau'],
      tags: ['Experience'],
      projectUrl: '',
      overview: '',
      detailedDocs: '## Architecture Specifications\n- Modular OOP state architecture.\n- Custom low-latency UDP replication.\n\n### Milestones\n- [x] Phase 1 Core Alpha\n- [ ] Phase 2 Production Loop\n\n```luau\nprint("Vyrith Studio Systems Online")\n```\n\n$$E = mc^2 \\quad \\sum_{i=1}^n x_i$$',
      galleryImages: [],
      attachments: []
    });
  };

  const handleOpenEditProj = (proj: UpcomingProject) => {
    setIsCreatingProj(false);
    setEditorSubTab('general');
    setProjTagInput('');
    setTechStackInput(proj.techStack?.join(', ') || 'Luau');
    setEditingProj({
      ...proj,
      visibility: proj.visibility || 'everyone',
      tags: proj.tags || [],
      techStack: proj.techStack || ['Luau'],
      galleryImages: proj.galleryImages || [],
      attachments: proj.attachments || []
    });
  };

  const handleAddProjTag = () => {
    if (!projTagInput.trim() || !editingProj) return;
    const curTags = editingProj.tags || [];
    if (!curTags.includes(projTagInput.trim())) {
      setEditingProj({ ...editingProj, tags: [...curTags, projTagInput.trim()] });
    }
    setProjTagInput('');
  };

  const handleRemoveProjTag = (tag: string) => {
    if (!editingProj) return;
    const curTags = editingProj.tags || [];
    setEditingProj({ ...editingProj, tags: curTags.filter(t => t !== tag) });
  };

  const handleUploadProjIcon = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProj) return;
    if (!file.type.startsWith('image/') || file.size > 512 * 1024) {
      alert('Project icons must be images no larger than 512 KB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setEditingProj((prev) => prev ? { ...prev, icon: reader.result as string } : prev);
    reader.onerror = () => alert('Could not read the selected project icon.');
    reader.readAsDataURL(file);
  };

  const handleUploadGallery = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !editingProj) return;
    const selectedFiles = Array.from(files);
    if ((editingProj.galleryImages?.length || 0) + selectedFiles.length > 5) {
      alert('A project can have at most 5 gallery images.');
      e.target.value = '';
      return;
    }
    if (selectedFiles.some(file => !file.type.startsWith('image/') || file.size > 512 * 1024)) {
      alert('Gallery images must be images no larger than 512 KB each.');
      e.target.value = '';
      return;
    }
    selectedFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        setEditingProj((prev: UpcomingProject | null) => prev ? {
          ...prev,
          galleryImages: [...(prev.galleryImages || []), reader.result as string]
        } : prev);
      };
      reader.onerror = () => alert(`Could not read ${file.name}.`);
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleUploadAttachment = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !editingProj) return;
    const selectedFiles = Array.from(files);
    if ((editingProj.attachments?.length || 0) + selectedFiles.length > 10) {
      alert('A project can have at most 10 attached files.');
      e.target.value = '';
      return;
    }
    if (selectedFiles.some(file => file.size > 1024 * 1024)) {
      alert('Attached files must be no larger than 1 MB each. Use an external download URL for larger files.');
      e.target.value = '';
      return;
    }
    selectedFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        const newAtt: ProjectAttachment = {
          name: file.name,
          url: reader.result as string,
          size: formatFileSize(file.size),
          type: file.type || 'file'
        };
        setEditingProj((prev: UpcomingProject | null) => prev ? {
          ...prev,
          attachments: [...(prev.attachments || []), newAtt]
        } : prev);
      };
      reader.onerror = () => alert(`Could not read ${file.name}.`);
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleSaveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProj) return;

    setSyncStatus({
      isOpen: true,
      dataType: 'Projects Catalog',
      stageText: 'Validating Project Schema...',
      progress: 10,
      isComplete: false,
      isError: false,
    });

    const parsedTech = techStackInput
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const targetId = editingProj.id || ('proj-' + Date.now().toString(36));

    const finalProject: UpcomingProject = {
      ...editingProj,
      visibility: editingProj.visibility || 'everyone',
      id: targetId,
      name: editingProj.name.trim() || 'Untitled Project',
      tagline: editingProj.tagline.trim() || 'Studio Experience',
      status: editingProj.status || 'In Development',
      progress: Math.min(100, Math.max(0, Number(editingProj.progress) || 0)),
      icon: editingProj.icon || '/icons/prj1.png',
      techStack: parsedTech.length > 0 ? parsedTech : ['Luau'],
      tags: editingProj.tags || [],
      overview: editingProj.overview || '',
      detailedDocs: editingProj.detailedDocs || '',
      galleryImages: editingProj.galleryImages || [],
      attachments: editingProj.attachments || [],
      projectUrl: `/project/${targetId}`
    };

    let updatedList: UpcomingProject[];
    if (isCreatingProj) {
      updatedList = [finalProject, ...projects.filter(p => p.id !== targetId)];
    } else {
      updatedList = projects.map(p => p.id === targetId ? finalProject : p);
    }

    const saved = await saveLiveProjects(updatedList, (stage: string, percent: number) => {
      setSyncStatus((prev: SyncStatusState) => ({
        ...prev,
        stageText: stage,
        progress: percent,
      }));
    });
    if (!saved) {
      setSyncStatus((prev: SyncStatusState) => ({
        ...prev,
        stageText: 'Save failed. Check the connection and data size, then retry.',
        progress: 0,
        isComplete: true,
        isError: true,
      }));
      return;
    }
    setProjects(updatedList);

    setSyncStatus((prev: SyncStatusState) => ({
      ...prev,
      stageText: 'Saved and Distributed to All Devices!',
      progress: 100,
      isComplete: true,
    }));

    setEditingProj(null);
    setIsCreatingProj(false);

    setTimeout(() => {
      setSyncStatus((prev: SyncStatusState) => ({ ...prev, isOpen: false }));
    }, 1200);
  };

  const handleDeleteProj = async (id: string) => {
    if (confirm('Delete this project permanently?')) {
      setSyncStatus({
        isOpen: true,
        dataType: 'Projects Catalog',
        stageText: 'Removing Project from Cloud...',
        progress: 50,
        isComplete: false,
        isError: false,
      });

      const updated = projects.filter(p => p.id !== id);
      const saved = await saveLiveProjects(updated);
      if (!saved) {
        setSyncStatus((prev: SyncStatusState) => ({
          ...prev,
          stageText: 'Project could not be removed from cloud storage.',
          progress: 0,
          isComplete: true,
          isError: true,
        }));
        return;
      }
      setProjects(updated);

      setSyncStatus((prev: SyncStatusState) => ({
        ...prev,
        stageText: 'Project Removed Successfully',
        progress: 100,
        isComplete: true,
      }));

      setTimeout(() => {
        setSyncStatus((prev: SyncStatusState) => ({ ...prev, isOpen: false }));
      }, 1000);
    }
  };

  // ================= APPS HANDLERS =================
  const handleOpenCreateApp = () => {
    setIsCreatingApp(true);
    setEditingApp({
      id: 'app-' + Date.now().toString(36),
      visibility: 'everyone',
      name: '',
      category: 'Software Tool',
      rating: 5.0,
      description: '',
      icon: '/icons/vyrithcode.png',
      version: 'v1.0.0',
      status: 'Ready',
      tags: ['Utility'],
      downloadUrl: '',
      downloadEnabled: true,
      detailedDocs: '## Overview\nDescribe what this application does.\n\n## Getting started\nAdd installation and setup instructions here.\n\n## Features\n- Add key application features.'
    });
  };

  const handleToggleAppDownloadQuick = async (appId: string) => {
    setSyncStatus({
      isOpen: true,
      dataType: 'App Download Policy',
      stageText: 'Updating Download Access Toggle...',
      progress: 40,
      isComplete: false,
      isError: false,
    });

    const updated = apps.map(a => {
      if (a.id === appId) {
        return { ...a, downloadEnabled: a.downloadEnabled === false ? true : false };
      }
      return a;
    });

    const saved = await saveLiveApps(updated, (stage: string, percent: number) => {
      setSyncStatus((prev: SyncStatusState) => ({ ...prev, stageText: stage, progress: percent }));
    });
    if (!saved) {
      setSyncStatus((prev: SyncStatusState) => ({
        ...prev,
        stageText: 'App policy could not be saved.',
        progress: 0,
        isComplete: true,
        isError: true,
      }));
      return;
    }
    setApps(updated);

    setSyncStatus((prev: SyncStatusState) => ({
      ...prev,
      stageText: 'App Store Policy Synchronized!',
      progress: 100,
      isComplete: true,
    }));

    setTimeout(() => {
      setSyncStatus((prev: SyncStatusState) => ({ ...prev, isOpen: false }));
    }, 1000);
  };

  const handleAddAppTag = () => {
    if (!appTagInput.trim() || !editingApp) return;
    const curTags = editingApp.tags || [];
    if (!curTags.includes(appTagInput.trim())) {
      setEditingApp({ ...editingApp, tags: [...curTags, appTagInput.trim()] });
    }
    setAppTagInput('');
  };

  const handleRemoveAppTag = (tag: string) => {
    if (!editingApp) return;
    const curTags = editingApp.tags || [];
    setEditingApp({ ...editingApp, tags: curTags.filter(t => t !== tag) });
  };

  const handleUploadAppIcon = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingApp) return;
    if (!file.type.startsWith('image/') || file.size > 512 * 1024) {
      alert('App icons must be images no larger than 512 KB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setEditingApp((prev) => prev ? { ...prev, icon: reader.result as string } : prev);
    reader.onerror = () => alert('Could not read the selected app icon.');
    reader.readAsDataURL(file);
  };

  const handleSaveApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingApp) return;

    setSyncStatus({
      isOpen: true,
      dataType: 'Released Application',
      stageText: 'Uploading App Meta & Binary Link...',
      progress: 30,
      isComplete: false,
      isError: false,
    });

    let updated: AppItem[];
    if (isCreatingApp) {
      updated = [...apps, editingApp];
    } else {
      updated = apps.map(a => a.id === editingApp.id ? { ...editingApp, visibility: editingApp.visibility || 'everyone', detailedDocs: editingApp.detailedDocs || '' } : a);
    }

    const saved = await saveLiveApps(updated, (stage: string, percent: number) => {
      setSyncStatus((prev: SyncStatusState) => ({ ...prev, stageText: stage, progress: percent }));
    });
    if (!saved) {
      setSyncStatus((prev: SyncStatusState) => ({
        ...prev,
        stageText: 'Application could not be saved. Check the connection and data size.',
        progress: 0,
        isComplete: true,
        isError: true,
      }));
      return;
    }
    setApps(updated);

    setSyncStatus((prev: SyncStatusState) => ({
      ...prev,
      stageText: 'Application Saved and Synchronized!',
      progress: 100,
      isComplete: true,
    }));

    setEditingApp(null);
    setIsCreatingApp(false);

    setTimeout(() => {
      setSyncStatus((prev: SyncStatusState) => ({ ...prev, isOpen: false }));
    }, 1000);
  };

  const handleDeleteApp = async (id: string) => {
    if (confirm('Delete this application entry?')) {
      const updated = apps.filter(a => a.id !== id);
      const saved = await saveLiveApps(updated);
      if (!saved) {
        setSyncStatus({
          isOpen: true,
          dataType: 'Released Application',
          stageText: 'Application could not be removed from cloud storage.',
          progress: 0,
          isComplete: true,
          isError: true,
        });
        return;
      }
      setApps(updated);
    }
  };

  // ================= FEEDBACK HANDLERS =================
  const currentThread = threads.find(t => t.userId === selectedThreadUser);
  const needsReplyCount = threads.filter((thread) => thread.messages[thread.messages.length - 1]?.sender === 'user').length;
  const filteredThreads = threads
    .filter((thread) => feedbackFilter === 'all'
      || (feedbackFilter === 'pinned' && thread.pinned)
      || (feedbackFilter === 'needs-reply' && thread.messages[thread.messages.length - 1]?.sender === 'user'))
    .filter((thread) => {
      const query = feedbackSearch.trim().toLowerCase();
      return !query || [
        thread.userName,
        thread.userEmail,
        ...thread.messages.slice(-30).map((message) => message.content),
      ].some((value) => value.toLowerCase().includes(query));
    })
    .sort((first, second) => {
      if (first.pinned !== second.pinned) return first.pinned ? -1 : 1;
      return (second.messages[second.messages.length - 1]?.timestamp || 0)
        - (first.messages[first.messages.length - 1]?.timestamp || 0);
    });

  const handleTogglePinThread = async (userId: string) => {
    const updated = threads.map(t => t.userId === userId ? { ...t, pinned: !t.pinned } : t);
    setFeedbackBusy(true);
    setFeedbackError('');
    try {
      await saveFeedbackThreads(updated);
      setThreads(updated);
    } catch {
      setFeedbackError('Could not update the pinned feedback thread. Please try again.');
    } finally {
      setFeedbackBusy(false);
    }
  };

  const handleDeleteMessage = async (userId: string, msgId: string) => {
    const updated = threads.map(t => {
      if (t.userId === userId) {
        return { ...t, messages: t.messages.filter(m => m.id !== msgId) };
      }
      return t;
    }).filter(t => t.messages.length > 0);
    setFeedbackBusy(true);
    setFeedbackError('');
    try {
      await saveFeedbackThreads(updated);
      setThreads(updated);
    } catch {
      setFeedbackError('Could not delete the message. Please try again.');
    } finally {
      setFeedbackBusy(false);
    }
  };

  const handleSendFounderReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !selectedThreadUser || feedbackBusy) return;
    setFeedbackBusy(true);
    setFeedbackError('');
    try {
      const message = await replyFeedbackMessage(selectedThreadUser, replyText);
      setThreads((previous) => previous.map((thread) => (
        thread.userId === selectedThreadUser
          ? { ...thread, messages: [...thread.messages, message].slice(-200) }
          : thread
      )));
      setReplyText('');
    } catch {
      setFeedbackError('Could not send your reply. Please try again.');
    } finally {
      setFeedbackBusy(false);
    }
  };

  const handleSaveAboutUs = async (e: React.FormEvent) => {
    e.preventDefault();
    setAboutSaving(true);
    setAboutSaveMessage('');
    const saved = await saveAboutUsContent(aboutContent);
    setAboutSaving(false);
    setAboutSaveMessage(saved ? 'About Us content saved.' : 'Could not save About Us content.');
  };

  const handleSaveDashboard = async (e: React.FormEvent) => {
    e.preventDefault();
    setDashboardSaving(true);
    setDashboardSaveMessage('');
    const saved = await saveDashboardContent(dashboardContent);
    setDashboardSaving(false);
    setDashboardSaveMessage(saved ? 'Dashboard content published.' : 'Could not publish dashboard content. Check the connection and try again.');
  };

  const updateAchievement = (id: string, field: keyof DashboardAchievement, value: string) => {
    setDashboardContent((current) => ({
      ...current,
      achievements: current.achievements.map((achievement) => (
        achievement.id === id ? { ...achievement, [field]: value } : achievement
      )),
    }));
  };

  const switchPanelTab = (tab: 'dashboard' | 'projects' | 'apps' | 'forum' | 'feedback' | 'about') => {
    setActiveTab(tab);
    router.replace(`/panel?tab=${tab}`, { scroll: false });
    setCommandOpen(false);
  };
  const commandNeedle = commandQuery.trim().toLocaleLowerCase();
  const quickCommands = [
    { title: 'Dashboard editor', detail: 'Homepage story and milestones', tab: 'dashboard' as const },
    { title: 'Projects catalog', detail: 'Edit studio projects', tab: 'projects' as const },
    { title: 'Apps catalog', detail: 'Edit published apps', tab: 'apps' as const },
    { title: 'Forum moderation', detail: 'Review community posts', tab: 'forum' as const },
    { title: 'Feedback inbox', detail: 'Reply to community feedback', tab: 'feedback' as const },
    { title: 'About Us editor', detail: 'Studio profile and links', tab: 'about' as const },
  ].filter((item) => !commandNeedle || `${item.title} ${item.detail}`.toLocaleLowerCase().includes(commandNeedle));
  const commandProjects = commandNeedle ? projects.filter((project) => `${project.name} ${project.tagline} ${project.tags?.join(' ') || ''}`.toLocaleLowerCase().includes(commandNeedle)).slice(0, 5) : [];
  const commandApps = commandNeedle ? apps.filter((app) => `${app.name} ${app.category} ${app.tags?.join(' ') || ''}`.toLocaleLowerCase().includes(commandNeedle)).slice(0, 5) : [];
  const visibleProjects = projects.filter((project) => !catalogSearch.trim() || `${project.name} ${project.tagline} ${project.overview || ''} ${project.tags?.join(' ') || ''} ${project.techStack?.join(' ') || ''}`.toLocaleLowerCase().includes(catalogSearch.trim().toLocaleLowerCase()));
  const visibleApps = apps.filter((app) => !catalogSearch.trim() || `${app.name} ${app.category} ${app.description} ${app.tags?.join(' ') || ''}`.toLocaleLowerCase().includes(catalogSearch.trim().toLocaleLowerCase()));

  return (
    <div className="studio-panel w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
      
      {/* HUD sync modal */}
      <DataSyncHUD status={syncStatus} />

      {/* Top Header */}
      <header className="panel-header panel-surface rounded-[2rem] p-5 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-[var(--line-subtle)] bg-[var(--surface-inset)] text-[var(--text-muted)] text-xs font-medium mb-3">
              <span className="h-2 w-2 rounded-full bg-[var(--theme-accent)]" />
              <span>{user?.role === 'ADMIN' ? 'Studio Administration' : 'Founder Workspace'}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
              {user?.role === 'ADMIN' ? 'Admin Control Panel' : 'Founder Control Panel'}
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1.5 max-w-2xl">
              Manage your studio presence, published apps &amp; projects, community moderation, and user feedback in one unified workspace.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="panel-btn"
            >
              <Search className="h-4 w-4 text-[var(--theme-accent)]" />
              <span>Quick find</span>
              <kbd className="ml-1 rounded-full border border-[var(--line-subtle)] bg-[var(--surface-inset)] px-2 py-0.5 font-mono text-[10px] text-[var(--text-muted)]">Ctrl K</kbd>
            </button>
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="panel-btn"
            >
              <Eye className="h-4 w-4" />
              <span>View live site</span>
            </button>
          </div>
        </div>

        {/* Quick Overview Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => switchPanelTab('projects')}
            className={`panel-inset flex items-center justify-between p-4 text-left transition-all hover:border-[var(--theme-accent)] ${activeTab === 'projects' ? 'ring-2 ring-[var(--theme-accent)]/25' : ''}`}
          >
            <div>
              <span className="block text-xs font-medium text-[var(--text-muted)]">Projects</span>
              <strong className="mt-0.5 block text-2xl font-bold text-[var(--text-primary)]">{projects.length}</strong>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-raised)] border border-[var(--line-subtle)] text-[var(--theme-accent)]">
              <Layers className="h-4 w-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchPanelTab('apps')}
            className={`panel-inset flex items-center justify-between p-4 text-left transition-all hover:border-[var(--theme-accent)] ${activeTab === 'apps' ? 'ring-2 ring-[var(--theme-accent)]/25' : ''}`}
          >
            <div>
              <span className="block text-xs font-medium text-[var(--text-muted)]">App Store</span>
              <strong className="mt-0.5 block text-2xl font-bold text-[var(--text-primary)]">{apps.length}</strong>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-raised)] border border-[var(--line-subtle)] text-[var(--theme-accent)]">
              <Cpu className="h-4 w-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchPanelTab('forum')}
            className={`panel-inset flex items-center justify-between p-4 text-left transition-all hover:border-[var(--theme-accent)] ${activeTab === 'forum' ? 'ring-2 ring-[var(--theme-accent)]/25' : ''}`}
          >
            <div>
              <span className="block text-xs font-medium text-[var(--text-muted)]">Forum Safety</span>
              <strong className="mt-0.5 block text-sm font-semibold text-[var(--text-primary)]">Moderation Queue</strong>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-raised)] border border-[var(--line-subtle)] text-[var(--theme-accent)]">
              <ShieldCheck className="h-4 w-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={() => switchPanelTab('feedback')}
            className={`panel-inset flex items-center justify-between p-4 text-left transition-all hover:border-[var(--theme-accent)] ${activeTab === 'feedback' ? 'ring-2 ring-[var(--theme-accent)]/25' : ''}`}
          >
            <div>
              <span className="block text-xs font-medium text-[var(--text-muted)]">Feedback Inbox</span>
              <strong className="mt-0.5 block text-2xl font-bold text-[var(--text-primary)]">
                {needsReplyCount > 0 ? `${needsReplyCount} pending` : threads.length}
              </strong>
            </div>
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--surface-raised)] border border-[var(--line-subtle)] text-[var(--theme-accent)]">
              <MessageSquare className="h-4 w-4" />
            </span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Panel sections" className="grid w-full grid-cols-2 gap-1.5 rounded-2xl sm:rounded-full p-1.5 sm:grid-cols-3 xl:grid-cols-6">
          <button
            aria-current={activeTab === 'dashboard' ? 'page' : undefined}
            onClick={() => switchPanelTab('dashboard')}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-all"
          >
            <LayoutDashboard className="h-3.5 w-3.5" />
            <span>Dashboard</span>
          </button>
          <button
            aria-current={activeTab === 'projects' ? 'page' : undefined}
            onClick={() => switchPanelTab('projects')}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-all"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Projects <span className="opacity-70">({projects.length})</span></span>
          </button>
          <button
            aria-current={activeTab === 'apps' ? 'page' : undefined}
            onClick={() => switchPanelTab('apps')}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-all"
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>App Store <span className="opacity-70">({apps.length})</span></span>
          </button>
          <button
            aria-current={activeTab === 'forum' ? 'page' : undefined}
            onClick={() => switchPanelTab('forum')}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-all"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Forum</span>
          </button>
          <button
            aria-current={activeTab === 'feedback' ? 'page' : undefined}
            onClick={() => switchPanelTab('feedback')}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-all"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Feedback {needsReplyCount > 0 ? `(${needsReplyCount})` : `(${threads.length})`}</span>
          </button>
          <button
            aria-current={activeTab === 'about' ? 'page' : undefined}
            onClick={() => switchPanelTab('about')}
            className="flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold transition-all"
          >
            <Info className="w-3.5 h-3.5" />
            <span>About Us</span>
          </button>
        </nav>
      </header>

      {commandOpen && <div className="fixed inset-0 z-[120] flex items-start justify-center bg-black/65 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setCommandOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="panel-command-title" className="w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-[#111827] shadow-2xl shadow-black/40">
          <div className="border-b border-white/[0.08] p-4 sm:p-5"><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300"><Search className="h-3.5 w-3.5" /> Admin quick find</div><h2 id="panel-command-title" className="sr-only">Find admin settings or content</h2><input ref={commandInputRef} value={commandQuery} onChange={(event) => setCommandQuery(event.target.value)} placeholder="Search a section, project, or app..." className="mt-3 w-full rounded-xl border border-white/10 bg-[#090D16] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-blue-400/40" /></div>
          <div className="max-h-[55vh] space-y-4 overflow-y-auto p-3 sm:p-4">
            {!!quickCommands.length && <div><p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Sections</p><div className="space-y-1">{quickCommands.map((item) => <button key={item.tab} type="button" onClick={() => switchPanelTab(item.tab)} className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left transition-colors hover:bg-white/[0.05]"><span className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-200">{item.tab === 'dashboard' ? <LayoutDashboard className="h-4 w-4" /> : item.tab === 'projects' ? <Layers className="h-4 w-4" /> : item.tab === 'apps' ? <Cpu className="h-4 w-4" /> : item.tab === 'forum' ? <ShieldCheck className="h-4 w-4" /> : item.tab === 'feedback' ? <MessageSquare className="h-4 w-4" /> : <Info className="h-4 w-4" />}</span><span><span className="block text-sm font-semibold text-white">{item.title}</span><span className="mt-0.5 block text-[11px] text-slate-500">{item.detail}</span></span></span><ArrowRight className="h-4 w-4 text-slate-500" /></button>)}</div></div>}
            {!!commandProjects.length && <div><p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Projects</p><div className="space-y-1">{commandProjects.map((project) => <button key={project.id} type="button" onClick={() => { setCommandOpen(false); router.push(`/panel/projects/${project.id}`); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.05]"><span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{project.name}</span><span className="block truncate text-[10px] text-slate-500">{project.tagline}</span></span><Edit className="h-4 w-4 text-slate-500" /></button>)}</div></div>}
            {!!commandApps.length && <div><p className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Apps</p><div className="space-y-1">{commandApps.map((app) => <button key={app.id} type="button" onClick={() => { setCommandOpen(false); router.push(`/panel/apps/${app.id}`); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left hover:bg-white/[0.05]"><span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{app.name}</span><span className="block truncate text-[10px] text-slate-500">{app.category}</span></span><Edit className="h-4 w-4 text-slate-500" /></button>)}</div></div>}
            {commandNeedle && !quickCommands.length && !commandProjects.length && !commandApps.length && <p className="p-8 text-center text-xs text-slate-500">No settings, projects, or apps match that search.</p>}
          </div>
          <div className="flex justify-end border-t border-white/[0.08] px-4 py-3"><button type="button" onClick={() => setCommandOpen(false)} className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white">Close · Esc</button></div>
        </section>
      </div>}

      {activeTab === 'dashboard' && (
        <form onSubmit={handleSaveDashboard} className="panel-section-enter panel-surface space-y-7 rounded-[2rem] border border-white/10 bg-[#121826]/80 p-5 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-blue-500">Public homepage</span>
              <h2 className="mt-1 text-2xl font-bold text-white">Dashboard story & showcases</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[#94A3B8]">Edit the homepage copy and milestones. Apps and projects are populated from their catalogs.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setDashboardPreview((value) => !value)} className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors ${dashboardPreview ? 'border-blue-400/30 bg-blue-500/10 text-blue-200' : 'border-white/10 text-slate-300 hover:border-blue-400/30 hover:text-white'}`}>
                <Eye className="h-4 w-4" />
                {dashboardPreview ? 'Hide preview' : 'Preview changes'}
              </button>
              <button type="submit" disabled={dashboardSaving} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
                <Save className="h-4 w-4" />
                {dashboardSaving ? 'Publishing...' : 'Publish dashboard'}
              </button>
            </div>
          </div>
          {dashboardSaveMessage && <p role="status" className="rounded-xl border border-blue-500/20 bg-blue-500/10 px-4 py-3 text-sm text-blue-400">{dashboardSaveMessage}</p>}
          {dashboardPreview && (
            <section aria-label="Dashboard draft preview" className="space-y-5 rounded-3xl border border-blue-400/20 bg-[#090D16]/60 p-4 sm:p-6">
              <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-blue-500/10 to-indigo-500/[0.04] p-5 sm:p-7">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">{dashboardContent.heroKicker}</p>
                <h3 className="mt-3 max-w-3xl text-2xl font-bold leading-tight text-white sm:text-4xl">{dashboardContent.heroTitle}</h3>
                <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">{dashboardContent.heroDescription}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-[#121826]/70 p-4">
                  <h4 className="font-semibold text-white">{dashboardContent.appsHeading}</h4>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{dashboardContent.appsDescription}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#121826]/70 p-4">
                  <h4 className="font-semibold text-white">{dashboardContent.projectsHeading}</h4>
                  <p className="mt-1 text-xs leading-5 text-slate-400">{dashboardContent.projectsDescription}</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: 'Published apps', value: apps.length, icon: <Cpu className="h-4 w-4" /> },
                  { label: 'Studio projects', value: projects.length, icon: <Layers className="h-4 w-4" /> },
                  { label: 'Milestones', value: dashboardContent.achievements.length, icon: <ShieldCheck className="h-4 w-4" /> },
                ].map((stat) => (
                  <div key={stat.label} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#121826]/70 p-4">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/10 text-blue-300">{stat.icon}</span>
                    <span><span className="block text-lg font-bold text-white">{stat.value}</span><span className="text-[11px] text-slate-400">{stat.label}</span></span>
                  </div>
                ))}
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <div>
                  <div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-semibold text-white">AppStore preview</h4><span className="text-[10px] text-slate-500">Latest published</span></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {apps.slice(0, 2).map((app) => (
                      <article key={app.id} className="flex min-w-0 items-start gap-3 rounded-2xl border border-white/10 bg-[#121826]/70 p-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#090D16] p-2"><StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" /></span>
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{app.name}</span><span className="mt-0.5 block text-[11px] text-blue-300">{app.category} · {app.version}</span><span className="mt-2 line-clamp-2 block text-xs leading-5 text-slate-400">{app.description}</span></span>
                      </article>
                    ))}
                    {apps.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-4 text-xs text-slate-500">No apps have been published yet.</p>}
                  </div>
                </div>
                <div>
                  <div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-semibold text-white">Project preview</h4><span className="text-[10px] text-slate-500">Current catalog</span></div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {projects.slice(0, 2).map((project) => (
                      <article key={project.id} className="flex min-w-0 items-start gap-3 rounded-2xl border border-white/10 bg-[#121826]/70 p-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#090D16] p-2"><StudioIcon src={project.icon} alt={project.name} fallbackType="sparkles" /></span>
                        <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{project.name}</span><span className="mt-0.5 block truncate text-[11px] text-slate-400">{project.tagline}</span><span className="mt-2 block text-xs text-blue-300">{project.progress}% complete</span></span>
                      </article>
                    ))}
                    {projects.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-4 text-xs text-slate-500">No projects have been added yet.</p>}
                  </div>
                </div>
              </div>
              <div>
                <h4 className="font-semibold text-white">{dashboardContent.achievementsHeading}</h4>
                <p className="mt-1 text-xs text-slate-400">{dashboardContent.achievementsDescription}</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {dashboardContent.achievements.map((achievement) => (
                    <article key={achievement.id} className="rounded-2xl border border-white/10 bg-[#121826]/70 p-4">
                      <span className="font-mono text-xs font-semibold text-blue-300">{achievement.metric}</span>
                      <h5 className="mt-2 text-sm font-semibold text-white">{achievement.title || 'Untitled milestone'}</h5>
                      <p className="mt-1 text-xs leading-5 text-slate-400">{achievement.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}

          <div className="grid gap-4 border-t border-white/10 pt-6 md:grid-cols-2">
            {([
              ['heroKicker', 'Hero eyebrow'],
              ['heroTitle', 'Hero headline'],
              ['heroDescription', 'Hero introduction'],
              ['appsHeading', 'Applications section title'],
              ['appsDescription', 'Applications section description'],
              ['projectsHeading', 'Projects section title'],
              ['projectsDescription', 'Projects section description'],
              ['achievementsHeading', 'Milestones section title'],
              ['achievementsDescription', 'Milestones section description'],
            ] as const).map(([field, label]) => (
              <label key={field} className={`space-y-2 ${['heroTitle', 'heroDescription', 'appsDescription', 'projectsDescription', 'achievementsDescription'].includes(field) ? 'md:col-span-2' : ''}`}>
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">{label}</span>
                {['heroTitle', 'heroDescription', 'appsDescription', 'projectsDescription', 'achievementsDescription'].includes(field) ? (
                  <textarea
                    rows={field === 'heroDescription' ? 3 : 2}
                    value={dashboardContent[field]}
                    onChange={(event) => setDashboardContent((current) => ({ ...current, [field]: event.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-[#090D16] p-3.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                ) : (
                  <input
                    value={dashboardContent[field]}
                    onChange={(event) => setDashboardContent((current) => ({ ...current, [field]: event.target.value }))}
                    className="w-full rounded-xl border border-white/10 bg-[#090D16] p-3.5 text-sm text-white outline-none focus:border-blue-500"
                  />
                )}
              </label>
            ))}
          </div>

          <div className="space-y-4 border-t border-white/10 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">Homepage milestones</h3>
                <p className="mt-1 text-xs text-[#94A3B8]">These cards appear after the application and project showcases.</p>
              </div>
              <button
                type="button"
                disabled={dashboardContent.achievements.length >= 100}
                onClick={() => setDashboardContent((current) => ({
                  ...current,
                  achievements: [...current.achievements, {
                    id: `milestone-${Date.now().toString(36)}`,
                    metric: String(current.achievements.length + 1).padStart(2, '0'),
                    title: '',
                    description: '',
                  }],
                }))}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-blue-500/25 bg-blue-500/10 px-4 py-2.5 text-xs font-semibold text-blue-400 hover:bg-blue-500/15 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> Add milestone
              </button>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {dashboardContent.achievements.map((achievement, index) => (
                <div key={achievement.id} className="rounded-2xl border border-white/10 bg-[#090D16]/55 p-4 sm:p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">Milestone {String(index + 1).padStart(2, '0')}</span>
                    <button
                      type="button"
                      aria-label={`Delete milestone ${achievement.title || index + 1}`}
                      onClick={() => setDashboardContent((current) => ({
                        ...current,
                        achievements: current.achievements.filter((item) => item.id !== achievement.id),
                      }))}
                      className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-500/10"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[100px_minmax(0,1fr)]">
                    <label className="space-y-1.5">
                      <span className="text-[10px] text-[#64748B]">Label</span>
                      <input value={achievement.metric} onChange={(event) => updateAchievement(achievement.id, 'metric', event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#121826] px-3 py-2.5 text-sm text-white" />
                    </label>
                    <label className="space-y-1.5">
                      <span className="text-[10px] text-[#64748B]">Title</span>
                      <input value={achievement.title} onChange={(event) => updateAchievement(achievement.id, 'title', event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#121826] px-3 py-2.5 text-sm text-white" />
                    </label>
                  </div>
                  <label className="mt-3 block space-y-1.5">
                    <span className="text-[10px] text-[#64748B]">Description</span>
                    <textarea rows={2} value={achievement.description} onChange={(event) => updateAchievement(achievement.id, 'description', event.target.value)} className="w-full rounded-lg border border-white/10 bg-[#121826] px-3 py-2.5 text-sm text-white" />
                  </label>
                </div>
              ))}
            </div>
            {dashboardContent.achievements.length === 0 && (
              <p className="rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-[#94A3B8]">No milestones yet. Add one to show it on the dashboard.</p>
            )}
          </div>
        </form>
      )}

      {activeTab === 'forum' && <div className="panel-section-enter"><ForumModerationPanel /></div>}

      {/* TAB 1: PROJECTS */}
      {activeTab === 'projects' && (
        <div className="panel-section-enter space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">Content management · {projects.length} total</p><h2 className="mt-1 text-2xl font-bold text-white">Project catalog</h2><p className="mt-1 text-sm text-slate-400">Search the studio portfolio, review project status, and open an editor.</p></div>
            <div className="flex flex-wrap gap-2">
              <label className="relative"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input type="search" value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder="Filter projects..." aria-label="Filter projects" className="h-10 w-full rounded-xl border border-white/10 bg-[#090D16]/65 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-blue-400/30 sm:w-56" /></label>
            <button
              type="button"
              onClick={() => router.push('/panel/projects/new')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-glow"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Project</span>
            </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleProjects.map((proj) => (
              <div key={proj.id} className="panel-card flex min-h-56 flex-col justify-between space-y-4 p-5">
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-xl bg-[#090D16] border border-white/10 p-1 flex items-center justify-center">
                        <StudioIcon src={proj.icon} alt={proj.name} fallbackType="sparkles" />
                      </div>
                      <StatusBadge status={proj.status} size="sm" />
                    </div>
                    <span className="text-xs font-mono text-blue-400 font-bold">{proj.progress}%</span>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">{proj.name}</h3>
                    <p className="text-xs text-[#94A3B8] font-mono mt-0.5">{proj.tagline}</p>
                    <p className="text-xs text-[#94A3B8] line-clamp-2 mt-1 leading-relaxed">{proj.overview || proj.tagline}</p>
                  </div>

                  {proj.tags && proj.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {proj.tags.map(t => (
                        <span key={t} className="studio-catalog-tag px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                  <button
                    onClick={() => router.push(`/panel/projects/${proj.id}`)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600/15 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 text-xs font-medium transition-all"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Open Editor</span>
                  </button>
                  <button
                    onClick={() => router.push(`/project/${proj.id}`)}
                    className="p-2 rounded-xl border border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/5"
                    title="View project page"
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteProj(proj.id)}
                    className="p-2 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500/10"
                    title="Delete project"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          {visibleProjects.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">No studio projects match this filter.</p>}
        </div>
      )}

      {activeTab === 'about' && (
        <section className="panel-section-enter panel-surface space-y-5 rounded-3xl border border-white/10 bg-[#121826]/80 p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">Studio profile</p><h2 className="mt-1 text-2xl font-bold text-white">About Us</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">Review the public profile and update leadership details, focus areas, and social links.</p></div>
            <button type="button" onClick={() => router.push('/panel/aboutus')} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"><Edit className="h-4 w-4" /> Edit About Us</button>
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(250px,0.8fr)]">
            <article className="rounded-2xl border border-white/10 bg-[#090D16]/55 p-5 sm:p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-300">{aboutContent.founderTitle}</p>
              <h3 className="mt-2 text-xl font-bold text-white">{aboutContent.heading}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-300">{aboutContent.introduction}</p>
              <div className="mt-5 flex items-center gap-3 border-t border-white/[0.08] pt-4">
                <img src={aboutContent.founderAvatar} alt="" className="h-12 w-12 rounded-2xl border border-white/10 object-cover" />
                <div className="min-w-0"><p className="text-sm font-semibold text-white">{aboutContent.founderName}</p><p className="truncate text-xs text-slate-400">{aboutContent.founderEmail}</p></div>
              </div>
            </article>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {[['Core technology', aboutContent.coreTechnology], ['Next-gen gaming', aboutContent.nextGenGaming], ['Global scalability', aboutContent.globalScalability]].map(([label, description]) => (
                <article key={label} className="rounded-2xl border border-white/10 bg-[#090D16]/55 p-4"><h3 className="text-sm font-semibold text-white">{label}</h3><p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-400">{description}</p></article>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-white/[0.08] pt-4 text-xs text-slate-400">
            {[[ 'Discord', aboutContent.discordUrl ], [ 'Facebook', aboutContent.facebookUrl ], [ 'TikTok', aboutContent.tiktokUrl ]].map(([label, url]) => <span key={label} className="max-w-full truncate rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5">{label} · {url || 'Not set'}</span>)}
          </div>
        </section>
      )}

      {/* TAB 2: APPS MANAGEMENT */}
      {activeTab === 'apps' && (
        <div className="panel-section-enter space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">Publishing · {apps.length} total</p><h2 className="mt-1 text-2xl font-bold text-white">AppStore</h2><p className="mt-1 text-sm text-slate-400">Manage published apps, availability, and store documentation.</p></div>
            <div className="flex flex-wrap gap-2">
              <label className="relative"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" /><input type="search" value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder="Filter apps..." aria-label="Filter apps" className="h-10 w-full rounded-xl border border-white/10 bg-[#090D16]/65 pl-9 pr-3 text-xs text-white outline-none placeholder:text-slate-500 focus:border-blue-400/30 sm:w-56" /></label>
            <button
              type="button"
              onClick={() => router.push('/panel/apps/new')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-glow"
            >
              <Plus className="w-4 h-4" />
              <span>Add New App</span>
            </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleApps.map((app) => {
              const isDownloadOn = app.downloadEnabled !== false;

              return (
                <div key={app.id} className="panel-card flex min-h-56 flex-col justify-between space-y-4 p-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#090D16] border border-white/10 p-2 flex items-center justify-center">
                          <StudioIcon src={app.icon} alt={app.name} fallbackType="cpu" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-white">{app.name}</h3>
                          <span className="text-[10px] text-blue-400 font-mono">{app.version}</span>
                        </div>
                      </div>
                      <StatusBadge status={app.status || 'Ready'} size="sm" />
                    </div>

                    <p className="text-xs text-[#94A3B8] line-clamp-2">{app.description}</p>
                    
                    {app.tags && app.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {app.tags.map(t => (
                          <span key={t} className="studio-catalog-tag px-2.5 py-1 rounded-lg text-[10px] font-mono font-semibold">
                            {t}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Quick Download Toggle */}
                    <div className="p-3 rounded-2xl bg-[#090D16] border border-white/10 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Download className={`w-4 h-4 ${isDownloadOn ? 'text-emerald-400' : 'text-[#94A3B8]'}`} />
                        <div>
                          <span className="text-xs font-mono font-bold text-white block">Download Button</span>
                          <span className={`text-[10px] font-mono ${isDownloadOn ? 'text-emerald-400' : 'text-amber-400'}`}>
                            {isDownloadOn ? 'Enabled on Store' : 'Disabled / Paused'}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleToggleAppDownloadQuick(app.id)}
                        className="p-1 hover:scale-105 active:scale-95 transition-transform"
                      >
                        {isDownloadOn ? (
                          <ToggleRight className="w-7 h-7 text-emerald-400" />
                        ) : (
                          <ToggleLeft className="w-7 h-7 text-[#94A3B8]" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => router.push(`/app/${app.id}`)}
                      aria-label={`View ${app.name} documentation`}
                      title="Preview app documentation"
                      className="rounded-xl border border-white/10 p-2 text-[#94A3B8] transition-colors hover:bg-white/5 hover:text-blue-400"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => router.push(`/panel/apps/${app.id}`)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600/15 hover:bg-blue-600 text-blue-400 hover:text-white border border-blue-500/30 text-xs font-medium transition-all"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>Edit App & Link</span>
                    </button>
                    <button
                      onClick={() => handleDeleteApp(app.id)}
                      className="p-2 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {visibleApps.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-sm text-slate-500">No apps match this filter.</p>}
        </div>
      )}

      {/* TAB 3: FEEDBACK MESSENGER */}
      {activeTab === 'feedback' && (
        <div className="panel-section-enter panel-surface border border-white/10 bg-[#121826]/80 rounded-3xl overflow-hidden grid grid-cols-1 md:grid-cols-3 min-h-[600px]">
          <div className="col-span-1 border-b border-white/10 bg-gradient-to-r from-blue-500/[0.08] to-transparent p-5 sm:p-6 md:col-span-3">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div><p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-300">Community support</p><h2 className="mt-1 text-2xl font-bold text-white">Feedback inbox</h2><p className="mt-1 text-sm text-slate-400">Review conversations, prioritize replies, and keep messages organized.</p></div>
              <div className="flex flex-wrap gap-2">
                <span className="rounded-xl border border-white/10 bg-[#090D16]/55 px-3 py-2 text-xs text-slate-300"><strong className="mr-1.5 text-white">{threads.length}</strong> conversations</span>
                <span className="rounded-xl border border-rose-400/15 bg-rose-500/[0.06] px-3 py-2 text-xs text-rose-200"><strong className="mr-1.5">{needsReplyCount}</strong> need a reply</span>
              </div>
            </div>
          </div>
          <div className="border-b md:border-b-0 md:border-r border-white/10 p-4 space-y-3 bg-[#090D16]/50">
            <div className="flex items-center justify-between px-2">
              <div><h3 className="text-xs font-bold text-white uppercase tracking-wider">Feedback inbox</h3><p className="mt-1 text-[10px] text-slate-500">{needsReplyCount} conversations need a reply</p></div>
              <span className="text-[10px] text-[#94A3B8]">{threads.length} total</span>
            </div>
            <label className="relative block">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={feedbackSearch}
                onChange={(event) => setFeedbackSearch(event.target.value)}
                placeholder="Search people or recent messages..."
                aria-label="Search feedback threads"
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#121826] border border-white/10 text-xs text-white placeholder-[#94A3B8]/70 focus:outline-none focus:border-blue-500"
              />
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setFeedbackFilter('all')}
                className={`px-2 py-2 rounded-lg text-[10px] font-semibold transition-colors ${feedbackFilter === 'all' ? 'bg-blue-600/20 text-blue-300 border border-blue-500/30' : 'text-[#94A3B8] hover:bg-white/5 border border-transparent'}`}
              >
                All ({threads.length})
              </button>
              <button
                type="button"
                onClick={() => setFeedbackFilter('needs-reply')}
                className={`px-2 py-2 rounded-lg text-[10px] font-semibold transition-colors ${feedbackFilter === 'needs-reply' ? 'bg-rose-500/10 text-rose-200 border border-rose-400/20' : 'text-[#94A3B8] hover:bg-white/5 border border-transparent'}`}
              >
                To reply ({needsReplyCount})
              </button>
              <button
                type="button"
                onClick={() => setFeedbackFilter('pinned')}
                className={`px-2 py-2 rounded-lg text-[10px] font-semibold transition-colors ${feedbackFilter === 'pinned' ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30' : 'text-[#94A3B8] hover:bg-white/5 border border-transparent'}`}
              >
                Pinned ({threads.filter((thread) => thread.pinned).length})
              </button>
            </div>
            {feedbackError && (
              <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-[11px] text-red-300">
                {feedbackError}
              </p>
            )}
            {feedbackLoading ? <div className="flex items-center justify-center gap-2 p-5 text-xs text-slate-400"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading inbox...</div> : feedbackError ? null : threads.length === 0 ? (
              <p className="text-xs text-[#94A3B8] p-4 text-center">No feedback messages yet.</p>
            ) : filteredThreads.length === 0 ? (
              <p className="text-xs text-[#94A3B8] p-4 text-center">No conversations match this search.</p>
            ) : (
              <div className="space-y-1.5 max-h-[420px] md:max-h-[520px] overflow-y-auto scrollbar-thin">
                {filteredThreads.map((t) => {
                  const isSelected = t.userId === selectedThreadUser;
                  const lastMsg = t.messages[t.messages.length - 1];
                  return (
                    <div
                      key={t.userId}
                      className={`p-2 rounded-2xl transition-all flex items-center gap-2 ${
                        isSelected ? 'bg-blue-600/15 border border-blue-500/40' : 'hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedThreadUser(t.userId)}
                        aria-pressed={isSelected}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <img src={t.userAvatar || '/icons/avatar-founder.jpg'} alt="" className="w-8 h-8 rounded-full border border-white/10 object-cover shrink-0" />
                        <div className="truncate">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-white truncate">{t.userName}</span>
                            {t.pinned && <Pin className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />}
                          </div>
                          <p className="text-[10px] text-[#94A3B8] truncate">{lastMsg?.content || 'No messages'}</p>
                          {lastMsg?.sender === 'user' && <span className="mt-1 inline-flex rounded-full bg-rose-500/10 px-2 py-0.5 text-[9px] font-semibold text-rose-200">Needs reply</span>}
                          {lastMsg && (
                            <time className="block text-[9px] text-slate-500 mt-1">
                              {new Date(lastMsg.timestamp).toLocaleString()}
                            </time>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={feedbackBusy}
                        onClick={() => handleTogglePinThread(t.userId)}
                        aria-label={t.pinned ? `Unpin ${t.userName}'s conversation` : `Pin ${t.userName}'s conversation`}
                        className="text-[#94A3B8] hover:text-amber-400 p-1"
                      >
                        <Pin className={`w-3.5 h-3.5 ${t.pinned ? 'text-amber-400 fill-amber-400' : ''}`} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="md:col-span-2 flex flex-col justify-between p-5 bg-[#121826]/40">
            {currentThread ? (
              <>
                <div className="border-b border-white/10 pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={currentThread.userAvatar || '/icons/avatar-founder.jpg'} alt="" className="w-10 h-10 rounded-xl border border-blue-500/30 object-cover" />
                    <div>
                      <h4 className="text-sm font-bold text-white">{currentThread.userName}</h4>
                      <p className="text-[10px] text-[#94A3B8] font-mono">{currentThread.userEmail}</p>
                    </div>
                    <span className="ml-2 px-2 py-1 rounded-lg bg-white/5 text-[10px] text-[#94A3B8]">
                      {currentThread.messages.length} messages
                    </span>
                  </div>
                </div>

                <div className="flex-1 py-4 overflow-y-auto space-y-3.5 max-h-[380px] scrollbar-thin">
                  {currentThread.messages.map((m) => {
                    const isFounderMsg = m.sender === 'founder';
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isFounderMsg ? 'items-end' : 'items-start'} space-y-1 group`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] text-[#94A3B8] font-mono">
                            {isFounderMsg ? 'Founder (You)' : currentThread.userName} • {new Date(m.timestamp).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            disabled={feedbackBusy}
                            onClick={() => handleDeleteMessage(currentThread.userId, m.id)}
                            aria-label="Delete message"
                            title="Delete message"
                            className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-300 transition-opacity"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <div
                          className={`max-w-[80%] whitespace-pre-wrap break-words px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${
                            isFounderMsg
                              ? 'bg-blue-600 text-white rounded-tr-none shadow-[0_0_15px_-3px_rgba(59,130,246,0.4)]'
                              : 'bg-[#182234] border border-white/10 text-slate-200 rounded-tl-none'
                          }`}
                        >
                          {m.content}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <form onSubmit={handleSendFounderReply} className="pt-3 border-t border-white/10 flex items-end gap-2">
                  <textarea
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={`Reply to ${currentThread.userName}...`}
                    maxLength={5000}
                    rows={2}
                    disabled={feedbackBusy}
                    className="flex-1 resize-y px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!replyText.trim() || feedbackBusy}
                    className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white font-semibold text-xs flex items-center gap-1.5 shadow-glow"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{feedbackBusy ? 'Sending...' : 'Send Reply'}</span>
                  </button>
                </form>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#94A3B8]">
                Select a user thread on the left to start responding.
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL EDIT PROJECT */}
      {editingProj && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xl flex items-center justify-center p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="panel-surface w-full max-w-5xl border border-white/15 bg-[#0e1422] rounded-3xl shadow-2xl flex flex-col max-h-[94vh] overflow-hidden">
            
            <div className="px-6 py-4 border-b border-white/10 bg-[#121826] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
                  <FolderKanban className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    {isCreatingProj ? 'Studio Creator: New Project' : `Studio Editor: ${editingProj.name || 'Untitled'}`}
                  </h2>
                  <span className="text-[10px] font-mono text-[#94A3B8]">ID: {editingProj.id}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditingProj(null)}
                className="p-2 text-[#94A3B8] hover:text-white rounded-xl hover:bg-white/5 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProject} className="flex-1 flex flex-col md:flex-row overflow-hidden">
              
              {/* Left Sub-tabs */}
              <div className="w-full md:w-56 p-3 border-b md:border-b-0 md:border-r border-white/10 bg-[#090D16]/60 flex md:flex-col gap-1 shrink-0 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setEditorSubTab('general')}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all w-full text-left ${
                    editorSubTab === 'general' ? 'bg-blue-600 text-white shadow-glow' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Info className="w-4 h-4 shrink-0" />
                  <span>1. General & Status</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSubTab('tags')}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all w-full text-left ${
                    editorSubTab === 'tags' ? 'bg-blue-600 text-white shadow-glow' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <TagIcon className="w-4 h-4 shrink-0" />
                  <span>2. Tech & Tags</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSubTab('docs')}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all w-full text-left ${
                    editorSubTab === 'docs' ? 'bg-blue-600 text-white shadow-glow' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Code2 className="w-4 h-4 shrink-0" />
                  <span>3. Markdown Docs</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorSubTab('media')}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-mono font-semibold transition-all w-full text-left ${
                    editorSubTab === 'media' ? 'bg-blue-600 text-white shadow-glow' : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                  }`}
                >
                  <ImageIcon className="w-4 h-4 shrink-0" />
                  <span>4. Media & Files</span>
                </button>
              </div>

              {/* Right Tab Content */}
              <div key={editorSubTab} className="tab-panel-enter flex-1 p-5 sm:p-7 overflow-y-auto space-y-5 bg-[#0e1422]">
                
                {editorSubTab === 'general' && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5 font-bold">
                          Project Title / Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProj.name}
                          onChange={(e) => setEditingProj({ ...editingProj, name: e.target.value })}
                          placeholder="e.g. Vyrith Student, Anime Ascension..."
                          className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 font-medium"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5 font-bold">
                          Tagline / Experience *
                        </label>
                        <input
                          type="text"
                          required
                          value={editingProj.tagline}
                          onChange={(e) => setEditingProj({ ...editingProj, tagline: e.target.value })}
                          placeholder="e.g. Roblox Experience, System Software..."
                          className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                      <div>
                        <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5 font-bold">
                          Project Status *
                        </label>
                        <select
                          value={editingProj.status}
                          onChange={(e) => setEditingProj({ ...editingProj, status: e.target.value as AppProjectStatus })}
                          className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                        >
                          <option value="Ready">Ready</option>
                          <option value="In Development">In Development</option>
                          <option value="Maintenance">Maintenance</option>
                          <option value="Discontinued">Discontinued</option>
                          <option value="Alpha">Alpha</option>
                          <option value="Beta">Beta</option>
                        </select>
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-1.5">
                          <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block font-bold">
                            Completion Progress
                          </label>
                          <span className="text-xs font-mono text-blue-400 font-bold">{editingProj.progress}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={editingProj.progress}
                          onChange={(e) => setEditingProj({ ...editingProj, progress: Number(e.target.value) })}
                          className="w-full mt-2 accent-blue-500 cursor-pointer"
                        />
                      </div>
                      <VisibilityField
                        value={editingProj.visibility}
                        onChange={(visibility) => setEditingProj({ ...editingProj, visibility })}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5 font-bold">
                        Project Overview (Summary)
                      </label>
                      <textarea
                        rows={4}
                        value={editingProj.overview || ''}
                        onChange={(e) => setEditingProj({ ...editingProj, overview: e.target.value })}
                        placeholder="Provide a comprehensive summary of this research or game project..."
                        className="w-full px-4 py-3 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 leading-relaxed"
                      />
                    </div>
                  </div>
                )}

                {editorSubTab === 'tags' && (
                  <div className="space-y-5 animate-in fade-in duration-150">
                    <div>
                      <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1.5 font-bold">
                        Tech Architecture & Frameworks (Comma separated)
                      </label>
                      <input
                        type="text"
                        value={techStackInput}
                        onChange={(e) => setTechStackInput(e.target.value)}
                        placeholder="Luau, C++, Unity, ECS, AI..."
                        className="w-full px-4 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                      />
                    </div>

                    <div className="p-4 rounded-2xl bg-[#090D16] border border-white/10 space-y-3">
                      <label className="text-xs font-bold text-white block">Custom Badges & Tags</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={projTagInput}
                          onChange={(e) => setProjTagInput(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddProjTag(); } }}
                          placeholder="Type tag (e.g. Open Source, RPG, Multiplayer) and press Add..."
                          className="flex-1 px-4 py-2 rounded-xl bg-[#121826] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                        />
                        <button
                          type="button"
                          onClick={handleAddProjTag}
                          className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-glow"
                        >
                          Add Tag
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {editingProj.tags && editingProj.tags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#182234] border border-white/10 text-xs font-mono text-blue-300"
                          >
                            <span>{tag}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveProjTag(tag)}
                              className="text-red-400 hover:text-red-300"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {editorSubTab === 'docs' && (
                  <div className="animate-in fade-in duration-150">
                    <DocumentationExplorer
                      content={editingProj.detailedDocs || ''}
                      editable
                      onChange={(detailedDocs) => setEditingProj({ ...editingProj, detailedDocs })}
                    />
                  </div>
                )}

                {editorSubTab === 'media' && (
                  <div className="space-y-5 animate-in fade-in duration-150">
                    {/* Icon */}
                    <div className="p-4 rounded-2xl bg-[#090D16] border border-white/10 flex items-center justify-between gap-4">
                      <input ref={iconInputRef} type="file" accept="image/*" onChange={handleUploadProjIcon} className="hidden" />
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#121826] border border-white/15 p-1.5 flex items-center justify-center">
                          <StudioIcon src={editingProj.icon} alt="icon" fallbackType="sparkles" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-white block">Project Icon</span>
                          <span className="text-[10px] text-[#94A3B8]">Upload image directly from device</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => iconInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 text-xs font-semibold hover:bg-blue-600 hover:text-white transition-all"
                      >
                        Upload Icon
                      </button>
                    </div>

                    {/* Screenshots */}
                    <div className="p-4 rounded-2xl bg-[#090D16] border border-white/10 space-y-3">
                      <input ref={galleryInputRef} type="file" multiple accept="image/*" onChange={handleUploadGallery} className="hidden" />
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-xs font-bold text-white block">Visual Screenshots</span>
                          <span className="text-[10px] text-[#94A3B8]">{editingProj.galleryImages?.length || 0} images uploaded</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => galleryInputRef.current?.click()}
                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600/20 text-indigo-300 border border-indigo-500/30 text-xs hover:bg-indigo-600 hover:text-white transition-all"
                        >
                          Add Images
                        </button>
                      </div>

                      {editingProj.galleryImages && editingProj.galleryImages.length > 0 && (
                        <div className="grid grid-cols-4 gap-2 pt-2">
                          {editingProj.galleryImages.map((img, i) => (
                            <div key={i} className="relative group rounded-xl overflow-hidden border border-white/10 aspect-video bg-black">
                              <img src={img} alt="p" className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={() => setEditingProj({ ...editingProj, galleryImages: editingProj.galleryImages?.filter((_, idx) => idx !== i) })}
                                className="absolute top-1 right-1 p-1 rounded bg-red-600 text-white opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Attachments */}
                    <div className="p-4 rounded-2xl bg-[#090D16] border border-white/10 space-y-3">
                      <input ref={docInputRef} type="file" multiple onChange={handleUploadAttachment} className="hidden" />
                      <div className="flex justify-between items-center">
                        <div>
                          <span className="text-xs font-bold text-white block">Downloadable Files & Resources</span>
                          <span className="text-[10px] text-[#94A3B8]">{editingProj.attachments?.length || 0} files attached</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => docInputRef.current?.click()}
                          className="px-3.5 py-1.5 rounded-xl bg-cyan-600/20 text-cyan-300 border border-cyan-500/30 text-xs hover:bg-cyan-600 hover:text-white transition-all"
                        >
                          Upload Files
                        </button>
                      </div>

                      {editingProj.attachments && editingProj.attachments.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {editingProj.attachments.map((att, i) => (
                            <div key={i} className="flex justify-between items-center p-2.5 rounded-xl bg-[#121826] border border-white/10 text-xs">
                              <span className="text-white font-mono truncate">{att.name} {att.size && `(${att.size})`}</span>
                              <button
                                type="button"
                                onClick={() => setEditingProj({ ...editingProj, attachments: editingProj.attachments?.filter((_, idx) => idx !== i) })}
                                className="text-red-400 p-1 hover:text-red-300"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

              </div>
            </form>

            <div className="px-6 py-4 border-t border-white/10 bg-[#121826] flex items-center justify-between shrink-0">
              <span className="text-[11px] text-[#94A3B8] font-mono">
                Changes will sync instantly to all online clients.
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProj(null)}
                  className="px-5 py-2.5 rounded-xl border border-white/10 text-xs text-[#94A3B8] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveProject}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-glow transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>Save & Publish Project</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* MODAL EDIT / CREATE APP */}
      {editingApp && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="panel-surface my-4 max-h-[94vh] w-full max-w-5xl overflow-y-auto rounded-[2rem] border border-white/15 bg-[#121826] p-5 shadow-2xl sm:my-8 sm:p-8">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h2 className="text-xl font-bold text-white">
                {isCreatingApp ? 'Add New App' : `Edit App: ${editingApp.name}`}
              </h2>
              <button onClick={() => setEditingApp(null)} className="text-[#94A3B8] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveApp} className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1">
                    App Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingApp.name}
                    onChange={(e) => setEditingApp({ ...editingApp, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1">
                    Category *
                  </label>
                  <input
                    type="text"
                    required
                    value={editingApp.category}
                    onChange={(e) => setEditingApp({ ...editingApp, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1">
                    App Status *
                  </label>
                  <select
                    value={editingApp.status || 'Ready'}
                    onChange={(e) => setEditingApp({ ...editingApp, status: e.target.value as AppProjectStatus })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="Ready">Ready</option>
                    <option value="In Development">In Development</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Discontinued">Discontinued</option>
                  </select>
                </div>
                <div>
                  <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1">
                    Version
                  </label>
                  <input
                    type="text"
                    required
                    value={editingApp.version}
                    onChange={(e) => setEditingApp({ ...editingApp, version: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                </div>
                <VisibilityField
                  value={editingApp.visibility}
                  onChange={(visibility) => setEditingApp({ ...editingApp, visibility })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              {/* Download Toggle */}
              <div className="p-4 rounded-2xl bg-[#090D16] border border-blue-500/20 shadow-glow flex items-center justify-between">
                <div>
                  <label className="text-xs font-bold text-white block">Download Button Status</label>
                  <p className="text-[10px] text-[#94A3B8]">
                    {editingApp.downloadEnabled !== false 
                      ? 'Download is currently ENABLED for users on App Store' 
                      : 'Download is currently PAUSED / DISABLED on App Store'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingApp({ ...editingApp, downloadEnabled: editingApp.downloadEnabled === false ? true : false })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#121826] border border-white/10 hover:border-blue-500/40 transition-all font-mono text-xs"
                >
                  {editingApp.downloadEnabled !== false ? (
                    <>
                      <span className="text-emerald-400 font-bold">ACTIVE</span>
                      <ToggleRight className="w-6 h-6 text-emerald-400" />
                    </>
                  ) : (
                    <>
                      <span className="text-[#94A3B8] font-bold">PAUSED</span>
                      <ToggleLeft className="w-6 h-6 text-[#94A3B8]" />
                    </>
                  )}
                </button>
              </div>

              {/* App Tags */}
              <div className="p-4 rounded-2xl bg-[#090D16] border border-white/10 space-y-3">
                <div className="flex items-center gap-2">
                  <TagIcon className="w-4 h-4 text-blue-400" />
                  <label className="text-xs font-bold text-white">App Custom Tags</label>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={appTagInput}
                    onChange={(e) => setAppTagInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddAppTag(); } }}
                    placeholder="Type tag (e.g. IDE, AI, Plugin) and press Add..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[#121826] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddAppTag}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-glow"
                  >
                    Add Tag
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {editingApp.tags && editingApp.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#182234] border border-white/10 text-xs font-mono text-blue-300"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveAppTag(tag)}
                        className="text-red-400 hover:text-red-300"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* Upload App Icon */}
              <div className="p-3.5 rounded-2xl bg-[#090D16] border border-white/10 flex items-center justify-between">
                <input ref={appIconInputRef} type="file" accept="image/*" onChange={handleUploadAppIcon} className="hidden" />
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#121826] border border-white/15 p-1.5 flex items-center justify-center">
                    <StudioIcon src={editingApp.icon} alt="icon" fallbackType="cpu" />
                  </div>
                  <span className="text-xs font-bold text-white">App Icon</span>
                </div>
                <button
                  type="button"
                  onClick={() => appIconInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 text-xs font-semibold"
                >
                  Upload
                </button>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1">
                  Direct Download Package URL *
                </label>
                <input
                  type="url"
                  required
                  value={editingApp.downloadUrl}
                  onChange={(e) => setEditingApp({ ...editingApp, downloadUrl: e.target.value })}
                  placeholder="https://.../app-release.zip"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-wider text-[#94A3B8] font-mono block mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editingApp.description}
                  onChange={(e) => setEditingApp({ ...editingApp, description: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#090D16] border border-white/10 text-xs text-white focus:outline-none focus:border-blue-500"
                />
              </div>

              <section className="space-y-3 border-t border-white/10 pt-6">
                <div>
                  <h3 className="text-sm font-bold text-white">App documentation</h3>
                  <p className="mt-1 text-xs text-[#94A3B8]">Write Markdown, organize sections in Explorer, and preview before publishing.</p>
                </div>
                <DocumentationExplorer
                  content={editingApp.detailedDocs || ''}
                  editable
                  onChange={(detailedDocs) => setEditingApp((current) => current ? { ...current, detailedDocs } : current)}
                />
              </section>

              <div className="sticky bottom-0 flex justify-end gap-3 border-t border-white/10 bg-[#121826] pt-4">
                <button type="button" onClick={() => setEditingApp(null)} className="px-4 py-2 rounded-xl border border-white/10 text-xs text-[#94A3B8]">
                  Cancel
                </button>
                <button type="submit" className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs shadow-glow">
                  Save App
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
