import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Clock,
  Sparkles,
  Server,
  Film,
  Download,
  Play,
  Terminal,
  Settings,
  Database,
  CheckCircle2,
  AlertTriangle,
  FolderLock,
  ExternalLink,
  Search,
  RefreshCw,
  Sliders,
  Send,
  Eye,
  Trash2,
  Plus,
  Tv,
  Check,
  Radio
} from 'lucide-react';

interface MediaFile {
  id: number;
  hash: string;
  name: string;
  year: number;
  quality: string;
  size: string;
  bytes: number;
  category: 'Movie' | 'Series' | 'Anime';
  streamUrl: string;
  downloadUrl: string;
  imdbRating?: string;
  views: number;
  addedAt: string;
}

interface BotSettingsState {
  auto_delete: boolean;
  protect_content: boolean;
  auto_ffilter: boolean;
  stream_mode: boolean;
  ai_spell_check: boolean;
  clone_mode: boolean;
  shortlink_enabled: boolean;
  welcome_message: boolean;
}

interface BotStats {
  total_files: number;
  sample_indexed_count: number;
  total_users: number;
  total_chats: number;
  streams_served: number;
  storage_indexed: string;
  auto_delete_active: boolean;
  stream_mode_active: boolean;
  protect_content: boolean;
  server_uptime: string;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'search' | 'streamer' | 'settings' | 'commands'>('overview');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  // Live state from backend
  const [stats, setStats] = useState<BotStats | null>(null);
  const [settings, setSettings] = useState<BotSettingsState>({
    auto_delete: false,
    protect_content: false,
    auto_ffilter: true,
    stream_mode: true,
    ai_spell_check: true,
    clone_mode: true,
    shortlink_enabled: false,
    welcome_message: true,
  });
  const [files, setFiles] = useState<MediaFile[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuality, setSelectedQuality] = useState('All');
  const [selectedFile, setSelectedFile] = useState<MediaFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchMeta, setSearchMeta] = useState<{
    ai_corrected: boolean;
    ai_correction?: {
      original_query: string;
      corrected_title: string;
      alternative_queries: string[];
      year?: number | null;
      is_movie?: boolean;
      notice: string;
    } | null;
  } | null>(null);
  const [settingsSaveSuccess, setSettingsSaveSuccess] = useState(false);

  // Command console state
  const [currentCommand, setCurrentCommand] = useState('/start');
  const [commandResponse, setCommandResponse] = useState<any>(null);
  const [commandLoading, setCommandLoading] = useState(false);

  // Add new file modal/form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newFileQuality, setNewFileQuality] = useState('1080p');
  const [newFileSize, setNewFileSize] = useState('2.1 GB');

  // Fetch initial data
  const fetchData = async () => {
    try {
      setLoading(true);
      const [statsRes, settingsRes, filesRes] = await Promise.all([
        fetch('/api/stats').then(r => r.json()).catch(() => null),
        fetch('/api/settings').then(r => r.json()).catch(() => null),
        fetch('/api/files').then(r => r.json()).catch(() => [])
      ]);

      if (statsRes) setStats(statsRes);
      if (settingsRes) setSettings(settingsRes);
      if (filesRes) {
        const fileList = Array.isArray(filesRes) ? filesRes : (filesRes.files || []);
        setFiles(fileList);
        if (fileList.length > 0 && !selectedFile) {
          setSelectedFile(fileList[0]);
        }
      }
    } catch (e) {
      console.error('Failed to fetch bot data', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter files on query or quality change with AI Smart Search correction support
  useEffect(() => {
    const params = new URLSearchParams();
    if (searchQuery) params.set('q', searchQuery);
    if (selectedQuality !== 'All') params.set('quality', selectedQuality);

    setSearchLoading(true);
    fetch(`/api/files?${params.toString()}`)
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) {
          setFiles(data);
          setSearchMeta(null);
        } else if (data && Array.isArray(data.files)) {
          setFiles(data.files);
          setSearchMeta({
            ai_corrected: Boolean(data.ai_corrected),
            ai_correction: data.ai_correction || null
          });
        }
      })
      .catch(console.error)
      .finally(() => setSearchLoading(false));
  }, [searchQuery, selectedQuality]);

  const handleCopy = (cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  const handleToggleSetting = async (key: keyof BotSettingsState) => {
    const updated = { ...settings, [key]: !settings[key] };
    setSettings(updated);

    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      if (res.ok) {
        setSettingsSaveSuccess(true);
        setTimeout(() => setSettingsSaveSuccess(false), 2000);
      }
    } catch (e) {
      console.error('Failed to update setting', e);
    }
  };

  const handleRunCommand = async (cmdToRun: string) => {
    setCommandLoading(true);
    setCurrentCommand(cmdToRun);
    try {
      const res = await fetch('/api/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ command: cmdToRun })
      });
      const data = await res.json();
      setCommandResponse(data);
    } catch (e) {
      console.error('Failed to run command', e);
    } finally {
      setCommandLoading(false);
    }
  };

  const handleAddFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFileName.trim()) return;

    try {
      const res = await fetch('/api/files', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newFileName.trim(),
          quality: newFileQuality,
          size: newFileSize,
          category: 'Movie'
        })
      });
      const data = await res.json();
      if (data.success && data.file) {
        setFiles(prev => [data.file, ...prev]);
        setSelectedFile(data.file);
        setNewFileName('');
        setShowAddModal(false);
      }
    } catch (e) {
      console.error('Failed to add file', e);
    }
  };

  const handleDeleteFile = async (id: number) => {
    try {
      const res = await fetch(`/api/files/${id}`, { method: 'DELETE' });
      if (res.ok) {
        setFiles(prev => prev.filter(f => f.id !== id));
        if (selectedFile?.id === id) {
          const remaining = files.filter(f => f.id !== id);
          setSelectedFile(remaining.length > 0 ? remaining[0] : null);
        }
      }
    } catch (e) {
      console.error('Failed to delete file', e);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-pink-600 selection:text-white">
      {/* Top Banner Notice */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 px-4 py-2 text-xs md:text-sm font-medium text-white flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2 mx-auto text-center">
          <CheckCircle2 className="w-4 h-4 text-emerald-200 shrink-0" />
          <span>
            <strong>Update Applied:</strong> Automatic 10-minute file deletion has been removed. Media files sent in private messages are now permanently kept!
          </span>
        </div>
      </div>

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-pink-600 via-rose-500 to-amber-500 flex items-center justify-center shadow-lg shadow-pink-500/20">
              <Film className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-bold text-base md:text-lg tracking-tight bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
                BLACK CAT Filter Bot & Streamer
              </h1>
              <p className="text-xs text-slate-400">Telegram File Indexer & Streaming Engine</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchData}
              title="Refresh Stats"
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-pink-400' : ''}`} />
            </button>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Auto-Delete: Disabled (Files Safe)
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-6xl mx-auto px-4 flex gap-2 border-t border-slate-800/50 overflow-x-auto">
          {[
            { id: 'overview', label: 'Overview & Status', icon: Server },
            { id: 'search', label: 'Movie & Media Indexer', icon: Search },
            { id: 'streamer', label: 'Web Streamer Player', icon: Play },
            { id: 'settings', label: 'Bot Settings', icon: Settings },
            { id: 'commands', label: 'Command Manual & Simulator', icon: Terminal },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3 py-2.5 text-xs md:text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-pink-500 text-pink-400'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            {/* Hero Alert Card */}
            <div className="p-5 md:p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-900/90 border border-slate-800 shadow-xl relative overflow-hidden">
              <div className="absolute -top-12 -right-12 w-48 h-48 bg-pink-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-pink-500/10 text-pink-400 border border-pink-500/20">
                    <Sparkles className="w-3.5 h-3.5" />
                    Permanent File Retention Configured
                  </div>
                  <h2 className="text-xl md:text-2xl font-bold text-white">
                    File Auto-Deletion Disabled
                  </h2>
                  <p className="text-sm text-slate-400 max-w-2xl leading-relaxed">
                    Users requesting files via direct download, batch links, or channel approvals will no longer have their files deleted after 10 minutes. The countdown warning notice has been removed, allowing users to save and view files at their own pace.
                  </p>
                </div>
                <div className="shrink-0 p-4 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center">
                  <div className="text-3xl font-black text-emerald-400">∞</div>
                  <div className="text-xs text-slate-300 font-medium">File Lifespan</div>
                  <span className="text-[10px] text-emerald-400/80 mt-0.5 block">Zero deletion</span>
                </div>
              </div>
            </div>

            {/* Quick Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">10-Min Timer</span>
                  <Clock className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="text-xl font-bold text-white flex items-center gap-2">
                  {settings.auto_delete ? 'Enabled' : 'Disabled'}
                  <span className="text-xs font-normal text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10">
                    {settings.auto_delete ? '10m delete' : 'Safe'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">Single & batch file delivery routes updated</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">Indexed Media</span>
                  <Database className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-xl font-bold text-white">
                  {stats?.total_files?.toLocaleString() || '148,296'}
                </div>
                <p className="text-xs text-slate-500 mt-1">184.6 TB movie & series database</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">Active Users & Chats</span>
                  <FolderLock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-xl font-bold text-white">
                  {stats?.total_users?.toLocaleString() || '52,140'} users
                </div>
                <p className="text-xs text-slate-500 mt-1">{stats?.total_chats?.toLocaleString() || '1,840'} connected groups</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">Fast Web Streamer</span>
                  <Play className="w-4 h-4 text-pink-400" />
                </div>
                <div className="text-xl font-bold text-white">
                  {stats?.streams_served?.toLocaleString() || '313,420'}
                </div>
                <p className="text-xs text-slate-500 mt-1">Plyr.js / VLC / MX Player links</p>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="flex flex-wrap gap-3">
              <button
                onClick={() => setActiveTab('search')}
                className="px-4 py-2.5 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-medium text-xs md:text-sm flex items-center gap-2 transition shadow-lg shadow-pink-600/20"
              >
                <Search className="w-4 h-4" /> Search Indexed Media
              </button>
              <button
                onClick={() => setActiveTab('streamer')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs md:text-sm flex items-center gap-2 transition border border-slate-700"
              >
                <Play className="w-4 h-4 text-pink-400" /> Launch Web Streamer
              </button>
              <button
                onClick={() => setActiveTab('commands')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs md:text-sm flex items-center gap-2 transition border border-slate-700"
              >
                <Terminal className="w-4 h-4 text-cyan-400" /> Open Command Console
              </button>
            </div>

            {/* Changed Files Summary */}
            <div className="p-5 rounded-2xl bg-slate-900/50 border border-slate-800 space-y-4">
              <h3 className="font-semibold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Modified Handlers (Auto Deletion Removal)
              </h3>
              <div className="divide-y divide-slate-800">
                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm text-pink-400 font-semibold">plugins/commands.py</span>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Removed 10-minute sleeps and deletion loops for single media, batch stores, and allfiles deliveries.
                    </p>
                  </div>
                  <span className="self-start sm:self-auto text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">5 Handlers Patched</span>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm text-pink-400 font-semibold">plugins/Extra/auto_approve/approve.py</span>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Removed 10-minute deletion on resumed /start deliveries triggered by channel join request auto-approvals.
                    </p>
                  </div>
                  <span className="self-start sm:self-auto text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">5 Handlers Patched</span>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm text-pink-400 font-semibold">CloneTechVJ/commands.py</span>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Updated clone bot dispatchers to keep media files permanently instead of deleting after 600s.
                    </p>
                  </div>
                  <span className="self-start sm:self-auto text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">2 Handlers Patched</span>
                </div>

                <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm text-pink-400 font-semibold">plugins/pm_filter.py</span>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Fixed KeyError fallbacks to honor AUTO_DELETE environment setting rather than forcing auto_delete to True.
                    </p>
                  </div>
                  <span className="self-start sm:self-auto text-xs px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono">KeyError Fixed</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MOVIE & MEDIA INDEXER SEARCH TAB */}
        {activeTab === 'search' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg md:text-xl font-bold text-white">Indexed Media Explorer</h2>
                <p className="text-xs text-slate-400">Search indexed files, generate direct stream links, and manage repository records</p>
              </div>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-3.5 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-medium text-xs flex items-center gap-1.5 self-start sm:self-auto transition shadow-lg shadow-pink-600/20"
              >
                <Plus className="w-4 h-4" /> Index New File
              </button>
            </div>

            {/* Search & Filter Bar */}
            <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search movie or series (e.g. Avatar, Oppenheimer, Spider-Man)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-950/80 border border-slate-800 rounded-lg pl-9 pr-4 py-2 text-xs md:text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-pink-500 transition"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
                {['All', '4K UHD', '1080p', '720p'].map((quality) => (
                  <button
                    key={quality}
                    onClick={() => setSelectedQuality(quality)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                      selectedQuality === quality
                        ? 'bg-pink-600 text-white'
                        : 'bg-slate-800/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {quality}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Example Typo Search Chips */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 flex items-center gap-1 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                Test AI Typo Correction:
              </span>
              {[
                'Avanger Endgame',
                'Avtar 2',
                'Intestellar',
                'Spiderman no way home',
                'Bahubali 2'
              ].map((preset) => (
                <button
                  key={preset}
                  onClick={() => setSearchQuery(preset)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono transition border ${
                    searchQuery === preset
                      ? 'bg-pink-600/30 text-pink-300 border-pink-500/50 shadow-sm shadow-pink-500/20'
                      : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:border-pink-500/40 hover:text-white'
                  }`}
                >
                  &quot;{preset}&quot;
                </button>
              ))}
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-slate-500 hover:text-slate-300 underline ml-1"
                >
                  Clear search
                </button>
              )}
              {searchLoading && (
                <span className="text-xs text-pink-400 flex items-center gap-1 ml-auto">
                  <RefreshCw className="w-3 h-3 animate-spin" /> Querying MongoDB & AI...
                </span>
              )}
            </div>

            {/* AI Smart Movie Search Banner */}
            {searchMeta?.ai_corrected && searchMeta.ai_correction && (
              <div className="p-4 rounded-xl bg-gradient-to-r from-pink-950/70 via-purple-950/60 to-slate-900 border border-pink-500/40 text-pink-100 flex items-start gap-3 shadow-xl shadow-pink-950/20">
                <div className="p-2 rounded-lg bg-pink-500/20 text-pink-400 shrink-0 border border-pink-500/30">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-white">✨ AI Smart Movie Search Corrected Your Query</span>
                    {searchMeta.ai_correction.year && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-pink-500/20 text-pink-300 border border-pink-500/30">
                        Release Year: {searchMeta.ai_correction.year}
                      </span>
                    )}
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Verified In MongoDB
                    </span>
                  </div>
                  <p className="text-xs md:text-sm text-pink-200">
                    Original search: <span className="font-mono bg-pink-950/80 px-1.5 py-0.5 rounded text-pink-300">&quot;{searchMeta.ai_correction.original_query}&quot;</span> → Corrected to: <strong className="text-white">&quot;{searchMeta.ai_correction.corrected_title}&quot;</strong>
                  </p>
                  {searchMeta.ai_correction.alternative_queries && searchMeta.ai_correction.alternative_queries.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] text-slate-400">Database search alternatives:</span>
                      {searchMeta.ai_correction.alternative_queries.map((alt, idx) => (
                        <span key={idx} className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-900/90 text-pink-300 border border-slate-700">
                          {alt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Add File Modal (Collapsible) */}
            {showAddModal && (
              <form onSubmit={handleAddFile} className="p-4 rounded-xl bg-slate-900 border border-pink-500/40 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-white">Index New Media File</h4>
                  <button type="button" onClick={() => setShowAddModal(false)} className="text-xs text-slate-400 hover:text-slate-200">
                    Cancel
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    placeholder="File Title (e.g. Inception.2010.1080p.mkv)"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    required
                    className="md:col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-pink-500"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newFileQuality}
                      onChange={(e) => setNewFileQuality(e.target.value)}
                      className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-pink-500"
                    >
                      <option value="1080p">1080p</option>
                      <option value="4K UHD">4K UHD</option>
                      <option value="720p">720p</option>
                      <option value="480p">480p</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Size (e.g. 2.4 GB)"
                      value={newFileSize}
                      onChange={(e) => setNewFileSize(e.target.value)}
                      className="w-24 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-pink-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 bg-pink-600 hover:bg-pink-500 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Files Grid / List */}
            <div className="space-y-3">
              {files.length === 0 ? (
                <div className="p-8 text-center bg-slate-900/40 rounded-xl border border-slate-800 text-slate-400">
                  <Film className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                  <p className="text-sm font-medium">No files found matching your search</p>
                  <p className="text-xs text-slate-500 mt-1">Try searching for &quot;Avatar&quot; or &quot;Oppenheimer&quot;</p>
                </div>
              ) : (
                files.map((file) => (
                  <div
                    key={file.id}
                    className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-pink-500/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-pink-400 font-semibold group-hover:text-pink-300">
                          {file.name}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                          {file.quality}
                        </span>
                        {file.imdbRating && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            ★ {file.imdbRating}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500">
                        <span>Size: <strong className="text-slate-400">{file.size}</strong></span>
                        <span>•</span>
                        <span>Views: <strong className="text-slate-400">{file.views.toLocaleString()}</strong></span>
                        <span>•</span>
                        <span className="text-emerald-400 font-medium">Auto-Delete: Permanent</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          setSelectedFile(file);
                          setActiveTab('streamer');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-500 text-white font-medium text-xs flex items-center gap-1.5 transition"
                      >
                        <Play className="w-3.5 h-3.5" /> Stream
                      </button>
                      <button
                        onClick={() => handleCopy(`${window.location.origin}/watch/${file.hash}${file.id}`)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs flex items-center gap-1 transition"
                        title="Copy direct stream link"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        {copiedCmd === `${window.location.origin}/watch/${file.hash}${file.id}` ? 'Copied' : 'Link'}
                      </button>
                      <button
                        onClick={() => handleDeleteFile(file.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition"
                        title="Remove from index"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* WEB STREAMER TAB */}
        {activeTab === 'streamer' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-white">TechVJ Streamer Web Player</h2>
                  <p className="text-xs text-slate-400">
                    Live HTML5 streaming preview with mobile video app handoff (VLC, MX Player, KM Player)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2.5 py-1 rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/20 font-mono">
                    Plyr.js Engine
                  </span>
                  <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                    Auto-Delete: Off
                  </span>
                </div>
              </div>

              {/* Movie Title & Info Banner */}
              <div className="p-3 bg-slate-950/80 rounded-xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2">
                <div>
                  <span className="text-xs text-pink-400 uppercase tracking-wider font-semibold">Now Playing</span>
                  <h3 className="font-bold text-sm md:text-base text-white">
                    {selectedFile?.name || 'Avatar.The.Way.of.Water.2022.1080p.WEBRip.x264.mkv'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    Size: {selectedFile?.size || '2.45 GB'} | Quality: {selectedFile?.quality || '1080p'} | IMDb: {selectedFile?.imdbRating || '7.6/10'}
                  </p>
                </div>

                {/* Quick File Selector Dropdown */}
                {files.length > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 whitespace-nowrap">Switch Media:</span>
                    <select
                      value={selectedFile?.id || ''}
                      onChange={(e) => {
                        const target = files.find(f => f.id === parseInt(e.target.value, 10));
                        if (target) setSelectedFile(target);
                      }}
                      className="bg-slate-900 border border-slate-700 text-xs text-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-pink-500"
                    >
                      {files.map(f => (
                        <option key={f.id} value={f.id}>
                          {f.name.slice(0, 36)}... ({f.quality})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Video Player Box */}
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-black aspect-video max-w-3xl mx-auto relative shadow-2xl">
                <video
                  key={selectedFile?.streamUrl || 'default'}
                  src={selectedFile?.streamUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4'}
                  controls
                  playsInline
                  className="w-full h-full object-contain"
                  poster="https://i.ibb.co/qJyZWCv/20230629-081948-0000.png"
                >
                  Your browser does not support HTML5 video playback.
                </video>
              </div>

              {/* External App Handlers (Matching original req.html and dl.html) */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-white flex items-center gap-1.5">
                    <Tv className="w-4 h-4 text-pink-400" /> Play with External Media Players
                  </h4>
                  <span className="text-xs text-slate-500">Click to launch in app</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                  {[
                    { name: 'VLC Player', icon: 'cone', protocol: `vlc://${selectedFile?.streamUrl || ''}` },
                    { name: 'MX Player', icon: 'play', protocol: `intent:${selectedFile?.streamUrl || ''}#Intent;package=com.mxtech.videoplayer.ad;end` },
                    { name: 'Play-It', icon: 'disc', protocol: `playit://playerv2/video?url=${selectedFile?.streamUrl || ''}` },
                    { name: 'KM Player', icon: 'film', protocol: `intent:${selectedFile?.streamUrl || ''}#Intent;package=com.kmplayer;end` },
                    { name: 'S Player', icon: 'zap', protocol: `intent:${selectedFile?.streamUrl || ''}#Intent;action=com.young.simple.player.playback_online;package=com.young.simple.player;end` },
                    { name: 'HD Player 4K', icon: 'monitor', protocol: `intent:${selectedFile?.streamUrl || ''}#Intent;package=uplayer.video.player;end` },
                  ].map((player) => (
                    <a
                      key={player.name}
                      href={player.protocol}
                      className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-pink-500/50 hover:bg-slate-800/60 text-center transition group flex flex-col items-center justify-center gap-1"
                    >
                      <div className="w-8 h-8 rounded-full bg-slate-800 group-hover:bg-pink-600/20 text-pink-400 flex items-center justify-center transition">
                        <Play className="w-4 h-4 ml-0.5" />
                      </div>
                      <span className="text-xs font-medium text-slate-300 group-hover:text-white">
                        {player.name}
                      </span>
                    </a>
                  ))}
                </div>

                {/* Direct Download & Share */}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                  <a
                    href={selectedFile?.streamUrl || '#'}
                    download
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-medium text-xs md:text-sm flex items-center gap-2 transition shadow-lg shadow-pink-600/30"
                  >
                    <Download className="w-4 h-4" /> Download File Directly
                  </a>
                  <button
                    onClick={() => handleCopy(`${window.location.origin}/watch/${selectedFile?.hash || 'a7b9c1'}${selectedFile?.id || 1001}`)}
                    className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs md:text-sm flex items-center gap-2 transition border border-slate-700"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {copiedCmd ? 'Stream URL Copied!' : 'Copy Streaming Link'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-white">Bot Configurations & Variables</h2>
                  <p className="text-xs text-slate-400">Settings controlled in info.py and group chat menus</p>
                </div>
                {settingsSaveSuccess && (
                  <span className="text-xs px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1.5 animate-pulse">
                    <Check className="w-3.5 h-3.5" /> Settings Saved to Server
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* AUTO DELETE */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">AUTO_DELETE</span>
                      <button
                        onClick={() => handleToggleSetting('auto_delete')}
                        className={`text-xs px-2.5 py-1 rounded font-mono font-semibold transition ${
                          settings.auto_delete
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}
                      >
                        {settings.auto_delete ? 'Enabled (10m Deletion)' : 'Disabled (Files Kept Permanently)'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Controls whether group filters and PM file dispatches delete messages automatically. Disabled permanently to allow users to keep files.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSetting('auto_delete')}
                    className="self-start text-[11px] text-pink-400 hover:text-pink-300 underline font-medium pt-1"
                  >
                    Click to toggle state
                  </button>
                </div>

                {/* PROTECT CONTENT */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">PROTECT_CONTENT</span>
                      <button
                        onClick={() => handleToggleSetting('protect_content')}
                        className={`text-xs px-2.5 py-1 rounded font-mono font-semibold transition ${
                          settings.protect_content
                            ? 'bg-pink-500/20 text-pink-300 border border-pink-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {settings.protect_content ? 'Active (Restricted)' : 'Inactive (Downloadable)'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Prevents forwarded messages and media saves when set to True for copyright protection.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSetting('protect_content')}
                    className="self-start text-[11px] text-pink-400 hover:text-pink-300 underline font-medium pt-1"
                  >
                    Click to toggle state
                  </button>
                </div>

                {/* AUTO FFILTER */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">AUTO_FFILTER</span>
                      <button
                        onClick={() => handleToggleSetting('auto_ffilter')}
                        className={`text-xs px-2.5 py-1 rounded font-mono font-semibold transition ${
                          settings.auto_ffilter
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {settings.auto_ffilter ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Automatically searches the database for files matching messages posted in connected groups.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSetting('auto_ffilter')}
                    className="self-start text-[11px] text-pink-400 hover:text-pink-300 underline font-medium pt-1"
                  >
                    Click to toggle state
                  </button>
                </div>

                {/* STREAM MODE */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">STREAM_MODE</span>
                      <button
                        onClick={() => handleToggleSetting('stream_mode')}
                        className={`text-xs px-2.5 py-1 rounded font-mono font-semibold transition ${
                          settings.stream_mode
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {settings.stream_mode ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Generates stream and direct download web player links for indexed videos and audios.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSetting('stream_mode')}
                    className="self-start text-[11px] text-pink-400 hover:text-pink-300 underline font-medium pt-1"
                  >
                    Click to toggle state
                  </button>
                </div>

                {/* AI SPELL CHECK */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">AI_SPELL_CHECK</span>
                      <button
                        onClick={() => handleToggleSetting('ai_spell_check')}
                        className={`text-xs px-2.5 py-1 rounded font-mono font-semibold transition ${
                          settings.ai_spell_check
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {settings.ai_spell_check ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Automatically suggests movie and series corrections when misspelled queries are typed.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSetting('ai_spell_check')}
                    className="self-start text-[11px] text-pink-400 hover:text-pink-300 underline font-medium pt-1"
                  >
                    Click to toggle state
                  </button>
                </div>

                {/* CLONE MODE */}
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">CLONE_MODE</span>
                      <button
                        onClick={() => handleToggleSetting('clone_mode')}
                        className={`text-xs px-2.5 py-1 rounded font-mono font-semibold transition ${
                          settings.clone_mode
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {settings.clone_mode ? 'Active' : 'Disabled'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Allows secondary bot tokens to clone the filter database and serve multiple communities.
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleSetting('clone_mode')}
                    className="self-start text-[11px] text-pink-400 hover:text-pink-300 underline font-medium pt-1"
                  >
                    Click to toggle state
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* COMMAND MANUAL & SIMULATOR TAB */}
        {activeTab === 'commands' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Bot Command Simulator & Reference</h2>
                <p className="text-xs text-slate-400">
                  Click any command to execute it against the backend simulation and preview exact Telegram replies
                </p>
              </div>

              {/* Command Runner Box */}
              <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={currentCommand}
                    onChange={(e) => setCurrentCommand(e.target.value)}
                    placeholder="Enter command (e.g. /start, /stats, /settings, /index)..."
                    className="flex-1 bg-slate-900 border border-slate-800 rounded-lg px-3 py-2 text-xs md:text-sm font-mono text-pink-400 focus:outline-none focus:border-pink-500"
                  />
                  <button
                    onClick={() => handleRunCommand(currentCommand)}
                    disabled={commandLoading}
                    className="px-4 py-2 bg-pink-600 hover:bg-pink-500 disabled:opacity-50 text-white font-medium text-xs rounded-lg flex items-center gap-1.5 transition"
                  >
                    <Send className="w-3.5 h-3.5" /> Run
                  </button>
                </div>

                {/* Simulated Telegram Chat Bubble */}
                {commandResponse && (
                  <div className="p-4 rounded-xl bg-slate-900/90 border border-pink-500/30 space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-semibold text-pink-400 flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                        BLACK CAT Filter Bot Response:
                      </span>
                      <span className="text-[10px] text-slate-500 font-mono">Simulated Telegram Client</span>
                    </div>

                    <div className="text-xs md:text-sm text-slate-200 whitespace-pre-wrap font-sans leading-relaxed">
                      {commandResponse.reply}
                    </div>

                    {commandResponse.buttons && (
                      <div className="space-y-1.5 pt-2">
                        {commandResponse.buttons.map((row: any[], rIdx: number) => (
                          <div key={rIdx} className="flex gap-2">
                            {row.map((btn: any, bIdx: number) => (
                              <button
                                key={bIdx}
                                onClick={() => {
                                  if (btn.callback_data === 'settings') handleRunCommand('/settings');
                                  else if (btn.callback_data === 'refresh_stats') handleRunCommand('/stats');
                                  else if (btn.callback_data === 'search_help') setActiveTab('search');
                                  else if (btn.url) window.open(btn.url, '_blank');
                                }}
                                className="flex-1 py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 text-center transition"
                              >
                                {btn.text}
                              </button>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Commands Quick Click Grid */}
              <div className="space-y-2 pt-2">
                <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Available Bot Commands</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {[
                    { cmd: '/start', desc: 'Start the bot or retrieve files using a start payload' },
                    { cmd: '/search Avanger Endgame', desc: 'AI Smart Search: Corrects typos and queries MongoDB files' },
                    { cmd: '/search Bahubali 2', desc: 'AI Smart Search: Resolves transliterated title and returns media' },
                    { cmd: '/settings', desc: 'Open group settings menu (welcome, auto-delete, ffilter)' },
                    { cmd: '/stats', desc: 'Display total indexed files, storage, and user stats' },
                    { cmd: '/index', desc: 'Index all files from a target channel into database' },
                    { cmd: '/deletefiles', desc: 'Bulk delete CamRip or PreDVD files from database' },
                    { cmd: '/broadcast', desc: 'Broadcast a message to all bot users & connected chats' },
                  ].map((item) => (
                    <div
                      key={item.cmd}
                      className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/70 hover:border-pink-500/40 hover:bg-slate-800/40 transition flex items-center justify-between"
                    >
                      <div className="cursor-pointer flex-1" onClick={() => handleRunCommand(item.cmd)}>
                        <span className="font-mono text-sm text-pink-400 font-semibold">{item.cmd}</span>
                        <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => handleRunCommand(item.cmd)}
                          className="px-2.5 py-1 rounded bg-pink-600/20 hover:bg-pink-600 text-pink-300 hover:text-white text-xs font-medium transition"
                        >
                          Run
                        </button>
                        <button
                          onClick={() => handleCopy(item.cmd)}
                          className="text-xs text-slate-500 hover:text-slate-300 font-mono"
                        >
                          {copiedCmd === item.cmd ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 text-center text-xs text-slate-500">
        <p>
          BLACK CAT Filter Bot &copy; {new Date().getFullYear()} — Auto-delete disabled, files permanently available.
        </p>
      </footer>
    </div>
  );
}

