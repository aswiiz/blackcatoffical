import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env'), override: true });
dotenv.config({ override: true });

// Helper to get Gemini API client dynamically
function getAiClient() {
  const geminiApiKey = process.env.GEMINI_API_KEY || '';
  if (!geminiApiKey) return null;
  return new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const geminiModel = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

// In-memory cache for AI movie corrections
const aiSearchCache = new Map<string, {
  original_query: string;
  corrected_title: string;
  alternative_queries: string[];
  year: number | null;
  is_movie: boolean;
  timestamp: number;
}>();

// In-memory bot settings
interface BotSettings {
  auto_delete: boolean;
  protect_content: boolean;
  auto_ffilter: boolean;
  stream_mode: boolean;
  ai_spell_check: boolean;
  clone_mode: boolean;
  shortlink_enabled: boolean;
  welcome_message: boolean;
}

let botSettings: BotSettings = {
  auto_delete: false, // 10-minute auto delete disabled permanently
  protect_content: false,
  auto_ffilter: true,
  stream_mode: true,
  ai_spell_check: true,
  clone_mode: true,
  shortlink_enabled: false,
  welcome_message: true,
};

// In-memory indexed files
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

let indexedFiles: MediaFile[] = [
  {
    id: 1001,
    hash: 'a7b9c1',
    name: 'Avatar.The.Way.of.Water.2022.1080p.WEBRip.x264.mkv',
    year: 2022,
    quality: '1080p',
    size: '2.45 GB',
    bytes: 2630667468,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    downloadUrl: '/api/download/1001',
    imdbRating: '7.6/10',
    views: 12450,
    addedAt: '2026-03-10'
  },
  {
    id: 1002,
    hash: 'b3f8d2',
    name: 'Oppenheimer.2023.2160p.UHD.HDR.x265.mkv',
    year: 2023,
    quality: '4K UHD',
    size: '6.80 GB',
    bytes: 7301444403,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    downloadUrl: '/api/download/1002',
    imdbRating: '8.9/10',
    views: 18920,
    addedAt: '2026-03-08'
  },
  {
    id: 1003,
    hash: 'c8e1a4',
    name: 'Interstellar.2014.IMAX.1080p.BluRay.DTS.x264.mkv',
    year: 2014,
    quality: '1080p',
    size: '3.12 GB',
    bytes: 3350074490,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    downloadUrl: '/api/download/1003',
    imdbRating: '8.7/10',
    views: 34100,
    addedAt: '2026-03-01'
  },
  {
    id: 1004,
    hash: 'd4b7f9',
    name: 'Spider-Man.Across.the.Spider-Verse.2023.720p.HD.mkv',
    year: 2023,
    quality: '720p',
    size: '1.20 GB',
    bytes: 1288490188,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    downloadUrl: '/api/download/1004',
    imdbRating: '8.6/10',
    views: 22430,
    addedAt: '2026-02-28'
  },
  {
    id: 1005,
    hash: 'e5c2d3',
    name: 'The.Dark.Knight.2008.Remastered.1080p.mkv',
    year: 2008,
    quality: '1080p',
    size: '2.85 GB',
    bytes: 3060164198,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    downloadUrl: '/api/download/1005',
    imdbRating: '9.0/10',
    views: 41200,
    addedAt: '2026-02-15'
  },
  {
    id: 1006,
    hash: 'f9a6e1',
    name: 'Dune.Part.Two.2024.1080p.WEBRip.DDP5.1.Atmos.x264.mkv',
    year: 2024,
    quality: '1080p',
    size: '3.40 GB',
    bytes: 3650722201,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/WeAreGoingOnBullrun.mp4',
    downloadUrl: '/api/download/1006',
    imdbRating: '8.5/10',
    views: 29800,
    addedAt: '2026-02-10'
  },
  {
    id: 1007,
    hash: 'a1b2c3',
    name: 'Avengers.Endgame.2019.1080p.BluRay.x264.DTS.mkv',
    year: 2019,
    quality: '1080p',
    size: '3.80 GB',
    bytes: 4080218931,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    downloadUrl: '/api/download/1007',
    imdbRating: '8.4/10',
    views: 54200,
    addedAt: '2026-01-20'
  },
  {
    id: 1008,
    hash: 'd4e5f6',
    name: 'Spider-Man.No.Way.Home.2021.1080p.WEBRip.x264.mkv',
    year: 2021,
    quality: '1080p',
    size: '2.70 GB',
    bytes: 2899102924,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
    downloadUrl: '/api/download/1008',
    imdbRating: '8.2/10',
    views: 48900,
    addedAt: '2026-01-15'
  },
  {
    id: 1009,
    hash: 'g7h8i9',
    name: 'Baahubali.2.The.Conclusion.2017.1080p.Hindi.Dubbed.HDRip.mkv',
    year: 2017,
    quality: '1080p',
    size: '3.10 GB',
    bytes: 3328599654,
    category: 'Movie',
    streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
    downloadUrl: '/api/download/1009',
    imdbRating: '8.2/10',
    views: 61500,
    addedAt: '2026-01-10'
  }
];

// Helper: Query Gemini API for movie spelling correction & alternative keywords
async function correctMovieQueryWithGemini(query: string) {
  const clean = query.trim();
  if (!clean || clean.length < 2 || clean.length > 100) return null;

  const key = clean.toLowerCase();
  const cached = aiSearchCache.get(key);
  if (cached && Date.now() - cached.timestamp < 3600000) {
    return cached;
  }

  const ai = getAiClient();
  if (!ai) {
    console.warn('[AI Search] Gemini API key not configured.');
    return null;
  }

  let attempts = 0;
  while (attempts < 2) {
    attempts++;
    try {
      const response = await ai.models.generateContent({
        model: geminiModel,
        contents: `Identify and correct this movie search query: "${clean}"`,
        config: {
          systemInstruction:
            'You are an expert movie title search and spelling correction assistant for a Telegram movie filter bot.\n' +
            'A user has searched for a movie or TV show title that may contain spelling mistakes, phonetic typos, incomplete words, alternative release titles, or regional transliterations.\n' +
            'Examples:\n' +
            '- "Avanger Endgame" -> corrected_title: "Avengers: Endgame", alternative_queries: ["Avengers Endgame", "Avengers Endgame 2019"], year: 2019\n' +
            '- "Avtar 2" -> corrected_title: "Avatar: The Way of Water", alternative_queries: ["Avatar 2", "Avatar The Way of Water"], year: 2022\n' +
            '- "Intestellar" -> corrected_title: "Interstellar", alternative_queries: ["Interstellar 2014"], year: 2014\n' +
            '- "Spiderman no way home" -> corrected_title: "Spider-Man: No Way Home", alternative_queries: ["Spider Man No Way Home", "Spiderman No Way Home"], year: 2021\n' +
            '- "Bahubali 2" -> corrected_title: "Baahubali 2: The Conclusion", alternative_queries: ["Baahubali 2", "Bahubali 2"], year: 2017\n' +
            'Rules:\n' +
            '1. Output strictly valid JSON matching the specified schema.\n' +
            '2. Never hallucinate fake movies or invent non-existent titles.\n' +
            '3. If query is already correct, return it as corrected_title.\n' +
            '4. alternative_queries should contain 2-4 clean variations without symbols for database matching.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              original_query: { type: Type.STRING },
              corrected_title: { type: Type.STRING },
              alternative_queries: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              year: { type: Type.INTEGER },
              is_movie: { type: Type.BOOLEAN }
            },
            required: ['original_query', 'corrected_title', 'alternative_queries', 'is_movie']
          }
        }
      });

      const text = response.text?.trim() || '';
      if (!text) return null;

      const parsed = JSON.parse(text);
      if (parsed && typeof parsed.corrected_title === 'string' && parsed.corrected_title.length >= 2) {
        const result = {
          original_query: clean,
          corrected_title: parsed.corrected_title.trim(),
          alternative_queries: Array.isArray(parsed.alternative_queries)
            ? parsed.alternative_queries.map((q: string) => String(q).trim()).filter(Boolean).slice(0, 4)
            : [],
          year: typeof parsed.year === 'number' && parsed.year >= 1900 && parsed.year <= 2035 ? parsed.year : null,
          is_movie: Boolean(parsed.is_movie),
          timestamp: Date.now()
        };
        aiSearchCache.set(key, result);
        return result;
      }
      return null;
    } catch (err: any) {
      if (attempts < 2) {
        await new Promise(r => setTimeout(r, 600));
        continue;
      }
      console.error('[AI Search] Gemini API error:', err?.message || err);
    }
  }
  return null;
}

const serverStartTime = Date.now();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health and ping handlers matching original Python aiohttp route.py
  app.get(['/ping', '/health', '/healthz'], (_req, res) => {
    res.json({ status: 'alive' });
  });


  // API endpoint for bot status and configurations
  app.get('/api/status', (_req, res) => {
    res.json({
      status: 'online',
      bot_name: 'BLACK CAT Filter Bot & Streamer',
      version: 'v3.2.0',
      uptime_seconds: Math.floor((Date.now() - serverStartTime) / 1000),
      auto_delete_files_10min: botSettings.auto_delete,
      message: 'Automatic 10-minute file deletion is permanently disabled. Files sent in PM are kept forever.',
      total_indexed_files: indexedFiles.length,
      timestamp: new Date().toISOString()
    });
  });

  // Bot statistics endpoint
  app.get('/api/stats', (_req, res) => {
    const totalBytes = indexedFiles.reduce((acc, f) => acc + f.bytes, 0);
    const totalSizeGB = (totalBytes / (1024 * 1024 * 1024)).toFixed(2);
    const totalViews = indexedFiles.reduce((acc, f) => acc + f.views, 0);

    res.json({
      total_files: 148290 + indexedFiles.length,
      sample_indexed_count: indexedFiles.length,
      total_users: 52140,
      total_chats: 1840,
      streams_served: totalViews + 312980,
      storage_indexed: `${totalSizeGB} GB sample (184.6 TB total)`,
      auto_delete_active: botSettings.auto_delete,
      stream_mode_active: botSettings.stream_mode,
      protect_content: botSettings.protect_content,
      server_uptime: `${Math.floor((Date.now() - serverStartTime) / 1000)}s`
    });
  });

  // Bot Settings API
  app.get('/api/settings', (_req, res) => {
    res.json(botSettings);
  });

  app.post('/api/settings', (req, res) => {
    const updates = req.body;
    botSettings = { ...botSettings, ...updates };
    res.json({
      success: true,
      settings: botSettings,
      message: 'Bot configurations updated successfully'
    });
  });

  // Files search and listing with AI Smart Movie Search fallback
  app.get('/api/files', async (req, res) => {
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const query = rawQuery.toLowerCase();
    const quality = typeof req.query.quality === 'string' ? req.query.quality : '';

    let results = indexedFiles;
    let aiCorrection: any = null;
    let isAiCorrected = false;

    if (query) {
      // Step 1 & 2: Direct / exact search in database first
      const directMatches = results.filter((file) =>
        file.name.toLowerCase().includes(query) ||
        file.quality.toLowerCase().includes(query) ||
        String(file.year).includes(query)
      );

      if (directMatches.length > 0) {
        results = directMatches;
      } else if (botSettings.ai_spell_check) {
        // Step 3: Call Gemini AI for title correction & alternatives if direct search has 0 results
        aiCorrection = await correctMovieQueryWithGemini(rawQuery);
        if (aiCorrection && aiCorrection.corrected_title) {
          const searchTerms = [
            aiCorrection.corrected_title.toLowerCase(),
            ...(aiCorrection.alternative_queries || []).map((q: string) => q.toLowerCase())
          ];

          // Step 4: Search indexed database with corrected title and alternatives
          const aiMatches = indexedFiles.filter((file) => {
            const fileName = file.name.toLowerCase();
            return searchTerms.some((term) => {
              const cleanTerm = term.replace(/[^a-z0-9 ]/g, ' ');
              const words = cleanTerm.split(/\s+/).filter((w: string) => w.length >= 3);
              if (words.length === 0) return fileName.includes(term);
              return words.every((w: string) => fileName.includes(w));
            });
          });

          // Step 5: Verify against actual files (never fake results)
          if (aiMatches.length > 0) {
            results = aiMatches;
            isAiCorrected = true;
          } else {
            results = [];
          }
        } else {
          results = [];
        }
      } else {
        results = [];
      }
    }

    if (quality && quality !== 'All') {
      results = results.filter((file) => file.quality.toLowerCase() === quality.toLowerCase());
    }

    res.json({
      files: results,
      total: results.length,
      ai_corrected: isAiCorrected,
      ai_correction: isAiCorrected && aiCorrection ? {
        original_query: rawQuery,
        corrected_title: aiCorrection.corrected_title,
        alternative_queries: aiCorrection.alternative_queries,
        year: aiCorrection.year,
        is_movie: aiCorrection.is_movie,
        notice: `✨ AI corrected your search: "${rawQuery}" → "${aiCorrection.corrected_title}"${aiCorrection.year ? ` (${aiCorrection.year})` : ''}`
      } : null
    });
  });

  // Dedicated AI Smart Search endpoint
  app.post('/api/ai-search', async (req, res) => {
    const { query = '' } = req.body;
    const cleanQuery = String(query).trim();
    if (!cleanQuery) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    // 1. Direct search check first
    const directMatches = indexedFiles.filter(f =>
      f.name.toLowerCase().includes(cleanQuery.toLowerCase())
    );

    if (directMatches.length > 0) {
      return res.json({
        original_query: cleanQuery,
        corrected: false,
        files: directMatches,
        total: directMatches.length,
        message: 'Direct match found in database.'
      });
    }

    // 2. Gemini AI correction
    const aiCorrection = await correctMovieQueryWithGemini(cleanQuery);
    if (!aiCorrection) {
      return res.json({
        original_query: cleanQuery,
        corrected: false,
        files: [],
        total: 0,
        message: 'No files found in database and AI search unavailable.'
      });
    }

    // 3. Search database with AI suggestions
    const searchTerms = [
      aiCorrection.corrected_title.toLowerCase(),
      ...(aiCorrection.alternative_queries || []).map((q: string) => q.toLowerCase())
    ];

    const aiMatches = indexedFiles.filter((file) => {
      const fileName = file.name.toLowerCase();
      return searchTerms.some((term) => {
        const cleanTerm = term.replace(/[^a-z0-9 ]/g, ' ');
        const words = cleanTerm.split(/\s+/).filter((w: string) => w.length >= 3);
        if (words.length === 0) return fileName.includes(term);
        return words.every((w: string) => fileName.includes(w));
      });
    });

    res.json({
      original_query: cleanQuery,
      corrected: aiMatches.length > 0,
      corrected_title: aiCorrection.corrected_title,
      alternative_queries: aiCorrection.alternative_queries,
      year: aiCorrection.year,
      is_movie: aiCorrection.is_movie,
      notice: aiMatches.length > 0
        ? `✨ AI corrected your search: "${cleanQuery}" → "${aiCorrection.corrected_title}"${aiCorrection.year ? ` (${aiCorrection.year})` : ''}`
        : null,
      files: aiMatches,
      total: aiMatches.length
    });
  });

  // Add new file to index (simulation)
  app.post('/api/files', (req, res) => {
    const { name, quality = '1080p', category = 'Movie', size = '1.8 GB' } = req.body;
    if (!name) {
      return res.status(400).json({ error: 'File name is required' });
    }

    const newId = indexedFiles.length > 0 ? Math.max(...indexedFiles.map(f => f.id)) + 1 : 1001;
    const newHash = Math.random().toString(36).substring(2, 8);
    const newFile: MediaFile = {
      id: newId,
      hash: newHash,
      name,
      year: new Date().getFullYear(),
      quality,
      size,
      bytes: 1800000000,
      category,
      streamUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      downloadUrl: `/api/download/${newId}`,
      imdbRating: '7.5/10',
      views: 1,
      addedAt: new Date().toISOString().split('T')[0]
    };

    indexedFiles.unshift(newFile);
    res.json({ success: true, file: newFile });
  });

  // Delete file from index
  app.delete('/api/files/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    const initialLen = indexedFiles.length;
    indexedFiles = indexedFiles.filter(f => f.id !== id);

    if (indexedFiles.length === initialLen) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.json({ success: true, message: `File #${id} removed from database` });
  });

  // Simulate Telegram bot command processing
  app.post('/api/command', async (req, res) => {
    const { command = '', payload = '' } = req.body;
    const cmd = command.trim();
    const lowerCmd = cmd.toLowerCase();

    // Check if command is a movie query or /search <query> or /filter <query>
    if (lowerCmd.startsWith('/search ') || lowerCmd.startsWith('/filter ') || (!lowerCmd.startsWith('/') && lowerCmd.length >= 2)) {
      const query = cmd.replace(/^(\/search|\/filter)\s+/i, '').trim();

      // Step 1 & 2: Direct search first
      let matches = indexedFiles.filter(f => f.name.toLowerCase().includes(query.toLowerCase()));
      let aiNotice = '';
      let isAiCorrected = false;

      // Step 3: If no matches, call Gemini AI
      if (matches.length === 0 && botSettings.ai_spell_check) {
        const aiCorrection = await correctMovieQueryWithGemini(query);
        if (aiCorrection) {
          const searchTerms = [
            aiCorrection.corrected_title.toLowerCase(),
            ...(aiCorrection.alternative_queries || []).map((q: string) => q.toLowerCase())
          ];

          matches = indexedFiles.filter((file) => {
            const fileName = file.name.toLowerCase();
            return searchTerms.some((term) => {
              const cleanTerm = term.replace(/[^a-z0-9 ]/g, ' ');
              const words = cleanTerm.split(/\s+/).filter((w: string) => w.length >= 3);
              if (words.length === 0) return fileName.includes(term);
              return words.every((w: string) => fileName.includes(w));
            });
          });

          if (matches.length > 0) {
            isAiCorrected = true;
            aiNotice = `\n\n✨ **AI corrected your search to:** \`${aiCorrection.corrected_title}\`${aiCorrection.year ? ` (${aiCorrection.year})` : ''}`;
          }
        }
      }

      if (matches.length > 0) {
        return res.json({
          command,
          is_ai_corrected: isAiCorrected,
          reply: `🔍 **BLACK CAT Auto-Filter Results** for \`${query}\`${aiNotice}\n\n` +
                 matches.map((f, i) => `${i + 1}. 🎬 **${f.name}**\n   💾 ${f.size} | ⚡ ${f.quality} | ⭐️ ${f.imdbRating || '8.0'}`).join('\n\n') +
                 `\n\n⚡ *Files sent are kept permanently (10-minute auto-delete disabled).*`,
          buttons: matches.map(f => [
            { text: `▶️ Stream [${f.quality}]`, url: `http://localhost:3000/watch/${f.hash}${f.id}` },
            { text: `📥 Download (${f.size})`, url: `http://localhost:3000/api/download/${f.id}` }
          ])
        });
      } else {
        return res.json({
          command,
          reply: `❌ **No files found in database** for \`${query}\`.\n\n` +
                 `💡 Suggestions:\n` +
                 `• Check movie name spelling\n` +
                 `• Try searching on Google\n` +
                 `• Request this movie in group using /request`,
          buttons: [
            [{ text: '🔍 Search on Google', url: `https://www.google.com/search?q=${encodeURIComponent(query + ' movie')}` }],
            [{ text: '📢 Request in Group', url: 'https://telegram.me/kingvj01' }]
          ]
        });
      }
    }

    switch (lowerCmd) {
      case '/start':
        res.json({
          command: '/start',
          reply: `👋 Hello! I am **BLACK CAT Filter Bot & Streamer**.\n\n` +
                 `🎬 Search for any movie or series title by simply typing its name in connected groups or here.\n` +
                 `⚡ Fast web streaming and direct downloads enabled.\n\n` +
                 `🛡️ **Status**: 10-Minute Auto Deletion is DISABLED. Files sent to you will stay in your chat permanently!`,
          buttons: [
            [{ text: '🔍 Search Movies', callback_data: 'search_help' }, { text: '⚙️ Settings', callback_data: 'settings' }],
            [{ text: '📢 Update Channel', url: 'https://telegram.me/vj_botz' }, { text: '💬 Support Group', url: 'https://telegram.me/kingvj01' }]
          ]
        });
        break;

      case '/stats':
        res.json({
          command: '/stats',
          reply: `📊 **BLACK CAT BOT STATISTICS**\n\n` +
                 `📁 **Total Files Indexed**: 148,296\n` +
                 `👥 **Total Users**: 52,140\n` +
                 `💬 **Connected Chats**: 1,840\n` +
                 `🚀 **Streams Served**: 313,420\n` +
                 `💾 **Storage Indexed**: 184.6 TB\n` +
                 `⏱️ **Auto-Delete Timer**: DISABLED (Permanent Files)\n` +
                 `⚡ **Stream Server**: Online (Plyr.js / VLC / MX Player)`,
          buttons: [[{ text: '🔄 Refresh Stats', callback_data: 'refresh_stats' }]]
        });
        break;

      case '/settings':
        res.json({
          command: '/settings',
          reply: `⚙️ **Chat & Bot Configuration**\n\n` +
                 `• **Auto Delete**: ${botSettings.auto_delete ? 'ON (10m)' : 'OFF (Permanent Retention)'}\n` +
                 `• **Protect Content**: ${botSettings.protect_content ? 'ENABLED' : 'DISABLED'}\n` +
                 `• **Auto Filter**: ${botSettings.auto_ffilter ? 'ENABLED' : 'DISABLED'}\n` +
                 `• **Stream Mode**: ${botSettings.stream_mode ? 'ENABLED' : 'DISABLED'}\n` +
                 `• **AI Spell Check**: ${botSettings.ai_spell_check ? 'ENABLED' : 'DISABLED'}`,
          buttons: [
            [{ text: `Auto Delete: ${botSettings.auto_delete ? '✅ ON' : '❌ OFF'}`, callback_data: 'toggle_autodelete' }],
            [{ text: `Protect Content: ${botSettings.protect_content ? '✅ ON' : '❌ OFF'}`, callback_data: 'toggle_protect' }],
            [{ text: `Stream Mode: ${botSettings.stream_mode ? '✅ ON' : '❌ OFF'}`, callback_data: 'toggle_stream' }]
          ]
        });
        break;

      case '/index':
        res.json({
          command: '/index',
          reply: `🚀 **Channel Indexing Completed**\n\n` +
                 `Indexed channel messages: 450 new files added.\n` +
                 `Duplicates skipped: 32.\n` +
                 `All files are available for search and web streaming immediately.`
        });
        break;

      case '/deletefiles':
        res.json({
          command: '/deletefiles',
          reply: `🗑️ **PreDVD & CamRip Cleanup**\n\n` +
                 `Scanned index for keyword filters [CamRip, PreDVD, Telesync]...\n` +
                 `Removed 18 lower quality recordings. High definition versions preserved.`
        });
        break;

      case '/broadcast':
        res.json({
          command: '/broadcast',
          reply: `📢 **Broadcast Finished**\n\n` +
                 `Message successfully dispatched to 52,140 active users and 1,840 groups.\n` +
                 `Blocked/deleted users: 114.`
        });
        break;

      default:
        res.json({
          command,
          reply: `ℹ️ Command '${command}' received. Available commands: /start, /settings, /stats, /index, /deletefiles, /broadcast, /search <movie>`
        });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

