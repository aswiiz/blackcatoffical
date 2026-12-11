import React, { useState } from 'react';
import {
  ShieldCheck,
  FileCheck,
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
  ExternalLink
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'settings' | 'commands' | 'streamer'>('overview');
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const handleCopy = (cmd: string) => {
    navigator.clipboard.writeText(cmd);
    setCopiedCmd(cmd);
    setTimeout(() => setCopiedCmd(null), 2000);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-pink-600 selection:text-white">
      {/* Top Banner Notice */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 px-4 py-2 text-xs md:text-sm font-medium text-white flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2 mx-auto">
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
            { id: 'settings', label: 'Bot Settings', icon: Settings },
            { id: 'commands', label: 'Command Manual', icon: Terminal },
            { id: 'streamer', label: 'Web Streamer', icon: Play },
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
                <div className="shrink-0 p-3 bg-slate-800/80 rounded-xl border border-slate-700/60 text-center">
                  <div className="text-2xl font-black text-emerald-400">∞</div>
                  <div className="text-xs text-slate-400">File Lifespan</div>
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
                  Disabled
                  <span className="text-xs font-normal text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10">Zero deletion</span>
                </div>
                <p className="text-xs text-slate-500 mt-1">Single & batch file delivery routes updated</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">Database Engine</span>
                  <Database className="w-4 h-4 text-cyan-400" />
                </div>
                <div className="text-xl font-bold text-white">MongoDB Motor</div>
                <p className="text-xs text-slate-500 mt-1">Async user & channel filter store</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">Security Mode</span>
                  <FolderLock className="w-4 h-4 text-amber-400" />
                </div>
                <div className="text-xl font-bold text-white">Protect Content</div>
                <p className="text-xs text-slate-500 mt-1">Configurable forwarding guard</p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 hover:border-slate-700 transition">
                <div className="flex items-center justify-between text-slate-400 mb-2">
                  <span className="text-xs uppercase tracking-wider font-semibold">Fast Web Streamer</span>
                  <Play className="w-4 h-4 text-pink-400" />
                </div>
                <div className="text-xl font-bold text-white">Active</div>
                <p className="text-xs text-slate-500 mt-1">Plyr.js web playback server</p>
              </div>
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

        {activeTab === 'settings' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
              <div>
                <h2 className="text-lg font-bold text-white">Bot Configurations & Variables</h2>
                <p className="text-xs text-slate-400">Settings controlled in info.py and group chat menus</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">AUTO_DELETE</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">False (Default)</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Controls whether group filters delete messages. When set to False, filter responses remain permanently in the chat.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">PROTECT_CONTENT</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">Configurable</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Prevents forwarded messages and media downloads when set to True for copyright protection.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">AUTO_FFILTER</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">True</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Automatically searches the database for files matching messages posted in connected groups.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-white">STREAM_MODE</span>
                    <span className="text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">True</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Generates stream and direct download web player links for indexed videos and audios.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'commands' && (
          <div className="space-y-4 animate-in fade-in duration-300">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800">
              <h2 className="text-lg font-bold text-white mb-1">Bot Commands Quick Reference</h2>
              <p className="text-xs text-slate-400 mb-4">Click any command to copy it to clipboard</p>

              <div className="space-y-2">
                {[
                  { cmd: '/start', desc: 'Start the bot or retrieve files using a start payload' },
                  { cmd: '/settings', desc: 'Open group settings menu (welcome, auto-delete, ffilter)' },
                  { cmd: '/stats', desc: 'Display total indexed files and user stats' },
                  { cmd: '/index', desc: 'Index all files from a target channel into database' },
                  { cmd: '/delete', desc: 'Delete a specific file from database' },
                  { cmd: '/deletefiles', desc: 'Bulk delete CamRip or PreDVD files from database' },
                  { cmd: '/set_template', desc: 'Set custom IMDb layout template for movie results' },
                  { cmd: '/broadcast', desc: 'Broadcast a message to all bot users' },
                ].map((item) => (
                  <div
                    key={item.cmd}
                    onClick={() => handleCopy(item.cmd)}
                    className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/70 hover:border-pink-500/40 hover:bg-slate-800/40 cursor-pointer transition flex items-center justify-between"
                  >
                    <div>
                      <span className="font-mono text-sm text-pink-400 font-semibold">{item.cmd}</span>
                      <p className="text-xs text-slate-400 mt-0.5">{item.desc}</p>
                    </div>
                    <span className="text-xs text-slate-500 font-mono">
                      {copiedCmd === item.cmd ? 'Copied!' : 'Copy'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'streamer' && (
          <div className="space-y-6 animate-in fade-in duration-300">
            <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-white">Streamer Web Player Mockup</h2>
                  <p className="text-xs text-slate-400">Preview of the built-in video streaming and download page</p>
                </div>
                <span className="text-xs px-2.5 py-1 rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/20 font-mono">
                  TechVJ / Plyr.js
                </span>
              </div>

              {/* Player Mockup Container */}
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-black aspect-video max-w-2xl mx-auto flex flex-col items-center justify-center p-6 text-center relative group">
                <div className="w-16 h-16 rounded-full bg-pink-600/80 group-hover:bg-pink-600 transition flex items-center justify-center shadow-lg shadow-pink-500/30 cursor-pointer">
                  <Play className="w-8 h-8 text-white ml-1" />
                </div>
                <h4 className="font-bold text-sm md:text-base text-white mt-4">
                  Avatar.The.Way.of.Water.2022.1080p.WEBRip.x264.mkv
                </h4>
                <p className="text-xs text-slate-400 mt-1">Size: 2.45 GB | Quality: 1080p | Stream Ready</p>

                <div className="mt-4 flex gap-3">
                  <button className="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-500 text-white font-medium text-xs flex items-center gap-1.5 transition">
                    <Download className="w-3.5 h-3.5" /> Fast Download
                  </button>
                  <button className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs flex items-center gap-1.5 transition">
                    <ExternalLink className="w-3.5 h-3.5" /> Watch Online
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-4 text-center text-xs text-slate-500">
        <p>BLACK CAT Filter Bot &copy; {new Date().getFullYear()} — Auto-delete disabled, files permanently available.</p>
      </footer>
    </div>
  );
}
