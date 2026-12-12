window.BIWA_DATA = (() => {
  // Maskot SVG Pastel Legal (Momonga/Chiikawa-inspired cute buddy + ornamen)
  const MASCOT_SVGS = {
    momonga: `<svg viewBox="0 0 120 120" class="w-full h-full"><ellipse cx="60" cy="70" rx="42" ry="38" fill="#FFFDFD" stroke="#F472B6" stroke-width="3"/><circle cx="32" cy="34" r="15" fill="#FFFDFD" stroke="#F472B6" stroke-width="3"/><circle cx="88" cy="34" r="15" fill="#FFFDFD" stroke="#F472B6" stroke-width="3"/><circle cx="32" cy="34" r="8" fill="#FBCFE8"/><circle cx="88" cy="34" r="8" fill="#FBCFE8"/><circle cx="44" cy="64" r="5" fill="#4A2545"/><circle cx="76" cy="64" r="5" fill="#4A2545"/><ellipse cx="36" cy="74" rx="7" ry="4" fill="#F9A8D4" opacity="0.8"/><ellipse cx="84" cy="74" rx="7" ry="4" fill="#F9A8D4" opacity="0.8"/><path d="M54 73 Q60 80 66 73" stroke="#EC4899" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M52 24 L60 16 L68 24" fill="#EC4899"/><circle cx="60" cy="24" r="4" fill="#FBBF24"/></svg>`,
    chiikawa: `<svg viewBox="0 0 120 120" class="w-full h-full"><circle cx="60" cy="68" r="40" fill="#FFFFFF" stroke="#F9A8D4" stroke-width="3"/><circle cx="33" cy="35" r="12" fill="#FFFFFF" stroke="#F9A8D4" stroke-width="3"/><circle cx="87" cy="35" r="12" fill="#FFFFFF" stroke="#F9A8D4" stroke-width="3"/><circle cx="45" cy="64" r="4.5" fill="#4A2545"/><circle cx="75" cy="64" r="4.5" fill="#4A2545"/><ellipse cx="36" cy="72" rx="6" ry="3.5" fill="#F472B6" opacity="0.65"/><ellipse cx="84" cy="72" rx="6" ry="3.5" fill="#F472B6" opacity="0.65"/><path d="M55 72 Q60 77 65 72" stroke="#4A2545" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
    hachiware: `<svg viewBox="0 0 120 120" class="w-full h-full"><circle cx="60" cy="68" r="40" fill="#FFFFFF" stroke="#A78BFA" stroke-width="3"/><path d="M25 52 Q60 20 95 52 L92 38 Q60 22 28 38 Z" fill="#93C5FD"/><polygon points="28,46 34,20 48,38" fill="#93C5FD" stroke="#A78BFA" stroke-width="2"/><polygon points="92,46 86,20 72,38" fill="#93C5FD" stroke="#A78BFA" stroke-width="2"/><circle cx="45" cy="66" r="4.5" fill="#4A2545"/><circle cx="75" cy="66" r="4.5" fill="#4A2545"/><path d="M54 74 Q60 80 66 74" stroke="#4A2545" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
    usagi: `<svg viewBox="0 0 120 120" class="w-full h-full"><ellipse cx="44" cy="28" rx="9" ry="24" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/><ellipse cx="76" cy="28" rx="9" ry="24" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/><circle cx="60" cy="72" r="38" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2.5"/><circle cx="46" cy="68" r="4.5" fill="#4A2545"/><circle cx="74" cy="68" r="4.5" fill="#4A2545"/><ellipse cx="36" cy="76" rx="6" ry="3.5" fill="#FB7185" opacity="0.65"/><ellipse cx="84" cy="76" rx="6" ry="3.5" fill="#FB7185" opacity="0.65"/><path d="M52 78 Q60 85 68 78" stroke="#4A2545" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`
  };

  // Kelas Bawaan: HACCP dengan 3 Kuis Lengkap
  const DEFAULT_CLASSES = [
    {
      id: 'haccp',
      title: 'HACCP (Hazard Analysis and Critical Control Point)',
      description: 'Keamanan pangan: prinsip dasar, 12 tahapan penerapan, analisis bahaya biologis/kimia/fisik, dan penentuan CCP.',
      color: 'strawberry',
      createdAt: '2026-12-01T08:00:00.000Z',
      quizzes: [
        {
          id: 'haccp-q1',
          title: 'Kuis 1 – Konsep Dasar dan Prinsip HACCP',
          description: 'Menguji pemahaman 7 prinsip HACCP, batas kritis, pemantauan, verifikasi, dan rekaman.',
          difficulty: 'Sedang',
          timerMinutes: 15,
          mode: 'practice',
          questions: [
            {
              id: 'hq1-1',
              type: 'mcq',
              question: 'Tujuan utama penerapan sistem HACCP dalam industri pangan adalah...',
              options: [
                'Menggantikan seluruh pengujian produk akhir di laboratorium',
                'Mencegah terjadinya bahaya keamanan pangan secara sistematis sejak bahan baku hingga konsumsi',
                'Meningkatkan estetika kemasan produk pangan',
                'Mengurangi jumlah tenaga kerja di lini produksi'
              ],
              answerIndex: 1,
              explanation: 'HACCP adalah sistem manajemen keamanan pangan berbasis pencegahan (preventive) terhadap bahaya biologis, kimia, dan fisik di sepanjang rantai pangan.'
            },
            {
              id: 'hq1-2',
              type: 'tf',
              question: 'Evaluasi terhadap bahaya serpihan kayu dari palet di area penerimaan bahan baku menunjukkan bahwa bahaya tersebut dapat dikendalikan secara efektif melalui Program Persyaratan Dasar (PRP/GMP) sanitasi dan penanganan palet, sehingga tidak perlu dikategorikan sebagai CCP.',
              options: ['True', 'False'],
              answerIndex: 0,
              explanation: 'Benar (True). Jika bahaya dapat dikendalikan secara efektif oleh PRP/GMP sebelum titik kendali spesifik, titik tersebut tidak perlu ditetapkan sebagai CCP.'
            },
            {
              id: 'hq1-3',
              type: 'mcq',
              question: 'Berapa jumlah prinsip utama dalam sistem HACCP menurut Codex Alimentarius?',
              options: ['5 prinsip', '7 prinsip', '10 prinsip', '12 prinsip'],
              answerIndex: 1,
              explanation: 'Codex Alimentarius menetapkan 7 prinsip inti HACCP (setelah 5 langkah persiapan, sehingga total ada 12 langkah penerapan).'
            },
            {
              id: 'hq1-4',
              type: 'mcq',
              question: 'Prinsip ke-3 HACCP berkaitan dengan penetapan...',
              options: [
                'Prosedur verifikasi',
                'Tindakan koreksi',
                'Batas kritis (Critical Limits)',
                'Sistem pencatatan dan dokumentasi'
              ],
              answerIndex: 2,
              explanation: 'Prinsip 1: Analisis bahaya, Prinsip 2: Penentuan CCP, Prinsip 3: Penetapan Batas Kritis (Critical Limits).'
            },
            {
              id: 'hq1-5',
              type: 'mcq',
              question: 'Parameter yang paling umum digunakan sebagai batas kritis pada proses pasteurisasi susu adalah...',
              options: [
                'Warna kemasan dan label tanggal',
                'Suhu dan waktu pemanasan',
                'Berat bersih produk akhir',
                'Kadar abu total'
              ],
              answerIndex: 1,
              explanation: 'Batas kritis harus dapat diukur secara cepat dan objektif di lini proses, seperti kombinasi suhu dan waktu (mis. 72°C selama 15 detik).'
            },
            {
              id: 'hq1-6',
              type: 'multi',
              question: 'Pilih semua yang termasuk 3 kategori bahaya pangan dalam analisis HACCP:',
              options: ['Bahaya Biologis', 'Bahaya Kimia', 'Bahaya Fisik', 'Bahaya Finansial'],
              answerIndices: [0, 1, 2],
              explanation: 'HACCP menganalisis bahaya Biologis (patogen, toksin mikroba), Kimia (residu pestisida, alergen, logam berat), dan Fisik (pecahan kaca, logam, batu).'
            },
            {
              id: 'hq1-7',
              type: 'short',
              question: 'Sebutkan singkatan dari program prasyarat dasar sebelum HACCP dapat berjalan efektif (contoh: GMP atau ...):',
              answerText: 'PRP',
              acceptedAnswers: ['PRP', 'SSOP', 'GMP', 'PRE-REQUISITE PROGRAM', 'PREREQUISITE PROGRAM'],
              explanation: 'Program Persyaratan Dasar disebut PRP (Prerequisite Programs), termasuk di dalamnya GMP dan SSOP.'
            },
            {
              id: 'hq1-8',
              type: 'tf',
              question: 'Tindakan koreksi (Corrective Action) hanya perlu dilakukan setelah produk terlanjur dikonsumsi pelanggan dan menimbulkan keluhan.',
              options: ['True', 'False'],
              answerIndex: 1,
              explanation: 'Salah (False). Tindakan koreksi harus segera dilakukan ketika pemantauan menunjukkan terjadinya penyimpangan batas kritis di CCP.'
            }
          ]
        },
        {
          id: 'haccp-q2',
          title: 'Kuis 2 – Tahapan Penerapan HACCP',
          description: 'Pembentukan tim HACCP, deskripsi produk, intended use, diagram alir, hingga verifikasi di lapangan.',
          difficulty: 'Sedang',
          timerMinutes: 15,
          mode: 'practice',
          questions: [
            {
              id: 'hq2-1',
              type: 'mcq',
              question: 'Langkah pertama dalam 12 tahapan penerapan HACCP adalah...',
              options: [
                'Membuat diagram alir proses',
                'Membentuk tim HACCP multidisiplin',
                'Menentukan batas kritis',
                'Melakukan analisis bahaya'
              ],
              answerIndex: 1,
              explanation: 'Langkah 1 dari 5 langkah persiapan adalah membentuk tim HACCP yang memiliki kompetensi lintas bidang (produksi, QA/QC, engineering, sanitasi).'
            },
            {
              id: 'hq2-2',
              type: 'mcq',
              question: 'Mengapa diagram alir (flow diagram) yang telah disusun harus diverifikasi langsung di lapangan (on-site verification)?',
              options: [
                'Agar diagram tampak lebih berwarna',
                'Untuk memastikan seluruh tahapan proses aktual sesuai dengan dokumen tertulis pada setiap shift',
                'Untuk memenuhi syarat promosi pemasaran',
                'Agar operator tidak perlu dilatih lagi'
              ],
              answerIndex: 1,
              explanation: 'Verifikasi diagram alir di lokasi memastikan tidak ada tahapan proses, rework, atau jalur bahan yang terlewat sebelum analisis bahaya dilakukan.'
            },
            {
              id: 'hq2-3',
              type: 'mcq',
              question: 'Informasi "Intended Use" dalam langkah persiapan HACCP menjelaskan tentang...',
              options: [
                'Harga jual produk di supermarket',
                'Siapa target konsumen dan bagaimana cara produk disiapkan/dikonsumsi',
                'Nama pemasok kemasan sekunder',
                'Jadwal cuti karyawan QC'
              ],
              answerIndex: 1,
              explanation: 'Identifikasi pengguna akhir (mis. bayi, lansia, immunocompromised, atau masyarakat umum) dan cara konsumsi menentukan tingkat keparahan bahaya.'
            },
            {
              id: 'hq2-4',
              type: 'tf',
              question: 'Tim HACCP sebaiknya hanya terdiri dari manajer pemasaran agar lebih cepat mengambil keputusan.',
              options: ['True', 'False'],
              answerIndex: 1,
              explanation: 'Salah (False). Tim HACCP wajib multidisiplin yang memahami proses teknis, mikrobiologi/kimia pangan, sanitasi, dan peralatan.'
            },
            {
              id: 'hq2-5',
              type: 'mcq',
              question: 'Audit internal, kalibrasi alat ukur, dan pengujian sampel produk secara berkala termasuk dalam prinsip HACCP ke-6 yaitu...',
              options: ['Pemantauan', 'Verifikasi', 'Penetapan CCP', 'Analisis Bahaya'],
              answerIndex: 1,
              explanation: 'Prinsip 6 adalah menetapkan prosedur verifikasi untuk memastikan rencana HACCP berjalan efektif sesuai rencana.'
            },
            {
              id: 'hq2-6',
              type: 'mcq',
              question: 'Dokumentasi dan rekaman (Prinsip 7) dalam sistem HACCP penting karena...',
              options: [
                'Menjadi bukti objektif bahwa pengendalian bahaya di CCP telah dijalankan secara konsisten',
                'Untuk memperberat arsip gudang',
                'Menggantikan fungsi termometer',
                'Menghindari pemeriksaan pemerintah'
              ],
              answerIndex: 0,
              explanation: 'Rekaman pemantauan, tindakan koreksi, dan verifikasi menjadi bukti ketertelusuran dan kepatuhan sistem keamanan pangan.'
            }
          ]
        },
        {
          id: 'haccp-q3',
          title: 'Kuis 3 – Analisis Bahaya dan Penentuan CCP',
          description: 'Studi kasus identifikasi bahaya biologis, kimia, fisik serta penggunaan Decision Tree CCP.',
          difficulty: 'Sulit',
          timerMinutes: 20,
          mode: 'practice',
          questions: [
            {
              id: 'hq3-1',
              type: 'mcq',
              question: 'Sebuah pabrik nugget ayam memiliki tahapan pemasakan (cooking) untuk mematikan Salmonella. Setelah tahap ini tidak ada lagi langkah pemanasan sebelum pembekuan. Tahap cooking tersebut merupakan...',
              options: ['Bukan CCP karena ada pembekuan', 'CCP (Critical Control Point)', 'PRP saja', 'Tahap opsional'],
              answerIndex: 1,
              explanation: 'Tahap cooking dirancang khusus untuk menghilangkan/menurunkan patogen ke tingkat aman dan tidak ada tahap lanjutan yang mengeliminasi bahaya tersebut, sehingga merupakan CCP.'
            },
            {
              id: 'hq3-2',
              type: 'mcq',
              question: 'Dalam Decision Tree Codex, pertanyaan pertama saat mengevaluasi suatu tahap proses adalah:',
              options: [
                'Apakah biaya alat pemantauan mahal?',
                'Apakah terdapat tindakan pengendalian preventif pada tahap ini?',
                'Apakah tahap ini dapat mengurangi ukuran kemasan?',
                'Berapa lama masa simpan produk?'
              ],
              answerIndex: 1,
              explanation: 'Q1 Decision Tree menanyakan apakah ada tindakan pengendalian pada tahap tersebut untuk bahaya signifikan yang teridentifikasi.'
            },
            {
              id: 'hq3-3',
              type: 'mcq',
              question: 'Detektor logam (metal detector) pada akhir jalur pengemasan keripik kentang berfungsi mengendalikan bahaya...',
              options: ['Biologis (Clostridium botulinum)', 'Kimia (Aflatoksin)', 'Fisik (fragmen logam)', 'Organoleptik'],
              answerIndex: 2,
              explanation: 'Metal detector mendeteksi dan menolak produk yang mengandung kontaminasi fisik berupa fragmen logam.'
            },
            {
              id: 'hq3-4',
              type: 'tf',
              question: 'Semakin banyak jumlah CCP yang ditetapkan dalam satu lini produksi, maka sistem HACCP selalu semakin baik dan efisien.',
              options: ['True', 'False'],
              answerIndex: 1,
              explanation: 'Salah (False). Terlalu banyak CCP mengaburkan fokus pengendalian. Titik yang bisa dikendalikan dengan PRP cukup ditangani melalui PRP, sehingga CCP fokus pada titik paling krusial.'
            },
            {
              id: 'hq3-5',
              type: 'mcq',
              question: 'Kehadiran alergen kacang yang tidak tercantum pada label produk biskuit merupakan contoh bahaya...',
              options: ['Bahaya Fisik', 'Bahaya Biologis', 'Bahaya Kimia', 'Bukan bahaya pangan'],
              answerIndex: 2,
              explanation: 'Alergen pangan diklasifikasikan sebagai bahaya kimia dalam analisis bahaya HACCP karena memicu reaksi imunologis berbahaya pada individu sensitif.'
            },
            {
              id: 'hq3-6',
              type: 'mcq',
              question: 'Penentuan signifikansi bahaya dalam analisis bahaya dilakukan dengan menilai dua faktor utama, yaitu...',
              options: [
                'Harga bahan dan jarak kirim',
                'Peluang kejadian (Likelihood) dan Tingkat keparahan (Severity)',
                'Jumlah pekerja dan luas pabrik',
                'Warna produk dan ukuran box'
              ],
              answerIndex: 1,
              explanation: 'Signifikansi bahaya ditentukan berdasarkan matriks risiko antara peluang munculnya bahaya (likelihood/probability) dan dampaknya terhadap kesehatan konsumen (severity).'
            }
          ]
        }
      ]
    }
  ];

  // Kurikulum & Konten Mandarin Lengkap
  const MANDARIN_CHAPTERS = [
    {
      id: 'ch1',
      number: 'Bab 1',
      title: 'Pengenalan Basic Mandarin',
      subtitle: 'Hanyu Pinyin, Pelafalan z/c/s vs zh/ch/sh, 4 Nada (声调), Hanzi & 是 (shì)',
      topics: [
        {
          id: 'ch1-pinyin',
          title: 'Hanyu Pinyin (汉语拼音)',
          type: 'lesson',
          content: 'Hanyu Pinyin adalah sistem romanisasi resmi Bahasa Mandarin. Setiap suku kata terdiri dari: Initial (konsonan awal), Final (vokal/akhiran), dan Tone (nada). Contoh: 好 = h (initial) + ao (final) + nada 3 → hǎo.',
          examples: [
            { hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'Halo' },
            { hanzi: '谢谢', pinyin: 'xièxie', meaning: 'Terima kasih' },
            { hanzi: '汉语', pinyin: 'Hànyǔ', meaning: 'Bahasa Mandarin' }
          ]
        },
        {
          id: 'ch1-zcs',
          title: 'Pelafalan z, c, s dan zh, ch, sh',
          type: 'pronunciation',
          content: 'Perbedaan kunci: z, c, s adalah bunyi ujung lidah rata di belakang gigi atas (dental), sedangkan zh, ch, sh dilafalkan dengan ujung lidah ditekuk sedikit ke langit-langit (retroflex). Bunyi c & ch memiliki hembusan napas kuat (aspirated).',
          examples: [
            { hanzi: '早', pinyin: 'zǎo', meaning: 'Pagi / awal (lidah datar)' },
            { hanzi: '找', pinyin: 'zhǎo', meaning: 'Mencari (lidah ditekuk)' },
            { hanzi: '四', pinyin: 'sì', meaning: 'Empat (lidah datar)' },
            { hanzi: '是', pinyin: 'shì', meaning: 'Adalah (lidah ditekuk)' },
            { hanzi: '茶', pinyin: 'chá', meaning: 'Teh (aspirated, ditekuk)' }
          ]
        },
        {
          id: 'ch1-tones',
          title: 'Nada Mandarin (声调 shēngdiào) & Aturan Penempatan Nada',
          type: 'lesson',
          content: 'Mandarin memiliki 4 nada utama + 1 nada netral: Nada 1 (ā) datar tinggi, Nada 2 (á) naik seperti bertanya, Nada 3 (ǎ) turun lalu naik, Nada 4 (à) tegas turun tajam. Aturan penempatan tanda nada mengikuti urutan prioritas vokal: a → o → e → i → u → ü. Khusus "iu" diletakkan di "u" (liù), "ui" di "i" (duì).',
          examples: [
            { hanzi: '妈', pinyin: 'mā', meaning: 'Nada 1: Ibu' },
            { hanzi: '麻', pinyin: 'má', meaning: 'Nada 2: Rami / kebas' },
            { hanzi: '马', pinyin: 'mǎ', meaning: 'Nada 3: Kuda' },
            { hanzi: '骂', pinyin: 'mà', meaning: 'Nada 4: Memarahi' }
          ]
        },
        {
          id: 'ch1-hanzi',
          title: 'Karakter Mandarin (汉字) & Latihan 是 (shì)',
          type: 'lesson',
          content: 'Hanzi adalah karakter logografis yang tersusun dari guratan (strokes) dengan urutan baku: kiri ke kanan, atas ke bawah, horizontal sebelum vertikal. Kata kerja penting pertama adalah 是 (shì) = "adalah" untuk menghubungkan subjek dengan kata benda. Bentuk negatifnya: 不是 (bú shì).',
          examples: [
            { hanzi: '我是学生。', pinyin: 'Wǒ shì xuésheng.', meaning: 'Saya adalah pelajar.' },
            { hanzi: '我不是老师。', pinyin: 'Wǒ bú shì lǎoshī.', meaning: 'Saya bukan guru.' }
          ]
        }
      ]
    },
    {
      id: 'ch2',
      number: 'Bab 2',
      title: 'Salam dan Perkenalan',
      subtitle: 'Menyapa, menanyakan kabar, nama, dan kewarganegaraan',
      topics: [
        {
          id: 'ch2-greet',
          title: 'Ungkapan Salam Sehari-hari',
          type: 'lesson',
          content: 'Gunakan 您好 (nín hǎo) untuk orang yang lebih tua atau situasi formal, dan 你好 (nǐ hǎo) untuk teman sebaya. Untuk bertanya nama secara sopan gunakan 您贵姓 (Nín guìxìng)? atau 你叫什么名字 (Nǐ jiào shénme míngzi)?',
          examples: [
            { hanzi: '早上好！', pinyin: 'Zǎoshang hǎo!', meaning: 'Selamat pagi!' },
            { hanzi: '你叫什么名字？', pinyin: 'Nǐ jiào shénme míngzi?', meaning: 'Siapa namamu?' },
            { hanzi: '很高兴认识你。', pinyin: 'Hěn gāoxìng rènshi nǐ.', meaning: 'Senang bertemu denganmu.' }
          ]
        }
      ]
    },
    {
      id: 'ch3',
      number: 'Bab 3',
      title: 'Angka dan Waktu',
      subtitle: 'Angka 1–100, jam, hari, dan tanggal',
      topics: [
        {
          id: 'ch3-num',
          title: 'Angka Dasar & Menyebut Jam',
          type: 'lesson',
          content: 'Angka 1-10: 一 yī, 二 èr, 三 sān, 四 sì, 五 wǔ, 六 liù, 七 qī, 八 bā, 九 jiǔ, 十 shí. Jam memakai 点 (diǎn) dan menit memakai 分 (fēn).',
          examples: [
            { hanzi: '现在几点？', pinyin: 'Xiànzài jǐ diǎn?', meaning: 'Sekarang jam berapa?' },
            { hanzi: '现在八点半。', pinyin: 'Xiànzài bā diǎn bàn.', meaning: 'Sekarang jam 08.30.' }
          ]
        }
      ]
    },
    {
      id: 'ch4',
      number: 'Bab 4',
      title: 'Keluarga & Kata Ganti',
      subtitle: 'Anggota keluarga dan kata ganti kepemilikan 的 (de)',
      topics: [
        {
          id: 'ch4-fam',
          title: 'Kata Ganti Orang & Keluarga',
          type: 'lesson',
          content: 'Kata ganti: 我 (wǒ = saya), 你 (nǐ = kamu), 他/她 (tā = dia), 们 (men) membuat bentuk jamak (我们 = kami). Tambahkan 的 (de) untuk kepemilikan: 我的妈妈 (ibu saya).',
          examples: [
            { hanzi: '这是我的爸爸。', pinyin: 'Zhè shì wǒ de bàba.', meaning: 'Ini ayah saya.' },
            { hanzi: '我有一个姐姐。', pinyin: 'Wǒ yǒu yí gè jiějie.', meaning: 'Saya punya seorang kakak perempuan.' }
          ]
        }
      ]
    },
    {
      id: 'ch5',
      number: 'Bab 5',
      title: 'Kosakata Sehari-hari & Tata Bahasa Dasar',
      subtitle: 'Kalimat sederhana S + V + O, pertanyaan 吗 (ma), dan kata tanya',
      topics: [
        {
          id: 'ch5-gram',
          title: 'Struktur Kalimat S + Waktu + V + O',
          type: 'lesson',
          content: 'Berbeda dari Bahasa Inggris/Indonesia, keterangan waktu dalam Mandarin diletakkan sebelum kata kerja (setelah atau sebelum subjek). Contoh: 我今天喝水 (Wǒ jīntiān hē shuǐ = Saya hari ini minum air). Untuk membuat pertanyaan Ya/Tidak, cukup tambahkan 吗 (ma) di akhir kalimat!',
          examples: [
            { hanzi: '你喜欢喝茶吗？', pinyin: 'Nǐ xǐhuan hē chá ma?', meaning: 'Apakah kamu suka minum teh?' },
            { hanzi: '我今天学习中文。', pinyin: 'Wǒ jīntiān xuéxí Zhōngwén.', meaning: 'Hari ini saya belajar Bahasa Mandarin.' }
          ]
        }
      ]
    },
    {
      id: 'ch6',
      number: 'Bab 6',
      title: 'Percakapan Sehari-hari, Membaca & Latihan HSK',
      subtitle: 'Dialog restoran, belanja, dan simulasi pemahaman HSK 1–2',
      topics: [
        {
          id: 'ch6-conv',
          title: 'Dialog Praktis & Teks Pendek HSK',
          type: 'lesson',
          content: 'Dalam percakapan sehari-hari, gunakan 请问 (qǐngwèn = permisi, tanya), 多少钱 (duōshao qián = berapa harganya), dan 我想要... (wǒ xiǎng yào... = saya ingin...).',
          examples: [
            { hanzi: '请问，这个多少钱？', pinyin: 'Qǐngwèn, zhège duōshao qián?', meaning: 'Permisi, yang ini berapa harganya?' },
            { hanzi: '我要一杯冰茶。', pinyin: 'Wǒ yào yì bēi bīngchá.', meaning: 'Saya mau satu gelas es teh.' }
          ]
        }
      ]
    }
  ];

  const MANDARIN_VOCAB = [
    { id: 'v1', category: 'Salam', hanzi: '你好', pinyin: 'nǐ hǎo', meaning: 'Halo', example: '你好，我是Biwa! (Halo, saya Biwa!)' },
    { id: 'v2', category: 'Salam', hanzi: '谢谢', pinyin: 'xièxie', meaning: 'Terima kasih', example: '谢谢你的帮助。(Terima kasih atas bantuanmu.)' },
    { id: 'v3', category: 'Salam', hanzi: '不客气', pinyin: 'bú kèqi', meaning: 'Sama-sama', example: '不客气！(Sama-sama!)' },
    { id: 'v4', category: 'Salam', hanzi: '再见', pinyin: 'zàijiàn', meaning: 'Sampai jumpa', example: '明天再见！(Sampai jumpa besok!)' },
    { id: 'v5', category: 'Dasar', hanzi: '是', pinyin: 'shì', meaning: 'Adalah', example: '他是老师。(Dia adalah guru.)' },
    { id: 'v6', category: 'Dasar', hanzi: '不', pinyin: 'bù', meaning: 'Tidak / Bukan', example: '我不喝咖啡。(Saya tidak minum kopi.)' },
    { id: 'v7', category: 'Kata Ganti', hanzi: '我', pinyin: 'wǒ', meaning: 'Saya', example: '我学习中文。(Saya belajar Mandarin.)' },
    { id: 'v8', category: 'Kata Ganti', hanzi: '你', pinyin: 'nǐ', meaning: 'Kamu', example: '你好吗？(Apa kabarmu?)' },
    { id: 'v9', category: 'Keluarga', hanzi: '妈妈', pinyin: 'māma', meaning: 'Ibu', example: '我爱我的妈妈。(Saya sayang ibu saya.)' },
    { id: 'v10', category: 'Keluarga', hanzi: '爸爸', pinyin: 'bàba', meaning: 'Ayah', example: '爸爸在工作。(Ayah sedang bekerja.)' },
    { id: 'v11', category: 'Angka & Waktu', hanzi: '今天', pinyin: 'jīntiān', meaning: 'Hari ini', example: '今天天气很好。(Cuaca hari ini sangat bagus.)' },
    { id: 'v12', category: 'Angka & Waktu', hanzi: '明天', pinyin: 'míngtiān', meaning: 'Besok', example: '我明天有考试。(Besok saya ada ujian.)' },
    { id: 'v13', category: 'Sehari-hari', hanzi: '学习', pinyin: 'xuéxí', meaning: 'Belajar', example: '我们一起学习吧！(Ayo belajar bersama!)' },
    { id: 'v14', category: 'Sehari-hari', hanzi: '喜欢', pinyin: 'xǐhuan', meaning: 'Suka', example: '我喜欢草莓。(Saya suka stroberi.)' },
    { id: 'v15', category: 'Sehari-hari', hanzi: '喝茶', pinyin: 'hē chá', meaning: 'Minum teh', example: '你想喝茶吗？(Kamu mau minum teh?)' },
    { id: 'v16', category: 'Sehari-hari', hanzi: '水', pinyin: 'shuǐ', meaning: 'Air', example: '请给我一杯水。(Tolong beri saya segelas air.)' },
    { id: 'v17', category: 'HSK', hanzi: '老师', pinyin: 'lǎoshī', meaning: 'Guru', example: '老师好！(Halo Guru!)' },
    { id: 'v18', category: 'HSK', hanzi: '学生', pinyin: 'xuésheng', meaning: 'Pelajar / Mahasiswa', example: '我是大学生。(Saya mahasiswa.)' }
  ];

  const MANDARIN_QUIZ_BANK = [
    { id: 'mq1', kind: 'pinyin-hanzi', prompt: 'Pilih Hanzi untuk Pinyin "nǐ hǎo":', options: ['谢谢', '你好', '再见', '老师'], answerIndex: 1, explain: '你好 (nǐ hǎo) berarti Halo.' },
    { id: 'mq2', kind: 'tone', prompt: 'Kata "mǎ" (马) menggunakan nada ke berapa?', options: ['Nada 1 (datar)', 'Nada 2 (naik)', 'Nada 3 (turun-naik)', 'Nada 4 (tegas turun)'], answerIndex: 2, explain: 'Tanda ˇ di atas "a" adalah Nada 3 (turun lalu naik).' },
    { id: 'mq3', kind: 'hanzi-meaning', prompt: 'Apa arti dari "学习" (xuéxí)?', options: ['Makan', 'Tidur', 'Belajar', 'Bekerja'], answerIndex: 2, explain: '学习 (xuéxí) artinya belajar.' },
    { id: 'mq4', kind: 'pinyin-rule', prompt: 'Pada kata "liù" (enam), tanda nada diletakkan di huruf mana?', options: ['Di huruf i', 'Di huruf u', 'Di huruf l', 'Tidak perlu nada'], answerIndex: 1, explain: 'Aturan khusus: pada kombinasi "iu", nada diletakkan pada vokal kedua yaitu "u" (liù).' },
    { id: 'mq5', kind: 'grammar', prompt: 'Lengkapi kalimat: "我 ___ 学生" (Saya adalah pelajar).', options: ['是 (shì)', '有 (yǒu)', '在 (zài)', '喝 (hē)'], answerIndex: 0, explain: '是 (shì) digunakan untuk menghubungkan subjek dengan kata benda.' },
    { id: 'mq6', kind: 'listening', audioText: '谢谢', prompt: 'Dengarkan audio pelafalan, kata apa yang diucapkan?', options: ['再见 (zàijiàn)', '谢谢 (xièxie)', '你好 (nǐ hǎo)', '妈妈 (māma)'], answerIndex: 1, explain: 'Audio melafalkan 谢谢 (xièxie) yang berarti Terima kasih.' },
    { id: 'mq7', kind: 'listening', audioText: '明天见', prompt: 'Dengarkan audio berikut, apa artinya?', options: ['Sampai jumpa besok', 'Selamat pagi', 'Saya suka teh', 'Siapa namamu'], answerIndex: 0, explain: '明天见 (míngtiān jiàn) berarti sampai jumpa besok.' },
    { id: 'mq8', kind: 'tf', prompt: 'Benar atau Salah: Bunyi "zh, ch, sh" diucapkan dengan ujung lidah sedikit ditekuk ke atas langit-langit.', options: ['Benar', 'Salah'], answerIndex: 0, explain: 'Benar! zh, ch, sh adalah konsonan retroflex.' }
  ];

  // TOEFL ITP Learning Modules & Question Bank (Target 600)
  const TOEFL_LESSONS = {
    listening: [
      { title: 'Part A: Short Conversations', formula: 'Focus on the 2nd Speaker + Synonyms + Negatives + Suggestions', strategy: 'Jawaban hampir selalu berasal dari implikasi pembicara kedua. Hindari pilihan yang bunyinya persis sama dengan rekaman (sound-alike trap), pilihlah sinonim/parafrase!', example: 'M: "Are you ready for the exam?" / W: "I wish I had studied harder." → Implikasi: She is not well prepared.' },
      { title: 'Part B: Longer Conversations', formula: 'Topic + Who/Where + Sequence + Future Action', strategy: 'Perhatikan topik di kalimat pertama, identifikasi siapa pembicara (mahasiswa-dosen, pustakawan-mahasiswa), dan catat urutan kejadian.', example: 'Topik diskusi tugas lab atau pendaftaran mata kuliah.' },
      { title: 'Part C: Talks and Lectures', formula: 'Main Topic + Purpose + Supporting Details + Cause-Effect', strategy: 'Dengarkan pembukaan kuliah untuk ide pokok, perhatikan kata transisi ("however", "firstly", "as a result") untuk soal detail.', example: 'Kuliah biologi tentang adaptasi tanaman atau sejarah arsitektur.' }
    ],
    structure: [
      { title: 'Subject & Verb + Subject-Verb Agreement', formula: '1 Clause = 1 Subject + 1 Main Verb', strategy: 'Abaikan frasa preposisi (in the room, of the students) saat menentukan tunggal/jamaknya kata kerja.', example: 'The quality of these organic products IS (bukan are) very high.' },
      { title: 'Noun, Adjective, and Adverb Clauses', formula: 'Subordinator + S + V (tidak boleh double main verb tanpa konektor)', strategy: 'Cek apakah ada 2 verb utama: jika ada, wajib ada conjunction (that, which, who, although, because).', example: 'The researcher WHO discovered the enzyme won an award.' },
      { title: 'Parallel Structure & Inversion', formula: 'A, B, and C (harus setara bentuk kata) | Negative Adverb + Aux + S + V', strategy: 'Setelah "not only", "neither", "both", dan "and/or", pastikan bentuk kata sejajar (noun-noun, Ving-Ving). Jika kalimat diawali "Never/Seldom/Not only", balik posisi Auxiliary sebelum Subject!', example: 'Seldom HAVE I seen such a thorough safety audit.' },
      { title: 'Word Forms & Written Expression Error ID', formula: 'Adj + Noun | Adv + Adj/Verb | Prep + V-ing/Noun', strategy: 'Di Written Expression (cari bagian salah A/B/C/D), cek: Agreement, Tense, Word Form (-tion vs -tive vs -ly), Pronoun reference, dan Preposition.', example: 'The machine operates EFFICIENT (salah → harusnya EFFICIENTLY).' }
    ],
    reading: [
      { title: 'Main Idea & Author\'s Purpose', formula: 'Topic Sentence (kalimat 1–2 tiap paragraf) + Conclusion', strategy: 'Jangan memilih jawaban yang terlalu sempit (hanya bahas 1 detail) atau terlalu luas (di luar teks).', example: 'Words like "primarily", "mainly concerned with" merujuk pada Main Idea.' },
      { title: 'Detail, Inference & Reference', formula: 'Keyword Scan → Read Surrounding 2 Sentences', strategy: 'Untuk Reference ("it", "they", "which"), ganti kata ganti tersebut dengan masing-masing opsi lalu baca ulang kalimatnya.', example: 'Inference menanyakan kesimpulan logis yang tersirat, bukan yang tertulis persis.' },
      { title: 'Vocabulary in Context & Organization', formula: 'Context Clues (synonym, contrast, example)', strategy: 'Coba tutup kata yang ditanyakan lalu tebak kata pengganti yang paling pas dengan makna kalimat.', example: '"Ubiquitous" dalam kalimat tentang plastik → "found everywhere".' }
    ]
  };

  const TOEFL_BANK = {
    listening: [
      { id: 'tl1', part: 'Part A', topic: 'Short Conversation', difficulty: 'Sedang', speaker1: 'Did you get a chance to review the HACCP audit report before lunch?', speaker2: 'Honestly, I have been swamped with lab samples all morning.', question: 'What does the woman imply?', options: ['She has already finished reviewing the report.', 'She has not had time to read the report yet.', 'She prefers eating lunch in the laboratory.', 'She submitted the lab samples yesterday.'], answerIndex: 1, explain: '"Swamped with lab samples" berarti sangat sibuk, sehingga ia belum sempat meninjau laporan.' },
      { id: 'tl2', part: 'Part A', topic: 'Short Conversation', difficulty: 'Mudah', speaker1: 'Should we take the shuttle bus to the library or walk?', speaker2: 'Why not walk? The weather is finally cool and sunny.', question: 'What does the woman suggest?', options: ['Taking the shuttle bus', 'Staying inside the library', 'Walking to the library', 'Waiting for cooler weather'], answerIndex: 2, explain: '"Why not walk?" adalah ungkapan saran untuk berjalan kaki.' },
      { id: 'tl3', part: 'Part A', topic: 'Short Conversation', difficulty: 'Sedang', speaker1: 'Mark told me he failed the chemistry midterm.', speaker2: 'He could not have been more surprised when he saw the actual score—he got an A!', question: 'What does the woman mean?', options: ['Mark actually received a very high grade.', 'Mark was disappointed with his midterm score.', 'Mark refused to check his exam result.', 'Mark failed chemistry twice.'], answerIndex: 0, explain: 'Ungkapan "could not have been more surprised—he got an A" menunjukkan Mark ternyata mendapat nilai A.' },
      { id: 'tl4', part: 'Part B', topic: 'Longer Conversation', difficulty: 'Sedang', speaker1: 'Excuse me, Professor Lin, I am having trouble narrowing down my food microbiology research topic.', speaker2: 'Well, instead of studying all dairy products, why don’t you focus specifically on probiotic survival in yogurt storage? That way your lab tests stay manageable within six weeks.', question: 'What does Professor Lin advise the student to do?', options: ['Change her major to biology', 'Focus on a narrower topic about yogurt probiotics', 'Extend the semester by six weeks', 'Study every type of dairy product'], answerIndex: 1, explain: 'Profesor menyarankan mempersempit topik ke ketahanan probiotik pada penyimpanan yogurt agar riset selesai dalam 6 minggu.' },
      { id: 'tl5', part: 'Part C', topic: 'Talk / Lecture', difficulty: 'Sulit', speaker1: 'Today we examine bioluminescence in deep-sea organisms. Unlike sunlight-driven ecosystems on land, deep ocean fish and bacteria generate light chemically using luciferin and the enzyme luciferase. This adaptation helps them attract prey, confuse predators, and communicate in pitch-black waters.', speaker2: '', question: 'According to the lecture, what is the primary purpose of bioluminescence mentioned?', options: ['To absorb sunlight from the ocean surface', 'To aid in hunting, defense, and communication', 'To increase water temperature in deep trenches', 'To replace oxygen during respiration'], answerIndex: 1, explain: 'Dosen menjelaskan bioluminesensi membantu menarik mangsa (attract prey), mengecoh predator (confuse predators), dan berkomunikasi.' }
    ],
    structure: [
      { id: 'ts1', part: 'Structure', topic: 'Subject-Verb Agreement', difficulty: 'Mudah', question: 'The collection of rare manuscripts in the university archives ___ over four centuries old.', options: ['are', 'is', 'were', 'have been'], answerIndex: 1, explain: 'Subjek utamanya adalah kata tunggal "The collection", bukan "manuscripts", sehingga verb-nya tunggal: "is".' },
      { id: 'ts2', part: 'Structure', topic: 'Inversion', difficulty: 'Sulit', question: 'Not only ___ the safety standards, but the factory also reduced its energy waste by thirty percent.', options: ['did the factory exceed', 'the factory exceeded', 'exceeded the factory', 'was exceeded the factory'], answerIndex: 0, explain: 'Kalimat diawali ekspresi negatif "Not only", wajib menggunakan inversi: Auxiliary (did) + Subject + Verb dasar (exceed).' },
      { id: 'ts3', part: 'Structure', topic: 'Adjective Clause', difficulty: 'Sedang', question: 'Pasteurization is a thermal process ___ reduces pathogenic microorganisms in liquid foods.', options: ['what', 'that', 'whom', 'where'], answerIndex: 1, explain: '"that" (atau "which") berfungsi sebagai relative pronoun untuk benda ("process") sekaligus subjek klausa.' },
      { id: 'ts4', part: 'Structure', topic: 'Parallel Structure', difficulty: 'Sedang', question: 'Effective quality assurance requires careful planning, accurate documentation, and ___.', options: ['monitor consistently', 'to monitoring consistently', 'consistent monitoring', 'consistently monitored'], answerIndex: 2, explain: 'Elemen sejajar berupa noun phrase: "careful planning", "accurate documentation", dan "consistent monitoring".' },
      { id: 'ts5', part: 'Written Expression', topic: 'Error Identification', difficulty: 'Sedang', question: 'Identify the incorrect underlined part: "[A] Despite of the heavy rain], the [B] outdoor graduation] ceremony [C] proceeded smoothly] as [D] scheduled]."', options: ['[A] Despite of', '[B] outdoor graduation', '[C] proceeded smoothly', '[D] scheduled'], answerIndex: 0, explain: '"Despite" tidak pernah diikuti "of". Gunakan "Despite the heavy rain" atau "In spite of the heavy rain".' },
      { id: 'ts6', part: 'Written Expression', topic: 'Word Form', difficulty: 'Sulit', question: 'Identify the incorrect underlined part: "The [A] newly installed] sensors measure [B] temperature changes] with [C] remarkable] [D] accurate]."', options: ['[A] newly installed', '[B] temperature changes', '[C] remarkable', '[D] accurate'], answerIndex: 3, explain: 'Setelah kata sifat "remarkable" diperlukan kata benda (noun), yaitu "accuracy", bukan adjective "accurate".' }
    ],
    reading: [
      {
        id: 'tr1', part: 'Reading', topic: 'Main Idea', difficulty: 'Sedang',
        passage: 'Urban vertical farming has emerged as a promising supplement to conventional agriculture. By growing crops in stacked indoor layers using LED lighting and hydroponic nutrient solutions, vertical farms can operate year-round regardless of weather conditions. Moreover, locating these facilities near city centers dramatically cuts transportation emissions and water usage by up to 95 percent compared with open-field farming. Nevertheless, high initial equipment costs and substantial electricity demand remain significant hurdles to widespread adoption.',
        question: 'What is the main idea of the passage?',
        options: [
          'Open-field farming will completely disappear within ten years.',
          'Vertical farming offers major resource and location benefits despite high energy and startup costs.',
          'LED lighting is too expensive for any agricultural purpose.',
          'Hydroponic crops taste worse than traditional vegetables.'
        ],
        answerIndex: 1,
        explain: 'Paragraf membahas keunggulan vertical farming (hemat air, bebas cuaca, dekat kota) sekaligus tantangannya (biaya awal & listrik tinggi).'
      },
      {
        id: 'tr2', part: 'Reading', topic: 'Vocabulary in Context', difficulty: 'Mudah',
        passage: 'Urban vertical farming has emerged as a promising supplement to conventional agriculture... Nevertheless, high initial equipment costs and substantial electricity demand remain significant hurdles to widespread adoption.',
        question: 'The word "hurdles" in the passage is closest in meaning to...',
        options: ['advantages', 'obstacles', 'profits', 'regulations'],
        answerIndex: 1,
        explain: '"Hurdles" berarti rintangan atau hambatan (obstacles).'
      },
      {
        id: 'tr3', part: 'Reading', topic: 'Detail Information', difficulty: 'Mudah',
        passage: 'Urban vertical farming has emerged as a promising supplement to conventional agriculture... Moreover, locating these facilities near city centers dramatically cuts transportation emissions and water usage by up to 95 percent compared with open-field farming.',
        question: 'According to the passage, how much water can vertical farms save compared to open-field farming?',
        options: ['Up to 30 percent', 'Up to 50 percent', 'Up to 75 percent', 'Up to 95 percent'],
        answerIndex: 3,
        explain: 'Teks secara eksplisit menyebut penghematan air hingga 95 persen ("by up to 95 percent").'
      },
      {
        id: 'tr4', part: 'Reading', topic: 'Inference', difficulty: 'Sulit',
        passage: 'Urban vertical farming has emerged as a promising supplement to conventional agriculture. By growing crops in stacked indoor layers using LED lighting and hydroponic nutrient solutions, vertical farms can operate year-round regardless of weather conditions. Nevertheless, high initial equipment costs and substantial electricity demand remain significant hurdles to widespread adoption.',
        question: 'What can be inferred about renewable energy integration for vertical farms?',
        options: [
          'Cheaper clean electricity could help vertical farms become more viable.',
          'Vertical farms do not use any electricity at all.',
          'Weather conditions stop vertical farms from operating indoors.',
          'Transportation emissions increase when farms are inside cities.'
        ],
        answerIndex: 0,
        explain: 'Karena teks menyebut kebutuhan listrik tinggi sebagai kendala utama, listrik bersih yang lebih murah secara logis akan meningkatkan kelayakan vertical farming.'
      }
    ]
  };

  // Tabel Konversi Estimasi TOEFL ITP Level 1 (Skala 310 - 677)
  // Rumus interpolasi akurasi ke skala ETS section (Listening 31-68, Structure 31-68, Reading 31-67)
  function convertToeflSectionScore(accuracyRatio, section) {
    const min = 31;
    const max = section === 'reading' ? 67 : 68;
    // Kurva sedikit non-linear realistis seperti tabel konversi ITP
    const curved = Math.pow(Math.max(0, Math.min(1, accuracyRatio)), 0.92);
    return Math.round(min + curved * (max - min));
  }

  function calculateToeflTotal(s1, s2, s3) {
    return Math.round(((s1 + s2 + s3) * 10) / 3);
  }

  // Kartu Motivasi (Legal + Bisa Ditambah Gambar Sendiri oleh Pengguna)
  const MOTIVATION_CARDS = [
    {
      id: 'm1',
      mascot: 'momonga',
      english: "It'll work out somehow! Let's keep trying!",
      indonesian: 'Semuanya pasti akan berjalan baik pada akhirnya! Ayo terus mencoba!',
      vocab: '"Work out somehow" = berhasil/terselesaikan entah bagaimana; ungkapan penyemangat saat menghadapi hal sulit.'
    },
    {
      id: 'm2',
      mascot: 'chiikawa',
      english: "It's okay, let's try again! One step at a time!",
      indonesian: 'Tidak apa-apa, ayo coba lagi! Selangkah demi selangkah!',
      vocab: '"One step at a time" = bertahap sedikit demi sedikit tanpa terburu-buru.'
    },
    {
      id: 'm3',
      mascot: 'hachiware',
      english: "If there's even one good shot, then it's all good, right?! Ei ei oh!",
      indonesian: 'Kalau masih ada satu peluang bagus saja, semuanya masih aman kan?! Semangat (Ei ei oh)!',
      vocab: '"Good shot" = peluang/kesempatan bagus; "It\'s all good" = semuanya baik-baik saja.'
    },
    {
      id: 'm4',
      mascot: 'usagi',
      english: "You're doing great! Don't lose hope — target 600 & HSK mastery await!",
      indonesian: 'Kamu sudah melakukan yang terbaik! Jangan putus asa — target 600 & mahir Mandarin menantimu!',
      vocab: '"Lose hope" = kehilangan harapan / putus asa.'
    }
  ];

  const DEFAULT_NOTES = [
    {
      id: 'n1',
      title: 'Ringkasan 7 Prinsip HACCP',
      category: 'My Classes',
      color: 'pink',
      favorite: true,
      labels: ['HACCP', 'UAS'],
      content: '- [x] Analisis bahaya (Biologis, Kimia, Fisik)\n- [x] Penentuan CCP dengan Decision Tree\n- [ ] Hafalkan contoh batas kritis pasteurisasi & metal detector\n- [ ] Review tindakan koreksi & verifikasi',
      updatedAt: '2026-12-12T08:00:00.000Z'
    },
    {
      id: 'n2',
      title: 'Aturan Penempatan Nada Mandarin',
      category: 'Mandarin',
      color: 'lavender',
      favorite: false,
      labels: ['Pinyin', 'Bab 1'],
      content: 'Urutan prioritas huruf untuk tanda nada: a > o > e > i > u > ü.\nKecuali "iu" (taruh di u) dan "ui" (taruh di i).',
      updatedAt: '2026-12-12T08:30:00.000Z'
    }
  ];

  return {
    MASCOT_SVGS,
    DEFAULT_CLASSES,
    MANDARIN_CHAPTERS,
    MANDARIN_VOCAB,
    MANDARIN_QUIZ_BANK,
    TOEFL_LESSONS,
    TOEFL_BANK,
    convertToeflSectionScore,
    calculateToeflTotal,
    MOTIVATION_CARDS,
    DEFAULT_NOTES
  };
})();
