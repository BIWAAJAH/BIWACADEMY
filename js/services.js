window.BIWA_SERVICES = (() => {
  let supabaseClient = null;

  function initSupabase(url, anonKey) {
    if (!url || !anonKey || !window.supabase) {
      supabaseClient = null;
      return null;
    }
    try {
      supabaseClient = window.supabase.createClient(url.trim(), anonKey.trim());
      return supabaseClient;
    } catch (e) {
      console.error('Supabase init error:', e);
      return null;
    }
  }

  function getSupabase() {
    return supabaseClient;
  }

  async function pullWorkspace(userId) {
    if (!supabaseClient || !userId) return null;
    const { data, error } = await supabaseClient
      .from('biwa_workspaces')
      .select('display_name, avatar_url, state, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function pushWorkspace(userId, displayName, avatarUrl, stateObj) {
    if (!supabaseClient || !userId) return false;
    const { error } = await supabaseClient.from('biwa_workspaces').upsert({
      user_id: userId,
      display_name: displayName || 'Biwa Learner',
      avatar_url: avatarUrl || '',
      state: stateObj,
      updated_at: new Date().toISOString()
    });
    if (error) throw error;
    return true;
  }

  // Ekstraksi Dokumen Nyata: PDF, Word (.docx), TXT/MD
  async function extractDocumentText(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext === 'txt' || ext === 'md' || ext === 'csv') {
      return await file.text();
    }
    if (ext === 'pdf') {
      if (!window.pdfjsLib) throw new Error('Library PDF.js belum termuat.');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const buffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        fullText += content.items.map((item) => item.str).join(' ') + '\n\n';
      }
      return fullText.trim();
    }
    if (ext === 'docx') {
      if (!window.mammoth) throw new Error('Library Mammoth.js belum termuat.');
      const buffer = await file.arrayBuffer();
      const result = await window.mammoth.extractRawText({ arrayBuffer: buffer });
      return result.value.trim();
    }
    throw new Error('Format file tidak didukung. Gunakan PDF, DOCX, TXT, atau MD.');
  }

  // AI Gateway (Mendukung Supabase Edge Function Endpoint ATAU Gemini API Key pribadi user)
  function isAIConfigured(settings) {
    return Boolean((settings?.aiEndpoint && settings.aiEndpoint.trim()) || (settings?.geminiKey && settings.geminiKey.trim()));
  }

  async function callAI(settings, systemPrompt, messages, temperature = 0.4) {
    const endpoint = settings?.aiEndpoint?.trim();
    const geminiKey = settings?.geminiKey?.trim();

    if (endpoint) {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(settings?.supabaseKey ? { apikey: settings.supabaseKey, Authorization: `Bearer ${settings.supabaseKey}` } : {})
        },
        body: JSON.stringify({ systemPrompt, messages, temperature })
      });
      if (!res.ok) throw new Error(`AI Backend error (${res.status})`);
      const data = await res.json();
      return data.text || data.reply || JSON.stringify(data);
    }

    if (geminiKey) {
      const contents = messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }]
      }));
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature }
          })
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error?.message || 'Gemini API gagal merespons.');
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || 'AI tidak mengembalikan teks.';
    }

    throw new Error('AI API belum dikonfigurasi. Buka Settings untuk mengisi Endpoint Backend AI atau Gemini API Key.');
  }

  // Parser Lokal Cerdas untuk soal bernomor jika user hanya paste soal jadi tanpa AI key
  function parseNumberedQuestionsLocally(rawText) {
    const blocks = rawText
      .replace(/\r/g, '')
      .split(/\n(?=\d+[\.\)]\s+)/g)
      .map((b) => b.trim())
      .filter((b) => /^\d+[\.\)]\s+/.test(b));

    const parsed = [];
    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
      const qLine = lines[0].replace(/^\d+[\.\)]\s+/, '');
      const opts = [];
      let answerLetter = null;
      let explain = '';
      let isTF = false;

      for (let i = 1; i < lines.length; i++) {
        const l = lines[i];
        const optMatch = l.match(/^([A-Ea-e])[\.\)]\s+(.+)$/);
        const ansMatch = l.match(/^(?:kunci|jawaban|answer)\s*[:\-]\s*(.+)$/i);
        const expMatch = l.match(/^(?:pembahasan|explanation|penjelasan)\s*[:\-]\s*(.+)$/i);
        if (optMatch) {
          opts.push(optMatch[2].trim());
        } else if (ansMatch) {
          const val = ansMatch[1].trim();
          if (/^[A-Ea-e]$/.test(val)) answerLetter = val.toUpperCase();
          else if (/^(true|benar)$/i.test(val)) { isTF = true; answerLetter = 'A'; }
          else if (/^(false|salah)$/i.test(val)) { isTF = true; answerLetter = 'B'; }
        } else if (expMatch) {
          explain = expMatch[1].trim();
        } else if (opts.length === 0) {
          // kelanjutan pertanyaan
        }
      }

      if (opts.length >= 2) {
        const idx = answerLetter ? Math.max(0, 'ABCDE'.indexOf(answerLetter)) : 0;
        parsed.push({
          id: 'ai-' + Math.random().toString(36).slice(2, 9),
          type: opts.length === 2 && /^(true|benar)$/i.test(opts[0]) ? 'tf' : 'mcq',
          question: qLine,
          options: opts,
          answerIndex: idx < opts.length ? idx : 0,
          explanation: explain || (answerLetter ? 'Kunci diambil dari teks sumber.' : 'Perlu verifikasi kunci jawaban.'),
          needsVerification: !answerLetter
        });
      } else if (isTF) {
        parsed.push({
          id: 'ai-' + Math.random().toString(36).slice(2, 9),
          type: 'tf',
          question: qLine,
          options: ['True', 'False'],
          answerIndex: answerLetter === 'B' ? 1 : 0,
          explanation: explain || 'Kunci diambil dari teks sumber.',
          needsVerification: !answerLetter
        });
      }
    }
    return parsed;
  }

  // Audio TTS (Mandarin zh-CN & TOEFL English en-US)
  function speakText(text, lang = 'zh-CN', rate = 0.92, pitch = 1.0) {
    if (!('speechSynthesis' in window)) return false;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = lang;
    utter.rate = rate;
    utter.pitch = pitch;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
    if (matched) utter.voice = matched;
    window.speechSynthesis.speak(utter);
    return true;
  }

  function speakDialogue(speaker1, speaker2) {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u1 = new SpeechSynthesisUtterance(speaker1);
    u1.lang = 'en-US';
    u1.pitch = 0.88;
    u1.rate = 0.95;
    if (speaker2 && speaker2.trim()) {
      u1.onend = () => {
        const u2 = new SpeechSynthesisUtterance(speaker2);
        u2.lang = 'en-US';
        u2.pitch = 1.15;
        u2.rate = 0.95;
        window.speechSynthesis.speak(u2);
      };
    }
    window.speechSynthesis.speak(u1);
  }

  // Suara Bel Lembut (Web Audio API - tanpa file eksternal)
  function playChime() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.14);
        osc.stop(ctx.currentTime + i * 0.14 + 0.55);
      });
    } catch (e) {}
  }

  return {
    initSupabase,
    getSupabase,
    pullWorkspace,
    pushWorkspace,
    extractDocumentText,
    isAIConfigured,
    callAI,
    parseNumberedQuestionsLocally,
    speakText,
    speakDialogue,
    playChime
  };
})();
