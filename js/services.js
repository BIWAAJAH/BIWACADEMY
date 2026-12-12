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
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(geminiKey)}`,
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
  
// Parser Lokal BIWACADEMY - Mendukung format kuis pengguna
function parseNumberedQuestionsLocally(rawText) {
  const text = String(rawText || '')
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ');

  // Temukan awal setiap soal, termasuk format **1.**
  const starts = [];
  const startRegex = /^\s*(?:\*\*)?(\d{1,3})[.)]\s+/gm;
  let match;

  while ((match = startRegex.exec(text)) !== null) {
    starts.push(match.index);
  }

  const parsed = [];

  for (let i = 0; i < starts.length; i++) {
    let end = i + 1 < starts.length ? starts[i + 1] : text.length;
    let block = text.slice(starts[i], end);

    // Jangan memasukkan judul atau rekap kelompok berikutnya
    block = block.split(/^\s*#{1,6}\s+/m)[0].trim();

    const lines = block
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean);

    if (!lines.length) continue;

    // Bersihkan nomor dan format Markdown
    let question = lines[0]
      .replace(/^\*{0,2}\d{1,3}[.)]\s*/, '')
      .replace(/\*{2}$/g, '')
      .trim();

    const options = [];
    let selectedIndex = -1;
    let answerIndex = -1;
    let explanation = '';
    let needsVerification = true;

    const cleanOption = value => value
      .replace(/←\s*jawabanmu/gi, '')
      .replace(/(?:\s*[✅❌⚠️])+$/g, '')
      .replace(/\*\*/g, '')
      .trim();

    // Deteksi opsi pilihan ganda
    for (const line of lines.slice(1)) {
      const parts = line.split(/\s+\|\s+(?=[a-e][.)]\s)/i);

      for (const part of parts) {
        const optionMatch = part.match(
          /^[-•]?\s*([a-e])[.)]\s+(.+)$/i
        );

        if (!optionMatch) continue;

        const letter = optionMatch[1].toUpperCase();
        const value = optionMatch[2];

        const index = letter.charCodeAt(0) - 65;
        options[index] = cleanOption(value);

        if (/←\s*jawabanmu/i.test(value)) {
          selectedIndex = index;

          if (/❌/.test(value)) {
            needsVerification = true;
          } else if (/✅/.test(value)) {
            answerIndex = index;
            needsVerification = false;
          }
        }
      }
    }

    // Hapus slot opsi kosong
    const validOptions = options.filter(Boolean);

    // Deteksi jawaban True / False
    const answerMatch = block.match(
      /Jawabanmu\s*:\s*(True|False|Benar|Salah)\s*([✅❌⚠️])?/i
    );

    const correctionMatch = block.match(
      /Seharusnya\s*\*{0,2}(True|False|Benar|Salah)\*{0,2}/i
    );

    const explicitKeyMatch = block.match(
      /Kunci(?:\s*Jawaban)?\s*:\s*(True|False|Benar|Salah)/i
    );

    const isTF =
      /True\s*\/\s*False/i.test(block) ||
      /Jawabanmu\s*:\s*(True|False|Benar|Salah)/i.test(block) ||
      /[ab][.)]\s*(Benar|Salah)\b/i.test(block);

    if (isTF && validOptions.length === 0) {
      const answer = correctionMatch?.[1] ||
        explicitKeyMatch?.[1] ||
        answerMatch?.[1];

      const answerMark = answerMatch?.[2];

      const correct =
        answer && /^(true|benar)$/i.test(answer) ? 0 :
        answer && /^(false|salah)$/i.test(answer) ? 1 : -1;

      if (correct >= 0 && (
        correctionMatch ||
        explicitKeyMatch ||
        answerMark === '✅'
      )) {
        answerIndex = correct;
        needsVerification = false;
      }

      if (!question) continue;

      parsed.push({
        id: 'ai-' + Math.random().toString(36).slice(2, 9),
        type: 'tf',
        question,
        options: ['True', 'False'],
        answerIndex: answerIndex >= 0 ? answerIndex : 0,
        explanation: correctionMatch
          ? 'Kunci jawaban dikoreksi berdasarkan teks sumber.'
          : 'Jawaban diambil dari teks sumber.',
        needsVerification
      });

      continue;
    }

    // Deteksi kunci pilihan ganda yang ditulis terpisah
    const keyLetter = block.match(
      /Kunci(?:\s*Jawaban)?\s*:\s*([A-E])/i
    );

    if (keyLetter && validOptions.length >= 2) {
      answerIndex = keyLetter[1].toUpperCase().charCodeAt(0) - 65;
      needsVerification = answerIndex >= validOptions.length;
    }

    if (validOptions.length >= 2) {
      if (answerIndex < 0 && selectedIndex >= 0 &&
          !needsVerification) {
        answerIndex = selectedIndex;
      }

      const expMatch = block.match(
        /(?:Pembahasan|Penjelasan|Explanation)\s*:\s*(.+)/i
      );

      explanation = expMatch ? expMatch[1].trim() :
        'Periksa kembali kunci jawaban sebelum menyimpan kuis.';

      parsed.push({
        id: 'ai-' + Math.random().toString(36).slice(2, 9),
        type: validOptions.length === 2 &&
          /^(true|benar)$/i.test(validOptions[0])
            ? 'tf' : 'mcq',
        question,
        options: validOptions,
        answerIndex: answerIndex >= 0 &&
          answerIndex < validOptions.length ? answerIndex : 0,
        explanation,
        needsVerification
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
