/**
 * LocalSpin AI SaaS - Interactive Client Engine v1.2.0 (DPES v1.3 HTML Visual Handoff)
 * Synchronized with src/domain/spintaxEngine.js, src/domain/autoSpinLanguageEngine.js,
 * and src/domain/copyscapeVerifier.js.
 * Features:
 * - Multi-Project Manager (Project A, Project B, etc.) with up to 99 Reference Images per Project
 * - Dynamic Image Title (`title="..."`) & Alt-Text adapted to Topic + Region
 * - Main Article Column (Kolom Artikel Utama) with Auto-Language Detection (ID / EN / Mixed) & Auto-Nested Spin
 * - Auto-Template Wrapper (Auto-Header H1 + Project Images + Spun Body + Auto-URL + Auto-CTA WhatsApp)
 * - Anti-Trash Capacity & Safe Article Recommendation Calculator
 */

const MAX_IMAGES_PER_PROJECT = 99;

const LOCALSPIN_REGIONS =
  (typeof window !== 'undefined' && Array.isArray(window.INDONESIAN_REGIONS_DATA) && window.INDONESIAN_REGIONS_DATA.length > 0)
    ? window.INDONESIAN_REGIONS_DATA
    : [
        {
          id: 'wil-jabar',
          wilayah: 'Jawa Barat',
          karakteristikWilayah: 'koridor ekonomi kreatif dan industri Priangan hingga megapolitan penyangga ibu kota',
          daerahList: [
            {
              id: 'jabar-bandung-kota',
              jenis: 'Kota',
              nama: 'Bandung',
              labelLengkap: 'Kota Bandung',
              konteksDaerah: 'pusat komersial, pendidikan tinggi, dan bisnis kreatif di cekungan Bandung',
              kecamatan: [
                { nama: 'Coblong', konteks: 'kawasan kampus, kuliner, dan hunian padat di Bandung Utara' },
                { nama: 'Buahbatu', konteks: 'koridor hunian keluarga dan akses utama menuju Bandung Selatan' }
              ]
            }
          ]
        }
      ];

const DEFAULT_PROJECTS_STATE = {
  proj_a: {
    id: 'proj_a',
    name: 'Project A — Solar Panel & Audit Energi',
    topic: 'Jasa Instalasi Panel Surya & Audit Energi',
    rawMainArticle:
      'Layanan pemasangan panel surya terbaik dan profesional untuk rumah maupun gedung komersial. Tim teknisi berpengalaman kami memberikan solusi hemat biaya listrik dengan kualitas instalasi bergaransi resmi.\n\nSetiap pelanggan mendapatkan pemeriksaan lokasi menyeluruh agar kapasitas sistem yang dipasang sesuai kebutuhan daya harian bangunan.',
    autoTemplateEnabled: true,
    whatsappNumber: '6281234567890',
    whatsappLabel: 'Chat WhatsApp Spesialis Panel Surya',
    targetUrl: 'https://nusantaraseo.id/panel-surya',
    anchorText: 'katalog paket panel surya resmi',
    linkRel: 'dofollow',
    callToAction: 'Hubungi tim spesialis kami untuk jadwal konsultasi dan survei gratis di lokasi Anda',
    imagesPerArticle: 2,
    imageTitlePattern: '{{topik}} — Dokumentasi #{{ nomor_gambar }} Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}',
    imageAltPattern: '{Dokumentasi pengerjaan|Tim teknisi lapangan|Proses instalasi resmi|Standar kerja profesional} {{topik}} #{{ nomor_gambar }} di Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}',
    images: []
  },
  proj_b: {
    id: 'proj_b',
    name: 'Project B — Kontraktor Renovasi & Interior',
    topic: 'Jasa Kontraktor Renovasi Rumah & Bangunan',
    rawMainArticle:
      'Jasa kontraktor renovasi rumah terpercaya dengan rincian biaya transparan dan pengerjaan cepat tepat waktu. Tim arsitek serta teknisi sipil ahli kami siap menangani perbaikan struktur, pengecatan, hingga pembaruan interior terbaik.\n\nKami memastikan kualitas material bangunan selalu terjamin dan dilengkapi garansi pemeliharaan tertulis bagi setiap pelanggan.',
    autoTemplateEnabled: true,
    whatsappNumber: '6281987654321',
    whatsappLabel: 'Konsultasi WhatsApp Tim Renovasi',
    targetUrl: 'https://nusantaraseo.id/kontraktor-renovasi',
    anchorText: 'portofolio proyek renovasi bangunan',
    linkRel: 'dofollow',
    callToAction: 'Diskusikan RAB dan jadwal survei renovasi bangunan Anda bersama tim teknis kami hari ini',
    imagesPerArticle: 2,
    imageTitlePattern: '{{topik}} — Proyek #{{ nomor_gambar }} Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}',
    imageAltPattern: '{Proyek renovasi bangunan|Tim sipil & arsitek|Pengerjaan interior rapi|Standar konstruksi resmi} {{topik}} #{{ nomor_gambar }} di Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}',
    images: []
  }
};

const ID_MARKERS = new Set([
  'yang', 'dan', 'di', 'ini', 'untuk', 'dengan', 'dalam', 'tidak', 'akan', 'dari',
  'pada', 'adalah', 'atau', 'juga', 'kami', 'anda', 'bisa', 'dapat', 'lebih', 'sebagai',
  'oleh', 'karena', 'tersebut', 'sangat', 'layanan', 'jasa', 'harga', 'terbaik', 'murah',
  'profesional', 'kecamatan', 'kota', 'kabupaten', 'wilayah', 'kebutuhan', 'solusi'
]);

const EN_MARKERS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'your', 'our', 'are',
  'can', 'will', 'have', 'more', 'best', 'service', 'services', 'professional',
  'quality', 'solution', 'solutions', 'trusted', 'affordable', 'reliable', 'area', 'local'
]);

const ID_NESTED_DICT = [
  { pattern: /\b(layanan|jasa)\b/gi, replacement: '{layanan|jasa|{solusi teknis|penanganan profesional|unit layanan}}' },
  { pattern: /\b(terbaik|unggulan)\b/gi, replacement: '{terbaik|unggulan|{pilihan utama|berstandar tinggi|paling direkomendasikan}}' },
  { pattern: /\b(terpercaya|amanah|resmi)\b/gi, replacement: '{terpercaya|resmi|{berpengalaman luas|memiliki reputasi teruji|bersertifikat lengkap}}' },
  { pattern: /\b(profesional|ahli|berpengalaman)\b/gi, replacement: '{profesional|ahli|{berpengalaman tinggi|kompeten di bidangnya|terlatih secara teknis}}' },
  { pattern: /\b(cepat|responsif|sigap)\b/gi, replacement: '{cepat|responsif|{sigap di lapangan|tepat waktu sesuai jadwal|tanpa waktu tunggu lama}}' },
  { pattern: /\b(murah|terjangkau|hemat)\b/gi, replacement: '{terjangkau|hemat anggaran|{kompetitif dan transparan|rasional tanpa biaya tersembunyi|ramah di kantong}}' },
  { pattern: /\b(bergaransi|jaminan)\b/gi, replacement: '{bergaransi resmi|dilengkapi jaminan mutu|{memiliki garansi tertulis|dijamin keamanannya|didukung layanan purna jual}}' },
  { pattern: /\b(pelanggan|klien|konsumen)\b/gi, replacement: '{pelanggan|klien|{pemilik properti|masyarakat maupun pelaku usaha|pengguna jasa}}' },
  { pattern: /\b(masalah|kendala|kerusakan)\b/gi, replacement: '{masalah|kendala|{hambatan teknis|gangguan fungsi|persoalan di lapangan}}' },
  { pattern: /\b(solusi|penanganan)\b/gi, replacement: '{solusi|penanganan|{langkah penyelesaian|metode perbaikan|pendekatan teknis}}' },
  { pattern: /\b(kualitas|mutu)\b/gi, replacement: '{kualitas|mutu|{standar hasil kerja|ketahanan jangka panjang|performa pengerjaan}}' },
  { pattern: /\b(biaya|harga|tarif|anggaran)\b/gi, replacement: '{biaya|estimasi anggaran|{rincian harga|skema tarif|investasi pengerjaan}}' },
  { pattern: /\b(tim|teknisi|petugas)\b/gi, replacement: '{tim teknis|personel lapangan|{tenaga spesialis|teknisi berpengalaman|petugas operasional}}' },
  { pattern: /\b(rumah|bangunan|gedung|properti)\b/gi, replacement: '{hunian|bangunan|{properti rumah tangga|gedung komersial|tempat usaha}}' },
  { pattern: /\b(memberikan|menghadirkan|menyediakan)\b/gi, replacement: '{memberikan|menghadirkan|{menyediakan|menawarkan|memastikan}}' },
  { pattern: /\b(mendapatkan|memperoleh|meraih)\b/gi, replacement: '{mendapatkan|memperoleh|{menerima secara langsung|merasakan manfaat|memastikan}}' },
  { pattern: /\b(pemasangan|instalasi|pengerjaan)\b/gi, replacement: '{pemasangan|instalasi|{pengerjaan teknis|implementasi sistem|penanganan lapangan}}' },
  { pattern: /\b(sesuai|selaras|mengikuti)\b/gi, replacement: '{sesuai|mengikuti|{selaras dengan|berdasarkan perhitungan|disesuaikan dengan}}' },
  { pattern: /\b(kebutuhan|keperluan|permintaan)\b/gi, replacement: '{kebutuhan|keperluan|{permintaan aktual|skala pemakaian|spesifikasi}}' },
  { pattern: /\b(memiliki|mempunyai|punya)\b/gi, replacement: '{memiliki|mempunyai|{menghadirkan|dilengkapi dengan|menawarkan}}' },
  { pattern: /\b(sangat|amat|begitu)\b/gi, replacement: '{sangat|begitu|{luar biasa|cukup|benar-benar}}' },
  { pattern: /\b(banyak|beragam|berbagai)\b/gi, replacement: '{banyak|berbagai|{beragam|sejumlah|puluhan hingga ratusan}}' },
  { pattern: /\b(populer|terkenal|favorit)\b/gi, replacement: '{populer|terkenal|{banyak diminati|menjadi favorit|dikenal luas}}' },
  { pattern: /\b(khas|unik|spesial|istimewa)\b/gi, replacement: '{khas|unik|{istimewa|berkarakter kuat|sulit ditandingi}}' },
  { pattern: /\b(produk|barang|komoditas|menu)\b/gi, replacement: '{produk|pilihan utama|{varian unggulan|koleksi terbaik|penawaran spesial}}' },
  { pattern: /\b(membuat|menjadikan|menciptakan)\b/gi, replacement: '{membuat|menjadikan|{menciptakan|menghasilkan|mendorong}}' },
  { pattern: /\b(membantu|mendukung|memudahkan)\b/gi, replacement: '{membantu|mendukung|{memudahkan|mempercepat|mengoptimalkan}}' },
  { pattern: /\b(menjaga|merawat|mempertahankan)\b/gi, replacement: '{menjaga|mempertahankan|{merawat|melindungi|memastikan konsistensi}}' },
  { pattern: /\b(cocok|tepat|ideal)\b/gi, replacement: '{cocok|tepat|{ideal|sangat sesuai|pas}}' },
  { pattern: /\b(nikmat|lezat|enak|segar)\b/gi, replacement: '{nikmat|berkualitas|{segar dan autentik|memanjakan selera|bercita rasa tinggi}}' },
  { pattern: /\b(lokasi|tempat|area|kawasan)\b/gi, replacement: '{lokasi|kawasan|{area sekitar|titik strategis|wilayah}}' },
  { pattern: /\b(sekarang|kini|saat ini)\b/gi, replacement: '{kini|saat ini|{pada era modern ini|sekarang juga|hari ini}}' },
  { pattern: /\b(hubungi|kontak|kunjungi)\b/gi, replacement: '{hubungi|kunjungi|{konsultasikan bersama|akses layanan|temui tim}}' },
  { pattern: /\b(dunia|pasar|industri)\b/gi, replacement: '{pasar luas|berbagai kalangan|{skala nasional hingga global|komunitas luas|industri terkait}}' },
  { pattern: /\b(setiap|seluruh|semua)\b/gi, replacement: '{setiap|seluruh|{masing-masing|semua|tiap-tiap}}' },
  { pattern: /\b(untuk|bagi|guna)\b/gi, replacement: '{untuk|bagi|{guna memenuhi|dalam mendukung|khusus}}' },
  { pattern: /\b(dengan|memakai|menggunakan)\b/gi, replacement: '{dengan|menggunakan|{berbekal|didukung|memanfaatkan}}' }
];

const EN_NESTED_DICT = [
  { pattern: /\b(service|services)\b/gi, replacement: '{service|professional assistance|{technical solutions|specialized support|dedicated service}}' },
  { pattern: /\b(best|top|leading)\b/gi, replacement: '{best|top-rated|{industry-leading|highly recommended|premier}}' },
  { pattern: /\b(trusted|reliable|dependable)\b/gi, replacement: '{trusted|reliable|{fully certified|proven and dependable|well-established}}' },
  { pattern: /\b(professional|expert|experienced)\b/gi, replacement: '{professional|expert|{highly experienced|certified specialist|skilled technical}}' },
  { pattern: /\b(fast|quick|rapid)\b/gi, replacement: '{fast|prompt|{rapid-response|on-schedule|time-efficient}}' },
  { pattern: /\b(affordable|cheap|cost-effective)\b/gi, replacement: '{affordable|cost-effective|{transparently priced|budget-friendly|competitively priced}}' },
  { pattern: /\b(quality|standard)\b/gi, replacement: '{quality|craftsmanship|{long-lasting performance|strict quality standard|durability}}' },
  { pattern: /\b(customer|customers|client|clients)\b/gi, replacement: '{customers|clients|{property owners|local businesses and residents|homeowners}}' }
];

function clientDetectLanguage(rawText) {
  const clean = String(rawText || '')
    .replace(/\{\{[a-zA-Z0-9_]+\}\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[{}|]/g, ' ')
    .toLowerCase();

  const words = clean.split(/[^a-z0-9]+/i).filter((w) => w.length >= 2);
  let idHits = 0;
  let enHits = 0;

  for (const w of words) {
    if (ID_MARKERS.has(w)) idHits++;
    if (EN_MARKERS.has(w)) enHits++;
    if (/^(meny|meng|mem|ber|ter|per|ke)[a-z]{4,}(kan|i|an|nya)?$/.test(w)) idHits += 0.5;
    if (/^[a-z]{4,}(tion|ment|ness|able|ively)$/.test(w)) enHits += 0.5;
  }

  const total = Math.max(1, idHits + enHits);
  const idRatio = idHits / total;
  const enRatio = enHits / total;

  let languageCode = 'id';
  let label = 'Bahasa Indonesia (Otomatis)';
  if (idHits > 0 && enHits > 0 && idRatio >= 0.25 && enRatio >= 0.25) {
    languageCode = 'mixed';
    label = 'Bilingual Indonesia + English (Otomatis)';
  } else if (enHits > idHits) {
    languageCode = 'en';
    label = 'English (Auto-Detected)';
  }
  const confidence = Math.round(Math.min(99, Math.max(68, Math.max(idRatio, enRatio) * 100)));
  return { languageCode, label, confidence, wordCount: words.length };
}


function stripSectionMarkers(text) {
  return String(text || '')
    .replace(/\[\s*(?:BAGIAN|BAGAN|SECTION|STAGE|PART|TAHAP)\s*0?\d+[^\]]*\]\s*[:\-–—]?/gi, ' ')
    .replace(/^(\s*#{1,4}\s+)\*{0,2}(?:BAGIAN|BAGAN|SECTION|TAHAP)\s*0?\d+\*{0,2}\s*[:\-–—]\s*/gim, '$1')
    .replace(/^\s*(?:#{1,4}\s*)?\*{0,2}(?:BAGIAN|BAGAN|SECTION|TAHAP)\s*0?\d+\*{0,2}\s*[:\-–—]?\s*$/gim, '')
    .replace(/\b(?:BAGIAN|BAGAN)\s*0?[1-9]\b\s*[:\-–—]?/gi, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeSmartHref(rawTarget) {
  const val = String(rawTarget || '').trim();
  if (!val) return { href: '', isWeb: false, kind: 'empty', display: '' };
  if (/^mailto:/i.test(val)) {
    const cleanMail = val.replace(/^mailto:/i, '').trim();
    return { href: 'mailto:' + cleanMail, isWeb: false, kind: 'email', display: cleanMail.split('?')[0] };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
    return { href: 'mailto:' + val, isWeb: false, kind: 'email', display: val };
  }
  if (/^tel:/i.test(val)) {
    const rawPh = val.replace(/^tel:/i, '').trim();
    const digits = rawPh.replace(/[^0-9+]/g, '');
    return { href: 'tel:' + digits, isWeb: false, kind: 'phone', display: rawPh };
  }
  if (/^[+\d][\d\s().\-]{5,22}$/.test(val) && !val.includes('.')) {
    const digitsOnly = val.replace(/[^0-9]/g, '');
    const normPhone = digitsOnly.startsWith('0')
      ? '+62' + digitsOnly.slice(1)
      : digitsOnly.startsWith('62')
        ? '+' + digitsOnly
        : '+' + digitsOnly;
    return { href: 'tel:' + normPhone, isWeb: false, kind: 'phone', display: val };
  }
  const webUrl = /^https?:\/\//i.test(val) ? val : 'https://' + val;
  return { href: webUrl, isWeb: true, kind: 'url', display: val };
}

function splitBodyAtMidpointClient(bodyStr) {
  const blocks = String(bodyStr || '').split(/\n\n+/).map((b) => b.trim()).filter(Boolean);
  if (blocks.length <= 1) return [bodyStr, ''];
  let splitIdx = Math.ceil(blocks.length / 2);
  for (let offset = 0; offset <= 2; offset++) {
    const cand = splitIdx + offset;
    if (cand > 0 && cand < blocks.length && /^#{2,3}\s+/.test(blocks[cand])) {
      splitIdx = cand;
      break;
    }
    const candBack = splitIdx - offset;
    if (candBack > 0 && candBack < blocks.length && /^#{2,3}\s+/.test(blocks[candBack])) {
      splitIdx = candBack;
      break;
    }
  }
  return [blocks.slice(0, splitIdx).join('\n\n'), blocks.slice(splitIdx).join('\n\n')];
}

function clientAutoSpinRawArticle(rawText, topic = 'Layanan Profesional') {
  const input = stripSectionMarkers(rawText);
  const detection = clientDetectLanguage(input || topic);
  const lang = detection.languageCode;
  if (!input) return { detectedLanguage: detection, spunArticleBody: '', blocksCreated: 0 };

  const normalizedInput = input.replace(/(^|\n)(#{1,3}\s+[^\n]+)\n(?!\n)/g, '$1$2\n\n');
  const paragraphs = normalizedInput.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  const dict = lang === 'en' ? EN_NESTED_DICT : lang === 'mixed' ? [...ID_NESTED_DICT, ...EN_NESTED_DICT] : ID_NESTED_DICT;

  let blocksCreated = 0;
  const spunParagraphs = paragraphs.map((para, pIdx) => {
    let headingPrefix = '';
    let bodyText = para;
    const headingMatch = para.match(/^(#{1,3}\s+)/);
    if (headingMatch) {
      headingPrefix = headingMatch[1];
      bodyText = para.slice(headingPrefix.length);
    }

    let transformed = bodyText;
    for (const rule of dict) {
      transformed = transformed.replace(rule.pattern, (match, _g1, offset, fullStr) => {
        const before = fullStr.slice(0, offset);
        const openB = (before.match(/\{/g) || []).length;
        const closeB = (before.match(/\}/g) || []).length;
        if (openB > closeB) return match;
        blocksCreated++;
        return rule.replacement;
      });
    }

    if (headingPrefix) {
      if (/\{\{kecamatan\}\}/i.test(transformed)) {
        return `${headingPrefix}${transformed}`;
      }
      blocksCreated += 1;
      return `${headingPrefix}${transformed} {di Kecamatan {{kecamatan}}|Area {{kecamatan}}, {{label_kota_kabupaten}}|Wilayah {{kecamatan}} ({{wilayah}})}`;
    }

    if (/^[-*]\s+|^\d+\.\s+/m.test(bodyText)) {
      return transformed;
    }

    if (lang === 'en') {
      const enOpeners = [
        `{In the growing area of Kecamatan {{kecamatan}} ({{label_kota_kabupaten}}),|For residents and businesses across {{kecamatan}}, {{wilayah}},|When planning your project in Kecamatan {{kecamatan}} ({{kota_kabupaten}}),|Across the commercial and residential zones of {{kecamatan}},|To achieve optimal results in Kecamatan {{kecamatan}}, {{label_kota_kabupaten}},|As demand continues to rise in {{kecamatan}} ({{wilayah}}),|For property owners located in Kecamatan {{kecamatan}},}`,
        `{Furthermore, our local team serving {{kecamatan}} ensures that|In addition, every project handled in {{kecamatan}} ({{label_kota_kabupaten}}) follows|Moreover, clients throughout Kecamatan {{kecamatan}} benefit from the fact that|Specifically within the {{kecamatan}} corridor of {{kota_kabupaten}},|To maintain strict quality standards in {{kecamatan}} ({{wilayah}}),|Consequently, our specialists in {{label_kota_kabupaten}} make sure that|With dedicated coverage across Kecamatan {{kecamatan}},}`
      ];
      const enClosers = `{This approach guarantees {long-term reliability|maximum efficiency|complete peace of mind} for every client in Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}.|Therefore, property owners in {{kecamatan}} ({{wilayah}}) always receive {verifiable quality|transparent pricing|dependable after-sales support}.|Our commitment across {{label_kota_kabupaten}}, especially in {{kecamatan}}, is built on {proven field results|certified workmanship|timely project delivery}.|That is why residents in Kecamatan {{kecamatan}} consistently trust our {structured workflow|dedicated local technicians|comprehensive service warranty}.|Every step executed in {{kecamatan}} ({{kota_kabupaten}}) is designed to {prevent recurring issues|optimize your budget|deliver lasting value}.|By focusing on the specific needs of {{kecamatan}}, we provide {faster response times|accurate technical assessments|superior service standards} in {{wilayah}}.|Ultimately, clients in Kecamatan {{kecamatan}} enjoy {hassle-free execution|guaranteed satisfaction|professional support from start to finish}.}`;
      blocksCreated += 3;
      return `${enOpeners[pIdx % enOpeners.length]} ${transformed} ${enClosers}`;
    }

    const idOpeners = [
      `{Khusus bagi warga serta pelaku usaha di <strong>Kecamatan {{kecamatan}}</strong> ({{label_kota_kabupaten}}),|Dalam memenuhi kebutuhan masyarakat di seputar <strong>Kecamatan {{kecamatan}}</strong>, Provinsi {{wilayah}},|Seiring berkembangnya kawasan {{kecamatan}} sebagai {{konteks_kecamatan}} di {{label_kota_kabupaten}},|Ketika merencanakan kebutuhan di wilayah <strong>Kecamatan {{kecamatan}}</strong> ({{kota_kabupaten}}),|Demi menjamin hasil yang presisi bagi pelanggan di <strong>Kecamatan {{kecamatan}}</strong>,|Bagi pemilik hunian maupun pengelola gedung di koridor {{kecamatan}}, {{label_kota_kabupaten}},|Menjawab tingginya permintaan di area <strong>Kecamatan {{kecamatan}}</strong> ({{wilayah}}),}`,
      `{Lebih lanjut, penerapan standar kerja di kawasan <strong>Kecamatan {{kecamatan}}</strong> ({{label_kota_kabupaten}}) memastikan bahwa|Di samping itu, dukungan tim lokal kami yang menjangkau <strong>Kecamatan {{kecamatan}}</strong> membuktikan bahwa|Tidak hanya itu, setiap tahapan yang dijalankan untuk area {{kecamatan}} di {{kota_kabupaten}} dirancang agar|Secara teknis, karakteristik lingkungan di <strong>Kecamatan {{kecamatan}}</strong> ({{konteks_kecamatan}}) menuntut agar|Untuk menjaga kepuasan pelanggan di seluruh kelurahan <strong>Kecamatan {{kecamatan}}</strong> ({{wilayah}}),|Sebagai mitra resmi di {{label_kota_kabupaten}}, operasional kami di {{kecamatan}} mengutamakan bahwa|Melalui pengawasan mutu berlapis di lokasi Anda di <strong>Kecamatan {{kecamatan}}</strong>,}`
    ];
    const idClosers = `{Pendekatan ini memastikan setiap pelanggan di Kecamatan {{kecamatan}}, {{label_kota_kabupaten}} mendapatkan <u>{jaminan mutu tertulis|kepastian jadwal pengerjaan|efisiensi anggaran yang terukur}</u>.|Dengan demikian, kebutuhan Anda di area {{kecamatan}} ({{wilayah}}) dapat {ditangani secara tuntas sejak kunjungan pertama|diselesaikan tepat waktu tanpa biaya tersembunyi|memberikan manfaat jangka panjang yang optimal}.|Komitmen operasional kami di {{label_kota_kabupaten}}, khususnya koridor {{kecamatan}}, selalu bertumpu pada {ketelitian diagnosa lapangan|penggunaan peralatan berstandar tinggi|kemudahan layanan purna jual}.|Itulah alasan mengapa banyak pelanggan rumah tangga maupun komersial di Kecamatan {{kecamatan}} mempercayakan penanganannya kepada {tim spesialis kami|unit teknis {{kota_kabupaten}} kami|layanan resmi kami di {{wilayah}}}.|Seluruh prosedur di Kecamatan {{kecamatan}} tersebut dieksekusi untuk {mencegah risiko kendala berulang|menjaga keamanan fungsi properti Anda|memberikan rasio harga dan kualitas terbaik}.|Kedekatan armada teknis kami dari pusat {{label_kota_kabupaten}} menuju {{kecamatan}} juga menjamin {kecepatan respons survei lokasi|fleksibilitas jadwal pengerjaan|kemudahan klaim garansi kapan pun dibutuhkan}.|Hasil akhirnya, warga di Kecamatan {{kecamatan}} ({{wilayah}}) memperoleh solusi yang <u>{rapi, aman, dan bergaransi resmi|transparan serta teruji kualitasnya|hemat biaya perawatan tahunan}</u>.}`;

    blocksCreated += 4;
    return `${idOpeners[pIdx % idOpeners.length]} ${transformed} ${idClosers}`;
  });

  return {
    detectedLanguage: detection,
    spunArticleBody: spunParagraphs.join('\n\n'),
    blocksCreated
  };
}

function clientCalculateSafeCapacity({ spintaxTemplate = '', projectImageCount = 1, requestedArticleCount = 5 }) {
  let working = String(spintaxTemplate || '').replace(/\{\{[a-zA-Z0-9_]+\}\}/g, 'GEO');
  const innerRegex = /\{([^{}]+)\}/g;
  let totalBlocks = 0;
  let sentenceLevelBlocks = 0;
  let wordLevelBlocks = 0;
  let log10 = 0;
  let guard = 0;

  while (innerRegex.test(working) && guard < 50) {
    guard++;
    working = working.replace(innerRegex, (_, content) => {
      const opts = content.split('|');
      if (opts.length > 1) {
        totalBlocks++;
        log10 += Math.log10(opts.length);
        const avgWords = opts.reduce((a, o) => a + o.trim().split(/\s+/).length, 0) / opts.length;
        if (avgWords >= 5) sentenceLevelBlocks++;
        else wordLevelBlocks++;
      }
      return 'X';
    });
  }

  let formattedMaxCombinations = '1';
  if (log10 > 0 && log10 < 12) {
    formattedMaxCombinations = Math.round(Math.pow(10, log10)).toLocaleString('id-ID');
  } else if (log10 >= 12) {
    const exp = Math.floor(log10);
    const mant = Math.pow(10, log10 - exp).toFixed(1);
    formattedMaxCombinations = `${mant} × 10^${exp} variasi`;
  }

  const clampedImages = Math.max(1, Math.min(99, Number(projectImageCount) || 1));
  const baseSafe = Math.max(1, Math.round(sentenceLevelBlocks * 7 + wordLevelBlocks * 1.8));
  const imgBonus = Math.min(40, Math.round(clampedImages * 0.6));
  const recommendedSafeMaxArticles = Math.min(250, Math.max(3, baseSafe + imgBonus));
  const optimalSweetSpot = Math.max(3, Math.min(recommendedSafeMaxArticles, Math.round(recommendedSafeMaxArticles * 0.65)));

  let status = 'AMAN_BEBAS_SAMPAH';
  let statusBadge = 'AMAN (Bebas Artikel Sampah & Lolos Copyscape)';
  let advice = `Kombinasi ${sentenceLevelBlocks} blok struktur kalimat, ${wordLevelBlocks} blok sinonim kata, dan ${clampedImages} gambar referensi sanggup men-generate hingga ${recommendedSafeMaxArticles} artikel unik (Rekomendasi Ideal: ${optimalSweetSpot} artikel) tanpa terdeteksi sebagai artikel sampah.`;

  if (totalBlocks < 5) {
    status = 'RISIKO_TINGGI_SAMPAH';
    statusBadge = 'PERINGATAN: Variasi Spintax Terlalu Sedikit (Risiko Artikel Sampah)';
    advice = `Hanya ada ${totalBlocks} blok spintax. Klik "Auto-Spin Artikel Utama" agar sistem membuat struktur spintax berlapis sebelum men-generate banyak daerah.`;
  } else if (requestedArticleCount > recommendedSafeMaxArticles) {
    status = 'MELEBIHI_BATAS_AMAN';
    statusBadge = `PERINGATAN: Target (${requestedArticleCount}) Melebihi Rekomendasi Aman (${recommendedSafeMaxArticles})`;
    advice = `Memaksa generate ${requestedArticleCount} artikel dari kerangka ini berisiko memicu duplikasi >14% (artikel sampah). Batasi maksimal ${recommendedSafeMaxArticles} artikel (ideal: ${optimalSweetSpot} artikel) atau tambah gambar referensi (hingga 99 gambar) & paragraf baru.`;
  }

  return {
    totalBlocks,
    sentenceLevelBlocks,
    wordLevelBlocks,
    projectImageCount: clampedImages,
    formattedMaxCombinations,
    recommendedSafeMaxArticles,
    optimalSweetSpot,
    requestedArticleCount,
    status,
    statusBadge,
    advice
  };
}

function simpleHashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return function nextInt(max) {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) % Math.max(1, max);
  };
}

function clientBuildWhatsAppUrl(phoneRaw, messageText) {
  const digits = String(phoneRaw || '6281234567890').replace(/[^0-9]/g, '');
  const normalizedPhone = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`;
  const encodedMsg = encodeURIComponent(String(messageText || '').trim());
  return `https://wa.me/${normalizedPhone}${encodedMsg ? `?text=${encodedMsg}` : ''}`;
}

function buildClientTopicSpin(topic) {
  const words = String(topic || 'Layanan Profesional').trim().split(/\s+/);
  if (words.length <= 2) {
    return `{layanan ${topic}|jasa ${topic}|penanganan ${topic}|solusi ${topic}|spesialis ${topic}|instalasi & servis ${topic}|unit kerja ${topic}}`;
  }
  const head = words.slice(0, 2).join(' ');
  const tail = words.slice(2).join(' ');
  return `{${topic}|layanan ${head} untuk ${tail}|spesialis ${tail} (${head})|solusi ${head} serta ${tail}|pengerjaan ${tail} oleh tim ${head}|jasa profesional ${tail} – ${head}|penanganan ${head} khusus ${tail}}`;
}

function clientBuildMasterSpintax(options = {}) {
  const cleanTopic = (options.topic || 'Jasa Instalasi Panel Surya & Audit Energi').trim();
  const cleanCta = (options.callToAction || 'Hubungi konsultan teknis kami untuk jadwal survei gratis').trim();
  const whatsappLabel = (options.whatsappLabel || 'Chat WhatsApp Konsultan Sekarang').trim();
  const anchorText = (options.anchorText || 'halaman layanan resmi kami').trim();
  const linkRel = options.linkRel || 'dofollow';
  const imagePosition = options.imagePosition || 'top';
  const whatsappPosition = options.whatsappPosition || 'top_bottom';
  const linkPosition = options.linkPosition || 'middle';
  const phoneLinkNumber = String(options.phoneLinkNumber || '').trim();
  const phoneLinkAnchor = String(options.phoneLinkAnchor || '').trim();
  const emailLinkAddress = String(options.emailLinkAddress || '').trim();
  const emailLinkAnchor = String(options.emailLinkAnchor || '').trim();

  const enableBoldKeywords = options.enableBoldKeywords !== false;
  const enableUnderlineBenefits = options.enableUnderlineBenefits !== false;
  const enableImageBlock = options.enableImageBlock !== false;
  const enableHyperlink = options.enableHyperlink !== false;
  const enableWhatsappCta = options.enableWhatsappCta !== false;
  const enableFaqSchema = options.enableFaqSchema !== false;
  const autoTemplateEnabled = options.autoTemplateEnabled !== false;

  const topicSpin = buildClientTopicSpin(cleanTopic);
  const boldTopicSpin = enableBoldKeywords ? `<strong>${topicSpin}</strong>` : topicSpin;
  const boldKecamatan = enableBoldKeywords
    ? `<strong>Kecamatan {{kecamatan}}</strong>`
    : `Kecamatan {{kecamatan}}`;

  const uBenefit1 = enableUnderlineBenefits
    ? `<u>{bergaransi resmi tertulis|transparan tanpa biaya tersembunyi|dikerjakan teknisi bersertifikat|mengikuti standar mutu nasional|didukung layanan purna jual cepat|memiliki kepastian jadwal kerja|menggunakan material orisinal}</u>`
    : `{bergaransi resmi tertulis|transparan tanpa biaya tersembunyi|dikerjakan teknisi bersertifikat|mengikuti standar mutu nasional|didukung layanan purna jual cepat|memiliki kepastian jadwal kerja|menggunakan material orisinal}`;

  const ctaSpin = `{${cleanCta}|Silakan kontak konsultan lapangan kami guna mengatur jadwal pengecekan lokasi|Segera diskusikan rencana anggaran Anda bersama tim teknis resmi kami|Kirimkan detail kebutuhan lokasi Anda agar teknisi kami menyiapkan estimasi akurat|Konsultasikan spesifikasi proyek Anda hari ini tanpa biaya komitmen awal}`;

  const relAttr = linkRel === 'nofollow' ? ' rel="nofollow noopener"' : ' rel="noopener"';
  const linkItems = [];
  if (enableHyperlink && String(options.targetUrl || 'https://nusantaraseo.id').trim()) {
    const parsedTarget = normalizeSmartHref(options.targetUrl || 'https://nusantaraseo.id');
    const targetAttr = parsedTarget.isWeb ? ` target="_blank"${relAttr}` : '';
    const hrefVal = parsedTarget.isWeb ? '{{target_url}}' : parsedTarget.href;
    linkItems.push(`<a href="${hrefVal}"${targetAttr}>{${anchorText}|portal informasi layanan {{kota_kabupaten}}|pusat informasi resmi kami}</a>`);
  }
  if (phoneLinkNumber) {
    const ph = normalizeSmartHref(phoneLinkNumber);
    linkItems.push(`<a href="${ph.href}" class="contact-tel-link">&#128222; <strong>${phoneLinkAnchor || 'Telepon Resmi (' + ph.display + ')'}</strong></a>`);
  }
  if (emailLinkAddress) {
    const em = normalizeSmartHref(emailLinkAddress);
    linkItems.push(`<a href="${em.href}" class="contact-email-link">&#9993; <strong>${emailLinkAnchor || 'Email Resmi (' + em.display + ')'}</strong></a>`);
  }
  const hyperlinkBlock = linkItems.length > 0
    ? `## {Informasi Resmi & Kontak Layanan|Saluran Konsultasi & Referensi Resmi|Kontak & Tautan Resmi Layanan} di {{label_kota_kabupaten}}\n\n{Untuk informasi lengkap, konsultasi teknis, maupun penjadwalan layanan di Kecamatan {{kecamatan}}, silakan hubungi atau kunjungi saluran resmi kami:|Akses informasi spesifikasi serta kontak resmi layanan pelanggan kami untuk area {{kecamatan}} ({{label_kota_kabupaten}}) melalui:} ${linkItems.join(' | ')}.`
    : '';

  const h1Title = `# {Panduan Lengkap|Rekomendasi Terbaik|Layanan Spesialis|Pusat Layanan Terpercaya|Solusi Profesional|Mitra Resmi|Tim Ahli} ${topicSpin} {di Kecamatan {{kecamatan}} ({{label_kota_kabupaten}})|Area {{kecamatan}} – {{kota_kabupaten}}, {{wilayah}}|Wilayah {{kecamatan}} & Sekitarnya|Khusus Kecamatan {{kecamatan}}, {{wilayah}}|Terdekat di {{kecamatan}}, {{jenis_daerah}} {{kota_kabupaten}}}`;

  let coreBodySpintax = '';
  if (options.useRawMainArticle && options.rawMainArticle && stripSectionMarkers(options.rawMainArticle).length > 15) {
    const spunRaw = clientAutoSpinRawArticle(options.rawMainArticle, cleanTopic);
    coreBodySpintax = stripSectionMarkers(spunRaw.spunArticleBody);
  } else {
    const paragraph1 = `{Mencari {rekanan|mitra|penyedia|tim teknis} {terpercaya|berpengalaman|profesional|bersertifikat} dalam hal ${boldTopicSpin} di ${boldKecamatan} {kini jauh lebih praktis berkat sistem kerja terukur|membutuhkan ketelitian agar hasil akhirnya optimal|merupakan langkah penting demi kenyamanan properti Anda}.|Permintaan masyarakat terhadap ${boldTopicSpin} yang ${uBenefit1} terus tumbuh pesat di seputar ${boldKecamatan}, Provinsi {{wilayah}}.|Bagi {pemilik hunian maupun pelaku usaha|warga serta pengelola gedung} yang beraktivitas di ${boldKecamatan} ({{label_kota_kabupaten}}), menentukan pelaksana ${boldTopicSpin} memerlukan pertimbangan objektif.} {Mengingat pesatnya perkembangan {{label_kota_kabupaten}}, setiap titik pengerjaan di {{kecamatan}} {wajib dievaluasi langsung sebelum eksekusi|memerlukan penyesuaian teknis sesuai kondisi bangunan}.|Kondisi spesifik {{kecamatan}} sebagai {{konteks_kecamatan}} menuntut {kesiapan peralatan lengkap sejak kunjungan pertama|dukungan personel yang memahami medan {{kota_kabupaten}}}.}`;

    const paragraph2 = `## {Keunggulan Utama|Nilai Tambah Layanan|Mengapa Warga {{kecamatan}} Memilih|Standar Mutu Pengerjaan} di {{kecamatan}}, {{kota_kabupaten}}\n\n{Dalam menyeleksi pelaksana ${boldTopicSpin} untuk area {{kecamatan}}, {kejujuran rincian anggaran|kecepatan tanggap darurat|kelengkapan dokumen garansi} merupakan tolok ukur utama.|Kami menghadirkan metode kerja terstruktur bagi klien di ${boldKecamatan} supaya {aktivitas harian Anda tetap berjalan tenang|setiap rupiah yang diinvestasikan menghasilkan kualitas terbaik}.}\n\n### {1. Jaminan Mutu & Spesifikasi Terukur|1. Transparansi Rincian Biaya Sejak Awal|1. Dukungan Teknisi Berpengalaman di {{kota_kabupaten}}}\n\n{Setiap pengerjaan di ${boldKecamatan} selalu didahului dengan {pengukuran parameter lapangan yang objektif|pengecekan kondisi aktual secara cermat} serta ${uBenefit1} sehingga hasil akhirnya benar-benar presisi.|Pelanggan di {{label_kota_kabupaten}} memperoleh keuntungan berupa layanan yang ${uBenefit1} untuk seluruh cakupan wilayah Kecamatan {{kecamatan}}.}`;

    const paragraph3 = `## {Alur Operasional|Tahapan Pelaksanaan|Prosedur Standar|Langkah Penanganan} di Kecamatan {{kecamatan}}\n\n- **{Pemetaan & Diagnosa Awal|Inspeksi Teknis Lokasi|Survei & Identifikasi Kebutuhan}:** {Tim mempelajari kondisi titik lokasi di {{kecamatan}} guna merumuskan langkah paling efektif.|Data teknis dikumpulkan langsung di lapangan agar solusi ${topicSpin} benar-benar presisi.}\n- **{Penyusunan Rincian Anggaran|Rencana Kerja & Estimasi Resmi|Proposal Biaya Transparan}:** {Klien di {{kecamatan}} memperoleh rincian item kerja secara jelas sebelum proses dimulai.|Setiap tahapan dan material dijabarkan transparan sehingga anggaran terkendali.}\n- **{Implementasi oleh Tim Ahli|Eksekusi Standar Industri|Pengerjaan Lapangan Presisi}:** {Pekerjaan ${topicSpin} dijalankan secara disiplin mengikuti protokol keamanan kerja.|Personel berpengalaman memastikan setiap bagian berfungsi optimal di lokasi {{kecamatan}}.}`;

    coreBodySpintax = [paragraph1, paragraph2, paragraph3].join('\n\n');
  }

  if (!autoTemplateEnabled) {
    return stripSectionMarkers(coreBodySpintax);
  }

  const faqSection = enableFaqSchema
    ? `## {Tanya Jawab (FAQ)|Pertanyaan Umum Pelanggan|Informasi Penting} Seputar Layanan di Kecamatan {{kecamatan}}\n\n### {Apakah melayani survei langsung ke seluruh kelurahan di Kecamatan {{kecamatan}}?|Bagaimana prosedur pemesanan jadwal kunjungan ke area {{kecamatan}}?|Berapa cepat tim teknis dapat menjangkau lokasi di {{kecamatan}}, {{kota_kabupaten}}?}\n\n{Ya, tim operasional kami di {{label_kota_kabupaten}} menjangkau seluruh area Kecamatan {{kecamatan}} dengan penjadwalan fleksibel.|Tentu, petugas lapangan kami siap mengunjungi titik lokasi Anda di {{kecamatan}} setelah koordinasi waktu melalui WhatsApp.}`
    : '';

  const waTopHtml = enableWhatsappCta
    ? `<div class="wa-cta-box wa-cta-top"><a href="{{wa_url}}" target="_blank" rel="noopener" class="wa-cta-button">&#128172; {${whatsappLabel}|Konsultasi Cepat via WhatsApp ({{kecamatan}})|Hubungi WhatsApp Resmi Area {{kecamatan}}} ({{wa_number}})</a></div>`
    : '';
  const waMidHtml = enableWhatsappCta
    ? `<div class="wa-cta-box wa-cta-middle"><a href="{{wa_url}}" target="_blank" rel="noopener" class="wa-cta-button">&#128172; {${whatsappLabel}|Tanya Estimasi Biaya Area {{kecamatan}}|Chat Tim Teknis {{kota_kabupaten}}} ({{wa_number}})</a></div>`
    : '';
  const waBotHtml = enableWhatsappCta
    ? `<div class="wa-cta-box wa-cta-bottom"><a href="{{wa_url}}" target="_blank" rel="noopener" class="wa-cta-button">&#128172; {${whatsappLabel}|Klik untuk Chat WhatsApp Area {{kecamatan}}|Jadwalkan Survei via WhatsApp Sekarang} ({{wa_number}})</a></div>`
    : '';

  const showWaTop = whatsappPosition === 'top' || whatsappPosition === 'top_bottom' || whatsappPosition === 'all';
  const showWaMid = whatsappPosition === 'middle' || whatsappPosition === 'all';
  const showWaBot = whatsappPosition === 'bottom' || whatsappPosition === 'top_bottom' || whatsappPosition === 'all';

  const imgTop = enableImageBlock && imagePosition === 'top' ? '{{PROJECT_IMAGES_BLOCK}}'
    : enableImageBlock && imagePosition === 'top_bottom' ? '{{PROJECT_IMAGES_BLOCK_TOP}}' : '';
  const imgMid = enableImageBlock && imagePosition === 'middle' ? '{{PROJECT_IMAGES_BLOCK}}' : '';
  const imgBot = enableImageBlock && imagePosition === 'bottom' ? '{{PROJECT_IMAGES_BLOCK}}'
    : enableImageBlock && imagePosition === 'top_bottom' ? '{{PROJECT_IMAGES_BLOCK_BOTTOM}}' : '';

  const lnkTop = linkPosition === 'top' ? hyperlinkBlock : '';
  const lnkMid = (linkPosition === 'middle' || linkPosition === 'middle_bottom') ? hyperlinkBlock : '';
  const lnkBot = (linkPosition === 'bottom' || linkPosition === 'middle_bottom') ? hyperlinkBlock : '';

  const hasOwnH1 = /^#\s+/m.test(coreBodySpintax);
  const hasOwnFaq = /^#{2,3}\s+.*(faq|tanya jawab|pertanyaan)/im.test(coreBodySpintax);

  let firstHeader = h1Title;
  let bodyContent = coreBodySpintax;
  if (hasOwnH1) {
    const lines = coreBodySpintax.split('\n');
    firstHeader = lines[0];
    bodyContent = lines.slice(1).join('\n').trim();
  }

  const [firstHalf, secondHalf] = splitBodyAtMidpointClient(bodyContent);
  const closingSection = `## {Jadwalkan Survei di {{kecamatan}}|Hubungi Spesialis Area {{kecamatan}}|Konsultasi Kebutuhan Anda}\n\n{Jangan tunda kebutuhan ${boldTopicSpin} di lokasi Anda. ${ctaSpin} untuk seluruh area ${boldKecamatan}, {{label_kota_kabupaten}} ({{wilayah}}).|Siap memperoleh penanganan ${boldTopicSpin} yang rapi, transparan, dan bergaransi di {{kecamatan}}? ${ctaSpin} — tim {{kota_kabupaten}} kami siap melayani.}${showWaBot && waBotHtml ? '\n\n' + waBotHtml : ''}`;

  return [
    firstHeader,
    showWaTop ? waTopHtml : '',
    imgTop,
    lnkTop,
    firstHalf,
    imgMid,
    lnkMid,
    showWaMid ? waMidHtml : '',
    secondHalf,
    imgBot,
    lnkBot,
    hasOwnFaq ? '' : faqSection,
    hasOwnH1 ? (showWaBot ? waBotHtml : '') : closingSection
  ]
    .filter(Boolean)
    .join('\n\n');
}

function clientRenderProjectImagesForArticle({
  projectImages = [],
  imagesPerArticle = 2,
  articleIndex = 0,
  topic = 'Layanan Profesional',
  imageTitlePattern = '{{topik}} — Dokumentasi #{{nomor_gambar}} Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}',
  imageAltPattern = 'Dokumentasi {{topik}} #{{nomor_gambar}} di Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}',
  target
}) {
  const pool = Array.isArray(projectImages) && projectImages.length > 0
    ? projectImages.slice(0, MAX_IMAGES_PER_PROJECT)
    : [];

  if (pool.length === 0) {
    return { figuresHtml: '', topFiguresHtml: '', bottomFiguresHtml: '', metaList: [] };
  }

  const count = Math.max(1, Math.min(pool.length, Number(imagesPerArticle) || 1));
  const figures = [];
  const metaList = [];

  for (let k = 0; k < count; k++) {
    const poolIdx = (articleIndex * count + k) % pool.length;
    const url = pool[poolIdx];
    const slotNum = poolIdx + 1;

    const spunTitle = clientResolveSpintax(
      imageTitlePattern.replace(/\{\{\s*nomor_gambar\s*\}\}/gi, String(slotNum)),
      `${topic}::title::${articleIndex}`,
      k
    );
    const spunAlt = clientResolveSpintax(
      imageAltPattern.replace(/\{\{\s*nomor_gambar\s*\}\}/gi, String(slotNum)),
      `${topic}::alt::${articleIndex}`,
      k
    );

    const finalTitle = clientInjectGeo(spunTitle, target, { topic });
    const finalAlt = clientInjectGeo(spunAlt, target, { topic });

    metaList.push({ slotIndex: slotNum, url, title: finalTitle, alt: finalAlt });
    figures.push(
      `<figure class="seo-article-figure wp-block-image aligncenter size-large" style="margin: 1.25rem auto; text-align: center; max-width: 720px; width: 100%;"><img src="${url}" title="${finalTitle.replace(/"/g, '&quot;')}" alt="${finalAlt.replace(/"/g, '&quot;')}" loading="lazy" decoding="async" style="display: block; width: 100%; max-width: 100%; height: auto; max-height: 460px; object-fit: cover; border-radius: 10px; margin: 0 auto;" /><figcaption style="margin-top: 8px; font-size: 0.88rem; color: #475569; text-align: center; line-height: 1.45;">${finalTitle}</figcaption></figure>`
    );
  }

  const gridStyle = count > 1
    ? 'display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; margin: 1.25rem 0;'
    : 'margin: 1.25rem auto; text-align: center;';

  return {
    figuresHtml: `<div class="article-images-grid" style="${gridStyle}">${figures.join('\n')}</div>`,
    metaList
  };
}

function clientResolveSpintax(template, seedStr, regionOffset = 0) {
  const safeSeed = seedStr ? String(seedStr) : `${Date.now()}-${Math.random()}`;
  const safeOffset = Number(regionOffset) || 0;
  const geoTokens = [];
  let working = String(template || '').replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k) => {
    const idx = geoTokens.length;
    geoTokens.push(k);
    return `__GEO_${idx}__`;
  });

  const nextInt = simpleHashSeed(safeSeed);
  const innerRegex = /\{([^{}]+)\}/g;
  let guard = 0;
  let blockCounter = 0;

  while (innerRegex.test(working) && guard < 60) {
    guard++;
    working = working.replace(innerRegex, (_, content) => {
      const opts = content.split('|');
      if (opts.length <= 1) return content;
      blockCounter++;
      const baseIndex = nextInt(opts.length);
      const idx = (baseIndex + safeOffset + blockCounter) % opts.length;
      return (opts[idx] || '').trim();
    });
  }

  return working.replace(/__GEO_(\d+)__/g, (_, i) => `{{${geoTokens[Number(i)]}}}`);
}

function clientInjectGeo(text, target, extraVars = {}) {
  const topic = extraVars.topic || 'Layanan Profesional';
  const defaultGreeting = `Halo Admin, saya tertarik dengan {{topik}} untuk area Kecamatan {{kecamatan}}, {{label_kota_kabupaten}} ({{wilayah}}). Mohon info estimasi & jadwal surveinya ya.`;
  const rawGreeting = String(extraVars.whatsappGreeting || defaultGreeting);
  const waMsg = rawGreeting
    .replace(/\{\{\s*topik\s*\}\}/gi, topic)
    .replace(/\{\{\s*kecamatan\s*\}\}/gi, target.kecamatan)
    .replace(/\{\{\s*label_kota_kabupaten\s*\}\}/gi, target.labelKotaKabupaten)
    .replace(/\{\{\s*kota_kabupaten\s*\}\}/gi, target.kotaKabupaten)
    .replace(/\{\{\s*wilayah\s*\}\}/gi, target.wilayah);
  const waUrl = clientBuildWhatsAppUrl(extraVars.whatsappNumber || '6281234567890', waMsg);

  const map = {
    wilayah: target.wilayah,
    jenis_daerah: target.jenisDaerah,
    kota_kabupaten: target.kotaKabupaten,
    label_kota_kabupaten: target.labelKotaKabupaten,
    kecamatan: target.kecamatan,
    konteks_wilayah: target.konteksWilayah,
    konteks_daerah: target.konteksDaerah,
    konteks_kecamatan: target.konteksKecamatan,
    topik: topic,
    cta: extraVars.callToAction || 'Hubungi konsultan teknis kami sekarang',
    wa_number: extraVars.whatsappNumber || '6281234567890',
    wa_url: waUrl,
    target_url: normalizeSmartHref(extraVars.targetUrl || 'https://nusantaraseo.id/layanan-resmi').href,
    tel_url: normalizeSmartHref(extraVars.phoneLinkNumber || extraVars.whatsappNumber || '6281234567890').href,
    phone_display: extraVars.phoneLinkNumber || extraVars.whatsappNumber || '0812-3456-7890',
    mailto_url: normalizeSmartHref(extraVars.emailLinkAddress || 'info@wevo.biz.id').href,
    email_display: extraVars.emailLinkAddress || 'info@wevo.biz.id',
    image_url: extraVars.imageUrl || ''
  };
  return String(text || '').replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (full, k) => {
    const key = k.toLowerCase();
    return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : full;
  });
}

function clientConvertArticleToHtml(rawContent, seoMeta = {}) {
  // Normalize headings (#, ##, ###) so single newlines around headings never merge into <p> or <h1>
  const normalized = stripSectionMarkers(rawContent)
    .replace(/\r\n/g, '\n')
    .replace(/(^|\n)(#{1,3}\s+[^\n]+)/g, '$1\n$2\n\n');

  const blocks = normalized
    .split(/\n\n+/)
    .map((b) => b.trim())
    .filter(Boolean);

  const htmlParts = blocks.map((block) => {
    if (/^###\s+/.test(block)) {
      return `<h3>${block.replace(/^###\s+/, '').trim()}</h3>`;
    }
    if (/^##\s+/.test(block)) {
      return `<h2>${block.replace(/^##\s+/, '').trim()}</h2>`;
    }
    if (/^#\s+/.test(block)) {
      return `<h1>${block.replace(/^#\s+/, '').trim()}</h1>`;
    }
    if (/^<(figure|div|h1|h2|h3|ul|ol|blockquote|table)/i.test(block)) {
      return block;
    }
    const lines = block.split('\n');
    if (lines.every((l) => /^[-*]\s+/.test(l.trim()))) {
      const items = lines
        .map((l) => {
          const itemText = l
            .trim()
            .replace(/^[-*]\s+/, '')
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
          return `  <li>${itemText}</li>`;
        })
        .join('\n');
      return `<ul>\n${items}\n</ul>`;
    }
    const formatted = block.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return `<p>${formatted}</p>`;
  });

  if (seoMeta && seoMeta.jsonLdString) {
    htmlParts.push(`<script type="application/ld+json">\n${seoMeta.jsonLdString}\n</script>`);
  }

  return htmlParts.join('\n\n');
}

function clientSliceAtWordBoundary(text, maxLen) {
  const s = String(text || '').trim();
  if (s.length <= maxLen) return s;
  const cut = s.slice(0, maxLen);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > Math.floor(maxLen * 0.5) ? cut.slice(0, lastSpace) : cut).trim();
}

function clientBuildSeoMeta({ title, topic, target, whatsappNumber, targetUrl, imageUrl }) {
  const cleanTitle = String(title || `${topic} di Kecamatan ${target.kecamatan}`)
    .replace(/<[^>]+>/g, '')
    .trim();

  const metaTitle =
    cleanTitle.length <= 60
      ? cleanTitle
      : clientSliceAtWordBoundary(`${topic} Kec. ${target.kecamatan}, ${target.labelKotaKabupaten}`, 60);

  const metaDescription = clientSliceAtWordBoundary(
    `Layanan ${topic} terpercaya di Kecamatan ${target.kecamatan}, ${target.labelKotaKabupaten} (${target.wilayah}). Bergaransi resmi, transparan & survei lokasi cepat.`,
    158
  );

  const slug = `${topic}-kecamatan-${target.kecamatan}-${target.kotaKabupaten}-${target.wilayah}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const jsonLdObj = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Service',
        name: `${topic} - Kecamatan ${target.kecamatan}, ${target.labelKotaKabupaten}`,
        description: metaDescription,
        areaServed: {
          '@type': 'AdministrativeArea',
          name: `Kecamatan ${target.kecamatan}, ${target.labelKotaKabupaten}, ${target.wilayah}`
        },
        provider: {
          '@type': 'LocalBusiness',
          name: `Spesialis ${topic} ${target.labelKotaKabupaten}`,
          telephone: whatsappNumber || '+6281234567890',
          url: targetUrl || 'https://nusantaraseo.id',
          image: imageUrl || undefined
        }
      },
      {
        '@type': 'FAQPage',
        mainEntity: [
          {
            '@type': 'Question',
            name: `Apakah melayani ${topic} di seluruh Kecamatan ${target.kecamatan}, ${target.labelKotaKabupaten}?`,
            acceptedAnswer: {
              '@type': 'Answer',
              text: `Ya, tim teknis kami melayani seluruh kelurahan di Kecamatan ${target.kecamatan}, ${target.labelKotaKabupaten} (${target.wilayah}) dengan jadwal survei fleksibel.`
            }
          }
        ]
      }
    ]
  };

  return {
    slug,
    metaTitle,
    metaDescription,
    jsonLdString: JSON.stringify(jsonLdObj, null, 2)
  };
}

function clientCountPermutations(template) {
  let working = String(template || '').replace(/\{\{[a-zA-Z0-9_]+\}\}/g, 'GEO');
  const innerRegex = /\{([^{}]+)\}/g;
  let totalBlocks = 0;
  let log10 = 0;
  let guard = 0;
  while (innerRegex.test(working) && guard < 40) {
    guard++;
    working = working.replace(innerRegex, (_, content) => {
      const opts = content.split('|');
      if (opts.length > 1) {
        totalBlocks++;
        log10 += Math.log10(opts.length);
      }
      return 'X';
    });
  }
  let formatted = '1';
  if (log10 > 0 && log10 < 12) {
    formatted = Math.round(Math.pow(10, log10)).toLocaleString('id-ID');
  } else if (log10 >= 12) {
    const exp = Math.floor(log10);
    const mant = Math.pow(10, log10 - exp).toFixed(1);
    formatted = `${mant} × 10^${exp} variasi`;
  }
  return { totalBlocks, formatted };
}

function clientTokenize(text) {
  return String(text || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&bull;|&rarr;|&larr;|&#[0-9]+;/gi, ' ')
    .toLowerCase()
    .replace(/[#*_`~>\-\[\]().,!?:;"'/\\]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function clientShingles(words, k = 4) {
  const s = new Set();
  for (let i = 0; i <= words.length - k; i++) {
    s.add(words.slice(i, i + k).join(' '));
  }
  return s;
}

function clientCompareArticles(a, b) {
  const wA = clientTokenize(a);
  const wB = clientTokenize(b);
  const s4A = clientShingles(wA, 4);
  const s4B = clientShingles(wB, 4);
  const s5A = clientShingles(wA, 5);
  const s5B = clientShingles(wB, 5);

  let shared4 = 0;
  const sharedPhrases = [];
  for (const x of s4A) {
    if (s4B.has(x)) {
      shared4++;
      if (sharedPhrases.length < 5) sharedPhrases.push(x);
    }
  }
  let shared5 = 0;
  for (const x of s5A) {
    if (s5B.has(x)) shared5++;
  }

  const denom4 = Math.max(1, Math.min(s4A.size, s4B.size));
  const denom5 = Math.max(1, Math.min(s5A.size, s5B.size));
  const overlap4 = Number(((shared4 / denom4) * 100).toFixed(2));
  const overlap5 = Number(((shared5 / denom5) * 100).toFixed(2));
  const uniquePct = Number(Math.max(0, 100 - overlap4).toFixed(2));

  return {
    wordCount: wA.length,
    overlap4,
    overlap5,
    uniquePct,
    sharedPhrases,
    passed: overlap4 <= 14.0
  };
}

function initWorkspaceLayoutControls({
  layoutSelector = '.studio-layout',
  resizerId = 'sidebarResizer',
  toggleBtnId = 'btnToggleSidebar',
  widthSliderId = 'rangeSidebarWidth',
  storageKey = 'localspin_sidebar_width'
} = {}) {
  const layout = document.querySelector(layoutSelector);
  if (!layout) return;

  const savedWidth = Number(localStorage.getItem(storageKey));
  if (savedWidth >= 280 && savedWidth <= 680) {
    layout.style.setProperty('--sidebar-width', `${savedWidth}px`);
  }

  const resizer = document.getElementById(resizerId);
  const toggleBtn = document.getElementById(toggleBtnId);
  const widthSlider = document.getElementById(widthSliderId);

  if (widthSlider && savedWidth >= 280 && savedWidth <= 680) {
    widthSlider.value = String(savedWidth);
  }

  if (widthSlider) {
    widthSlider.addEventListener('input', () => {
      const w = Math.max(280, Math.min(680, Number(widthSlider.value) || 430));
      layout.classList.remove('sidebar-collapsed');
      layout.style.setProperty('--sidebar-width', `${w}px`);
      localStorage.setItem(storageKey, String(w));
      if (toggleBtn) toggleBtn.innerHTML = '&#9703; Minimize Sidebar';
    });
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', () => {
      const collapsed = layout.classList.toggle('sidebar-collapsed');
      toggleBtn.innerHTML = collapsed ? '&#9704; Buka Sidebar' : '&#9703; Minimize Sidebar';
    });
  }

  if (resizer) {
    let isDragging = false;
    resizer.addEventListener('mousedown', (e) => {
      e.preventDefault();
      isDragging = true;
      resizer.classList.add('is-dragging');
      document.body.style.cursor = 'col-resize';
    });

    window.addEventListener('mousemove', (e) => {
      if (!isDragging) return;
      const rect = layout.getBoundingClientRect();
      const newWidth = Math.max(280, Math.min(680, Math.round(e.clientX - rect.left)));
      layout.classList.remove('sidebar-collapsed');
      layout.style.setProperty('--sidebar-width', `${newWidth}px`);
      if (widthSlider) widthSlider.value = String(newWidth);
      localStorage.setItem(storageKey, String(newWidth));
    });

    window.addEventListener('mouseup', () => {
      if (!isDragging) return;
      isDragging = false;
      resizer.classList.remove('is-dragging');
      document.body.style.cursor = '';
    });
  }
}

function clientCopyText(text) {
  const str = String(text || '');
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    return navigator.clipboard.writeText(str).catch(() => fallbackCopyText(str));
  }
  return Promise.resolve(fallbackCopyText(str));
}

function fallbackCopyText(str) {
  const ta = document.createElement('textarea');
  ta.value = str;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed; left:-9999px; top:0; opacity:0;';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(ta);
  }
}

function clientDownloadFile(filename, content, mimeType = 'text/plain;charset=utf-8;') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 200);
}

function initQuickGuideAndScrollTop() {
  if (!document.getElementById('btnScrollTopGlobal')) {
    const upBtn = document.createElement('button');
    upBtn.id = 'btnScrollTopGlobal';
    upBtn.type = 'button';
    upBtn.className = 'btn-scroll-top';
    upBtn.innerHTML = '&#8593; Ke Atas';
    upBtn.title = 'Kembali ke bagian atas halaman';
    upBtn.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.querySelectorAll('.studio-main-pane, .studio-layout > aside.card, .leads-table-wrap').forEach((el) => {
        el.scrollTo({ top: 0, behavior: 'smooth' });
      });
    });
    document.body.appendChild(upBtn);
  }

  let guideModal = document.getElementById('modalGlobalGuide');
  if (!guideModal) {
    guideModal = document.createElement('div');
    guideModal.id = 'modalGlobalGuide';
    guideModal.className = 'editor-modal-backdrop';
    guideModal.setAttribute('role', 'dialog');
    guideModal.setAttribute('aria-modal', 'true');
    guideModal.innerHTML = `
      <div class="editor-modal-dialog" style="max-width:780px;">
        <div class="editor-modal-header">
          <h3 style="margin:0; font-size:1.15rem;">&#128214; Panduan Cepat Penggunaan LocalSpin AI SaaS</h3>
          <button type="button" id="btnCloseGlobalGuide" class="btn btn-secondary btn-sm">&times; Tutup</button>
        </div>
        <div class="editor-modal-body">
          <div class="guide-step-box">
            <strong>1. Studio Artikel Spintax AI &amp; 99 Gambar (<a href="dashboard.html">dashboard.html</a>)</strong>
            <p style="margin:4px 0 0; font-size:0.9rem;">
              Pilih <strong>Project</strong> (tiap project menyimpan hingga <strong>99 gambar</strong>), pilih <strong>Wilayah &rarr; Kota/Kabupaten &rarr; Kecamatan</strong>, tulis artikel biasa di <strong>Kolom Artikel Utama</strong> lalu klik <strong>Auto-Spin</strong> (atau klik <strong>Pop-Up Editor Lebar</strong>). Sistem otomatis memasang <strong>Header H1, Gambar, URL, FAQ Schema &amp; Tombol WhatsApp (Atas &amp; Bawah)</strong>. Hasilnya tampil ringkas (<em>mode minimize</em>) dengan checkbox, nomor <code>#1..#N</code>, serta tombol <strong>All Download HTML</strong> &amp; <strong>WordPress XML</strong>.
            </p>
          </div>
          <div class="guide-step-box">
            <strong>2. Lead Finder Google Maps (<a href="leads.html">leads.html</a>)</strong>
            <p style="margin:4px 0 0; font-size:0.9rem;">
              Cari usaha berdasarkan kata kunci &amp; kota (contoh: <em>Coffee Shop di Depok</em> atau klik <strong>Demo Coffee Shop Jepang</strong>). Saring berdasarkan <strong>Nomor Telepon, Email, Jam Buka, Rating</strong>, lalu centang usaha yang diinginkan dan klik <strong>Kirim ke Spintax Email</strong>.
            </p>
          </div>
          <div class="guide-step-box" style="margin-bottom:0;">
            <strong>3. Spintax Email Penawaran &amp; Jadwal Acak 3–5 Menit (<a href="email-outreach.html">email-outreach.html</a>)</strong>
            <p style="margin:4px 0 0; font-size:0.9rem;">
              Tambahkan beberapa alamat &amp; jenis email pengirim untuk rotasi, masukkan <strong>Link Website</strong> &amp; <strong>Gambar Produk</strong>, lalu pilih <strong>Jadwal Acak (3–5 menit, anti-blast)</strong> atau <strong>Mode Blast Email</strong>.
            </p>
          </div>
        </div>
        <div class="editor-modal-footer">
          <span class="form-hint" style="margin:0;">Tips: Anda bisa mengatur lebar sidebar dengan menggeser slider atau menyeret garis pemisah.</span>
          <button type="button" id="btnOkGlobalGuide" class="btn btn-primary btn-sm">Mengerti, Tutup Panduan</button>
        </div>
      </div>
    `;
    document.body.appendChild(guideModal);

    const closeGuide = () => guideModal.classList.remove('is-open');
    document.getElementById('btnCloseGlobalGuide').addEventListener('click', closeGuide);
    document.getElementById('btnOkGlobalGuide').addEventListener('click', closeGuide);
    guideModal.addEventListener('click', (e) => {
      if (e.target === guideModal) closeGuide();
    });
  }

  document.querySelectorAll('.btn-open-guide').forEach((btn) => {
    btn.addEventListener('click', () => guideModal.classList.add('is-open'));
  });
}

function clientGenerateSitemapXml({ siteUrl = 'https://www.domainanda.com/', slugs = [] } = {}) {
  const base = String(siteUrl || 'https://www.domainanda.com/').replace(/\/+$/, '');
  const dateStr = new Date().toISOString().slice(0, 10);
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const urls = [
    `  <url>\n    <loc>${esc(base)}/</loc>\n    <lastmod>${dateStr}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`
  ];
  for (const s of Array.isArray(slugs) ? slugs : []) {
    const clean = String(s || '').replace(/^\/+/, '').trim();
    if (!clean) continue;
    urls.push(
      `  <url>\n    <loc>${esc(`${base}/${clean}`)}</loc>\n    <lastmod>${dateStr}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
}

function renderColorizedSpintaxHtml(rawCode) {
  let html = String(rawCode || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 1. WhatsApp blocks & variables (Green)
  html = html.replace(
    /(&lt;div class="wa-cta-box[^"]*"&gt;[\s\S]*?&lt;\/div&gt;|\{\{wa_url\}\}|\{\{wa_number\}\})/g,
    '<span class="hl-wa">$1</span>'
  );

  // 2. Image blocks & variables (Purple)
  html = html.replace(
    /(&lt;figure class="seo-article-figure"&gt;[\s\S]*?&lt;\/figure&gt;|\{\{PROJECT_IMAGES_BLOCK\}\}|\{\{image_url\}\})/g,
    '<span class="hl-img">$1</span>'
  );

  // 3. Hyperlinks & URLs (Sky Blue)
  html = html.replace(
    /(&lt;a\b[^&]*(?:(?!&lt;\/a&gt;)[\s\S])*?&lt;\/a&gt;|\{\{target_url\}\})/g,
    (m) => (m.includes('wa-cta-button') ? m : `<span class="hl-link">${m}</span>`)
  );

  // 4. Geo & Topic variables (Teal)
  html = html.replace(
    /(\{\{(?:kecamatan|label_kota_kabupaten|kota_kabupaten|wilayah|jenis_daerah|konteks_kecamatan|konteks_daerah|konteks_wilayah|topik|cta|nama_usaha|email_tujuan|kota_daerah|komoditas|email_pengirim|wa_pengirim|website_url|image_url)\}\})/gi,
    '<span class="hl-geo">$1</span>'
  );

  // 5. Bold / Underline / Italic tags (Amber)
  html = html.replace(
    /(&lt;\/?(?:strong|u|em|b|i)&gt;|\*\*[^*\n]+\*\*)/gi,
    '<span class="hl-fmt">$1</span>'
  );

  // 6. Markdown Headings H1/H2/H3 (Indigo)
  html = html.replace(/^(#{1,3}\s.*)$/gm, '<span class="hl-heading">$1</span>');

  // 7. Spintax braces & pipes (Rose/Pink)
  html = html.replace(/(\{|\||\})/g, '<span class="hl-spin">$1</span>');

  // Trailing newline prevents height mismatch on last line
  return `${html}\n`;
}

function bindSyntaxHighlightOverlay(textareaEl, layerEl) {
  if (!textareaEl || !layerEl) return () => {};
  const wrap = textareaEl.closest('.code-editor-wrap');
  const sync = () => {
    layerEl.innerHTML = renderColorizedSpintaxHtml(textareaEl.value);
    layerEl.scrollTop = textareaEl.scrollTop;
    layerEl.scrollLeft = textareaEl.scrollLeft;
    if (wrap) wrap.classList.add('is-hl-active');
  };
  textareaEl.addEventListener('input', sync);
  textareaEl.addEventListener('scroll', () => {
    layerEl.scrollTop = textareaEl.scrollTop;
    layerEl.scrollLeft = textareaEl.scrollLeft;
  });
  sync();
  return sync;
}

function getStoredActiveWorkspaceId() {
  try {
    return typeof localStorage !== 'undefined' ? (localStorage.getItem('wevo_active_workspace_id') || '') : '';
  } catch {
    return '';
  }
}

function setStoredActiveWorkspaceId(workspaceId) {
  try {
    if (typeof localStorage !== 'undefined') {
      if (workspaceId) localStorage.setItem('wevo_active_workspace_id', String(workspaceId));
      else localStorage.removeItem('wevo_active_workspace_id');
    }
  } catch {
    // ignore storage restriction
  }
}

async function apiRequest(endpoint, { method = 'GET', body = null, headers = {}, skipAuthRedirect = false } = {}) {
  if (window.location && window.location.protocol === 'file:') {
    return { ok: false, offline: true, error: 'Mode file:// lokal' };
  }
  try {
    const activeWs = getStoredActiveWorkspaceId();
    const mergedHeaders = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      ...headers
    };
    if (activeWs && !mergedHeaders['X-Workspace-Id'] && !mergedHeaders['x-workspace-id']) {
      mergedHeaders['X-Workspace-Id'] = activeWs;
    }

    const opts = {
      method,
      credentials: 'same-origin',
      headers: mergedHeaders,
      signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined
    };
    if (body !== null && method !== 'GET') {
      opts.body = typeof body === 'string' ? body : JSON.stringify(body);
    }
    const resp = await fetch(endpoint, opts);
    const data = await resp.json().catch(() => ({}));
    if (
      resp.status === 401 &&
      !skipAuthRedirect &&
      !String(endpoint).startsWith('/api/v1/auth/') &&
      window.location &&
      !/login\.html|register\.html/i.test(window.location.pathname || '')
    ) {
      const currentFile = (window.location.pathname || '/dashboard.html').split('/').pop() || 'dashboard.html';
      window.location.href = `login.html?next=${encodeURIComponent(currentFile)}`;
    }
    return { ok: resp.ok, status: resp.status, data };
  } catch (err) {
    return { ok: false, offline: true, error: err.message };
  }
}

async function logoutAppSession() {
  await apiRequest('/api/v1/auth/logout', { method: 'POST', skipAuthRedirect: true });
  setStoredActiveWorkspaceId('');
  if (window.location) {
    window.location.href = 'login.html';
  }
}

async function enforceAppSessionGuard() {
  if (!window.location || window.location.protocol === 'file:') {
    return null;
  }
  const res = await apiRequest('/api/v1/auth/me', { method: 'GET', skipAuthRedirect: true });
  if (res.status === 401) {
    const currentFile = (window.location.pathname || '/dashboard.html').split('/').pop() || 'dashboard.html';
    window.location.href = `login.html?next=${encodeURIComponent(currentFile)}`;
    return null;
  }
  if (res.ok && res.data && res.data.authenticated) {
    if (res.data.activeWorkspaceId) {
      setStoredActiveWorkspaceId(res.data.activeWorkspaceId);
    }
    const navLoginLinks = document.querySelectorAll('a[href="login.html"]');
    navLoginLinks.forEach((link) => {
      const userName = (res.data.user && (res.data.user.fullName || res.data.user.email)) || 'Akun';
      link.textContent = `👤 ${userName} (Keluar)`;
      link.title = 'Klik untuk keluar dari sesi akun (Logout)';
      link.addEventListener('click', (e) => {
        e.preventDefault();
        logoutAppSession();
      });
    });
    return res.data;
  }
  return null;
}

async function checkBackendHealth(badgeEl) {
  const res = await apiRequest('/api/v1/health', { skipAuthRedirect: true });
  if (badgeEl) {
    if (res.ok && res.data && res.data.status === 'healthy') {
      badgeEl.className = 'badge badge-pass';
      badgeEl.textContent = 'Backend API: Online';
      badgeEl.title = `Server aktif (${res.data.version || '1.21.1'})`;
    } else {
      badgeEl.className = 'badge badge-sim';
      badgeEl.textContent = 'Mode Client (Offline)';
      badgeEl.title = 'Menjalankan engine langsung di browser';
    }
  }
  return res;
}

const SEO_PROMPT_SECTIONS_SPEC = [
  { id: 's1_intro', num: '01', title: 'Introduction (Pembuka & Tujuan)', baseWords: 100, instruction: 'Kenalkan topik, masalah pembaca, primary keyword di paragraf pembuka, dan tujuan artikel.' },
  { id: 's2_def', num: '02', title: 'Pembahasan Utama 1: Definisi & Jenis Layanan', baseWords: 150, instruction: 'Gunakan H2 & H3. Jelaskan pengertian secara spesifik dan jenis-jenis layanan/solusi.' },
  { id: 's3_mech', num: '03', title: 'Pembahasan Utama 2: Cara Kerja & Proses', baseWords: 150, instruction: 'Gunakan H2 & H3. Uraikan alur kerja, mekanisme, atau tahapan proses secara logis.' },
  { id: 's4_benefit', num: '04', title: 'Pembahasan Utama 3: Manfaat, Fitur & Keunggulan', baseWords: 150, instruction: 'Gunakan H2 & H3. Jelaskan fungsi, manfaat utama, fitur teknis, dan nilai tambah.' },
  { id: 's5_case', num: '05', title: 'Pembahasan Utama 4: Contoh, Biaya & Penerapan Daerah', baseWords: 150, instruction: 'Gunakan H2 & H3. Berikan contoh penerapan, estimasi biaya/pemeliharaan, dan konteks wilayah {{kecamatan}}, {{label_kota_kabupaten}}.' },
  { id: 's6_risk', num: '06', title: 'Pembahasan Tambahan: Risiko & Kesalahan Umum', baseWords: 100, instruction: 'Gunakan H2. Jelaskan kesalahan umum yang harus dihindari pembaca beserta solusinya.' },
  { id: 's7_faq', num: '07', title: 'FAQ (Pertanyaan Sesuai Search Intent)', baseWords: 100, instruction: 'Gunakan H2 & H3. Jawab 3 pertanyaan paling relevan dengan long-tail keyword & search intent.' },
  { id: 's8_conc', num: '08', title: 'Conclusion (Kesimpulan)', baseWords: 60, instruction: 'Gunakan H2. Rangkum inti pembahasan secara padat dan sebutkan kembali primary keyword secara alami.' },
  { id: 's9_cta', num: '09', title: 'CTA (Tindakan Berikutnya)', baseWords: 40, instruction: 'Arahkan pembaca ke tindakan relevan (Konsultasi WhatsApp / Kunjungi Website / Pemesanan).' }
];

function getScaledSectionSpec(targetLength = 1000) {
  const scale = Math.max(0.5, Number(targetLength || 1000) / 1000);
  return SEO_PROMPT_SECTIONS_SPEC.map((s) => ({
    ...s,
    targetWords: Math.round(s.baseWords * scale)
  }));
}

function buildKeywordResearchMiniPrompt(cfg = {}) {
  const primaryKw = String(cfg.primaryKeyword || 'Jasa Pembuatan Website').trim();
  const rawArticle = stripSectionMarkers(String(cfg.mainArticleText || '').trim());
  const snippet = rawArticle.length > 1200 ? `${rawArticle.slice(0, 1200).trim()}...` : rawArticle;
  const regionNote = cfg.daerah || cfg.wilayah
    ? `\n- Target Wilayah: ${[cfg.daerah, cfg.wilayah].filter(Boolean).join(', ')} (gunakan placeholder Kecamatan {{kecamatan}} bila relevan)`
    : '';
  const articleBlock = snippet
    ? `\n- Artikel Utama / Gambaran Materi Awal:\n"""\n${snippet}\n"""`
    : '';

  return `ROLE:
Bertindak sebagai Pakar Riset Keyword SEO & Semantic Entity Strategist (Bahasa Indonesia).

INPUT AWAL:
- Keyword Utama / Topik Awal: ${primaryKw}${regionNote}${articleBlock}

TUGAS:
Analisis Keyword Utama${snippet ? ' beserta materi Artikel Utama di atas' : ''}, lalu keluarkan daftar Keyword Khusus (turunan relevan), Semantic Keywords (LSI), dan Related Entities secara otomatis & terstruktur.
WAJIB gunakan 3 penanda blok persis di bawah ini (1 baris per item diawali tanda "-", tanpa kalimat pembuka/penutup panjang):

[KEYWORD_KHUSUS]
- (tuliskan 10 keyword khusus / long-tail / komersial yang berhubungan langsung dengan "${primaryKw}")

[SEMANTIC_KEYWORDS]
- (tuliskan 10 semantic keywords / LSI / istilah teknis & topik pendukung yang memperkaya kedalaman artikel)

[RELATED_ENTITIES]
- (tuliskan 10 related entities: komponen, profesi/tim ahli, standar layanan, segmen pelanggan, & entitas lokal Kecamatan {{kecamatan}})

[PARAMETER_KONFIGURASI]
- Target Panjang: (pilih salah satu: 500 | 750 | 1000 | 1500 | 2000)
- Article Type: (pilih salah satu: Commercial | Educational | Tutorial | Review | Comparison)
- Search Intent: (pilih salah satu: Commercial | Transactional | Informational | Navigational)
- Writing Style: (pilih salah satu: Professional | Conversational | Technical | Educational)
- Tone: (pilih salah satu: Persuasive | Formal | Neutral | Casual)`;
}

const ID_STOPWORDS_MINI = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dengan', 'dalam', 'atau', 'ini', 'itu',
  'adalah', 'merupakan', 'akan', 'dapat', 'bisa', 'lebih', 'sangat', 'juga', 'serta', 'oleh',
  'karena', 'agar', 'supaya', 'bagi', 'para', 'kami', 'anda', 'kita', 'mereka', 'secara',
  'sebagai', 'setiap', 'seluruh', 'melalui', 'hingga', 'sampai', 'tanpa', 'saat', 'ketika',
  'sudah', 'telah', 'belum', 'tidak', 'bukan', 'hanya', 'namun', 'tetapi', 'seperti', 'antara',
  'dalam', 'atas', 'bawah', 'awal', 'akhir', 'hal', 'cara', 'proses', 'hasil'
]);

function suggestLocalKeywordsAndEntities(primaryKeyword = '', mainArticleText = '') {
  const pk = String(primaryKeyword || 'Layanan Profesional').trim();
  const pkLower = pk.toLowerCase();
  const cleanArticle = stripSectionMarkers(String(mainArticleText || ''))
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^}]+\}\}/g, ' ')
    .replace(/[{}|#*_"`~]/g, ' ');

  // Extract topical 2-word & 3-word phrases from mainArticleText if provided
  const tokens = cleanArticle
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/gi, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !ID_STOPWORDS_MINI.has(w) && !/^\d+$/.test(w));

  const phraseCounts = new Map();
  for (let i = 0; i < tokens.length - 1; i++) {
    const w1 = tokens[i];
    const w2 = tokens[i + 1];
    if (ID_STOPWORDS_MINI.has(w1) || ID_STOPWORDS_MINI.has(w2) || w1 === w2) continue;
    const bi = `${w1} ${w2}`;
    if (bi !== pkLower && !pkLower.includes(bi)) {
      phraseCounts.set(bi, (phraseCounts.get(bi) || 0) + 1);
    }
  }
  const extractedPhrases = [...phraseCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([p]) => p);

  const secondary = [
    `harga ${pkLower} terbaru`,
    `biaya ${pkLower} transparan`,
    `paket ${pkLower} bergaransi`,
    `${pkLower} terdekat`,
    `${pkLower} terpercaya`,
    `konsultasi ${pkLower} gratis`,
    `rekomendasi ${pkLower} terbaik`,
    `spesialis ${pkLower} berpengalaman`
  ];

  const semanticBase = [
    ...extractedPhrases.slice(0, 5),
    'standar operasional prosedur',
    'garansi resmi tertulis',
    'efisiensi biaya dan waktu',
    'spesifikasi teknis terukur',
    'survei lokasi dan pemetaan kebutuhan',
    'dukungan purna jual berkelanjutan',
    'kualitas pengerjaan rapi'
  ];

  const entitiesBase = [
    ...extractedPhrases.slice(5, 8),
    'Tim Teknisi & Konsultan Bersertifikat',
    'UMKM & Pelaku Usaha Lokal',
    'Pelanggan Rumah Tangga & Komersial',
    'Standar Mutu & Keamanan Kerja',
    'Layanan Customer Support WhatsApp',
    'Kecamatan {{kecamatan}}',
    '{{label_kota_kabupaten}}',
    'Provinsi {{wilayah}}'
  ];

  const dedupe = (arr, limit = 10) => {
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const s = String(item || '').trim();
      if (!s) continue;
      const key = s.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length >= limit) break;
    }
    return out;
  };

  return {
    secondary: dedupe(secondary, 10),
    semantic: dedupe(semanticBase, 10),
    entities: dedupe(entitiesBase, 10)
  };
}

function cleanKeywordChecklistItem(rawItem = '') {
  let s = String(rawItem || '')
    .replace(/^[\s\-*•‣▪◦]+/, '')
    .replace(/^\(?\d+[\).\-\s]+/, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .trim();

  // If chatbot wrote "Keyword: long explanation...", keep the crisp keyword phrase before ':' or ' - ' / ' — '
  const colonMatch = s.match(/^([^:–—]{3,55})\s*[:–—]\s+.{12,}$/);
  if (colonMatch) {
    s = colonMatch[1].trim();
  }
  s = s.replace(/[.;,]+$/, '').trim();
  if (s.length < 2 || s.length > 90) return '';
  if (/^\[(KEYWORD_KHUSUS|SECONDARY_KEYWORDS?|SEMANTIC_KEYWORDS?|RELATED_ENTITIES|LSI_KEYWORDS?)\]$/i.test(s)) return '';
  if (/^(keyword khusus|secondary keywords?|semantic keywords?|related entities|entitas terkait|lsi keywords?)$/i.test(s)) return '';
  return s;
}

function splitLinesOrCommaItems(blockText = '') {
  const lines = String(blockText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const rawItems = [];
  for (const line of lines) {
    // Skip instructional placeholder lines like "(tuliskan 10 keyword...)"
    if (/^\(tuliskan\s+\d+/i.test(line)) continue;
    // If single line has multiple comma-separated items and no sentence structure
    if (!/^[-*•\d]/.test(line) && line.includes(',') && line.split(',').length >= 3) {
      line.split(',').forEach((part) => rawItems.push(part));
    } else if (/^[-*•]/.test(line) && line.includes(',') && line.split(',').length >= 4) {
      line.replace(/^[-*•\s]+/, '').split(',').forEach((part) => rawItems.push(part));
    } else {
      rawItems.push(line);
    }
  }

  const seen = new Set();
  const out = [];
  for (const r of rawItems) {
    const cleaned = cleanKeywordChecklistItem(r);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function detectArticleConfigFromText(raw = '', primaryKeyword = '', mainArticleText = '') {
  const combined = `${primaryKeyword} ${mainArticleText}`.toLowerCase();
  const cfg = {
    articleLength: '1000',
    articleType: 'Commercial',
    searchIntent: 'Commercial',
    writingStyle: 'Professional',
    tone: 'Persuasive'
  };

  if (/\b(cara|panduan|tutorial|langkah|tips|trik|langkah-langkah)\b/i.test(combined)) {
    cfg.articleType = 'Tutorial';
    cfg.searchIntent = 'Informational';
    cfg.writingStyle = 'Educational';
    cfg.tone = 'Casual';
  } else if (/\b(review|ulasan|kelebihan|kekurangan|perbandingan|vs)\b/i.test(combined)) {
    cfg.articleType = 'Review';
    cfg.searchIntent = 'Informational';
    cfg.writingStyle = 'Conversational';
    cfg.tone = 'Neutral';
  } else if (/\b(beli|pesan|order|harga|biaya|tarif|jasa|sewa|promo|diskon|murah|terdekat)\b/i.test(combined)) {
    cfg.articleType = 'Commercial';
    cfg.searchIntent = 'Transactional';
    cfg.writingStyle = 'Professional';
    cfg.tone = 'Persuasive';
  }

  const lenMatch = raw.match(/target\s*panjang\s*:\s*(\d{3,4})/i);
  if (lenMatch && ['500', '750', '1000', '1500', '2000'].includes(lenMatch[1])) cfg.articleLength = lenMatch[1];

  const typeMatch = raw.match(/article\s*type\s*:\s*(Commercial|Educational|Tutorial|Review|Comparison)/i);
  if (typeMatch) cfg.articleType = typeMatch[1].charAt(0).toUpperCase() + typeMatch[1].slice(1).toLowerCase();

  const intentMatch = raw.match(/search\s*intent\s*:\s*(Commercial|Transactional|Informational|Navigational)/i);
  if (intentMatch) cfg.searchIntent = intentMatch[1].charAt(0).toUpperCase() + intentMatch[1].slice(1).toLowerCase();

  const styleMatch = raw.match(/writing\s*style\s*:\s*(Professional|Conversational|Technical|Educational)/i);
  if (styleMatch) cfg.writingStyle = styleMatch[1].charAt(0).toUpperCase() + styleMatch[1].slice(1).toLowerCase();

  const toneMatch = raw.match(/tone\s*:\s*(Persuasive|Formal|Neutral|Casual)/i);
  if (toneMatch) cfg.tone = toneMatch[1].charAt(0).toUpperCase() + toneMatch[1].slice(1).toLowerCase();

  return cfg;
}

function parseKeywordResearchIntoChecklist(rawResponse = '', primaryKeyword = '', mainArticleText = '') {
  const raw = String(rawResponse || '').trim();
  const fallback = suggestLocalKeywordsAndEntities(primaryKeyword, mainArticleText);
  const detectedConfig = detectArticleConfigFromText(raw, primaryKeyword, mainArticleText);
  if (!raw) return { ...fallback, config: detectedConfig };

  const buckets = { secondary: [], semantic: [], entities: [], config: detectedConfig };
  let currentBucket = null;
  let structuredHit = false;

  const lines = raw.split(/\r?\n/);
  const secHeaderRx = /^(?:\[\s*(?:KEYWORD_KHUSUS|SECONDARY_KEYWORDS?|SPECIFIC_KEYWORDS?)\s*\]|#{1,4}\s*.*(?:keyword\s*khusus|secondary\s*keyword|kata\s*kunci\s*khusus|kata\s*kunci\s*turunan).*|(?:\*\*|\d+[\).\s]*)?(?:keyword\s*khusus|secondary\s*keywords?|kata\s*kunci\s*turunan|kata\s*kunci\s*spesifik)(?:\*\*)?\s*:?\s*)$/i;
  const semHeaderRx = /^(?:\[\s*(?:SEMANTIC_KEYWORDS?|LSI_KEYWORDS?|SEMANTIC)\s*\]|#{1,4}\s*.*(?:semantic\s*keyword|lsi\s*keyword|kata\s*kunci\s*semantik).*|(?:\*\*|\d+[\).\s]*)?(?:semantic\s*keywords?|lsi\s*keywords?|kata\s*kunci\s*semantik)(?:\*\*)?\s*:?\s*)$/i;
  const entHeaderRx = /^(?:\[\s*(?:RELATED_ENTITIES|ENTITIES|SEMANTIC_ENTITIES|ENTITAS_TERKAIT)\s*\]|#{1,4}\s*.*(?:related\s*entit|entitas\s*terkait|entitas\s*pendukung).*|(?:\*\*|\d+[\).\s]*)?(?:related\s*entities|entitas\s*terkait|semantic\s*&\s*related\s*entities)(?:\*\*)?\s*:?\s*)$/i;

  const bucketLines = { secondary: [], semantic: [], entities: [] };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (secHeaderRx.test(trimmed)) {
      currentBucket = 'secondary';
      structuredHit = true;
      continue;
    }
    if (semHeaderRx.test(trimmed)) {
      currentBucket = 'semantic';
      structuredHit = true;
      continue;
    }
    if (entHeaderRx.test(trimmed)) {
      currentBucket = 'entities';
      structuredHit = true;
      continue;
    }
    if (/^(?:\[\s*PARAMETER_KONFIGURASI\s*\]|#{1,4}\s*.*parameter\s*konfigurasi.*)/i.test(trimmed)) {
      currentBucket = null;
      continue;
    }

    // Inline "Secondary Keywords: a, b, c" single-line format
    const inlineSec = trimmed.match(/^(?:\*\*|-|\d+\.)?\s*(?:keyword\s*khusus|secondary\s*keywords?)\s*(?:\*\*)?:\s*(.+)$/i);
    if (inlineSec) {
      bucketLines.secondary.push(inlineSec[1]);
      currentBucket = 'secondary';
      structuredHit = true;
      continue;
    }
    const inlineSem = trimmed.match(/^(?:\*\*|-|\d+\.)?\s*(?:semantic\s*keywords?|lsi\s*keywords?)\s*(?:\*\*)?:\s*(.+)$/i);
    if (inlineSem) {
      bucketLines.semantic.push(inlineSem[1]);
      currentBucket = 'semantic';
      structuredHit = true;
      continue;
    }
    const inlineEnt = trimmed.match(/^(?:\*\*|-|\d+\.)?\s*(?:related\s*entities|entitas\s*terkait)\s*(?:\*\*)?:\s*(.+)$/i);
    if (inlineEnt) {
      bucketLines.entities.push(inlineEnt[1]);
      currentBucket = 'entities';
      structuredHit = true;
      continue;
    }

    if (currentBucket) {
      bucketLines[currentBucket].push(trimmed);
    }
  }

  if (structuredHit) {
    buckets.secondary = splitLinesOrCommaItems(bucketLines.secondary.join('\n'));
    buckets.semantic = splitLinesOrCommaItems(bucketLines.semantic.join('\n'));
    buckets.entities = splitLinesOrCommaItems(bucketLines.entities.join('\n'));
    // If chatbot combined Semantic & Entities into 1 block, fill missing bucket gracefully
    if (!buckets.secondary.length) buckets.secondary = fallback.secondary.slice(0, 6);
    if (!buckets.semantic.length) buckets.semantic = fallback.semantic.slice(0, 6);
    if (!buckets.entities.length) buckets.entities = fallback.entities.slice(0, 6);
    return buckets;
  }

  // Unstructured paste fallback: classify items automatically into Secondary, Semantic, and Entities
  const allItems = splitLinesOrCommaItems(raw);
  if (!allItems.length) return fallback;

  const pkTokens = String(primaryKeyword || '')
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 4);
  const commercialRx = /\b(harga|biaya|tarif|paket|jasa|layanan|murah|terbaik|terdekat|profesional|bergaransi|resmi|pesan|order|konsultasi)\b/i;
  const entityRx = /(\{\{|\bkecamatan\b|\bkota\b|\bkabupaten\b|\bprovinsi\b|\bumkm\b|\bperusahaan\b|\binstansi\b|\bteknisi\b|\bkonsultan\b|\bspesialis\b|\bsertifikat\b|\bsni\b|\biso\b)/i;

  for (const item of allItems) {
    const lower = item.toLowerCase();
    const hasPkWord = pkTokens.some((t) => lower.includes(t));
    if (entityRx.test(item)) {
      buckets.entities.push(item);
    } else if (commercialRx.test(item) || hasPkWord) {
      buckets.secondary.push(item);
    } else {
      buckets.semantic.push(item);
    }
  }

  if (!buckets.secondary.length) buckets.secondary = allItems.slice(0, Math.ceil(allItems.length / 3));
  if (!buckets.semantic.length) buckets.semantic = fallback.semantic.slice(0, 6);
  if (!buckets.entities.length) buckets.entities = fallback.entities.slice(0, 6);

  return buckets;
}

function parseCommaKeywordList(rawStr = '', fallbackArr = []) {
  const items = String(rawStr || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : fallbackArr;
}

function distributeItemsAcrossBuckets(items = [], bucketCount = 9) {
  const buckets = Array.from({ length: bucketCount }, () => []);
  if (!items.length) return buckets;
  if (items.length >= bucketCount) {
    items.forEach((item, idx) => {
      buckets[idx % bucketCount].push(item);
    });
  } else {
    for (let b = 0; b < bucketCount; b++) {
      buckets[b].push(items[b % items.length]);
    }
  }
  return buckets;
}

function buildSeoPromptFramework(cfg = {}) {
  const primaryKw = String(cfg.primaryKeyword || 'Jasa Pembuatan Website').trim();
  const secondaryList = parseCommaKeywordList(cfg.secondaryKeywords, [
    'biaya layanan',
    'fitur unggulan',
    'proses pengerjaan',
    'bergaransi resmi'
  ]);
  const semanticList = parseCommaKeywordList(cfg.semanticKeywords, [
    'kualitas profesional',
    'konsultasi teknis',
    'dukungan pemeliharaan',
    'solusi bisnis'
  ]);
  const entityList = parseCommaKeywordList(cfg.relatedEntities, [
    'UMKM',
    'Perusahaan',
    'Pelaku Usaha Lokal',
    'Kecamatan {{kecamatan}}',
    '{{label_kota_kabupaten}}'
  ]);

  const secondaryKw = secondaryList.join(', ');
  const semanticKw = semanticList.join(', ');
  const entities = entityList.join(', ');

  const mainSeed = stripSectionMarkers(String(cfg.mainArticleSeed || '').trim());
  const mainSeedSnippet = mainSeed ? `\n- Konteks Artikel Utama / Referensi Materi (1B-1): ${mainSeed.slice(0, 600)}` : '';
  const targetLen = Number(cfg.articleLength || 1000);
  const minLen = Math.round(targetLen * 0.9);
  const maxLen = Math.round(targetLen * 1.1);
  const articleType = cfg.articleType || 'Commercial';
  const searchIntent = cfg.searchIntent || 'Commercial';
  const writingStyle = cfg.writingStyle || 'Professional';
  const tone = cfg.tone || 'Persuasive';
  const audience = cfg.audience || 'Intermediate';
  const depth = cfg.contentDepth || 'Comprehensive';
  const ctaType = cfg.ctaType || 'Contact';
  const lang = cfg.language || 'Indonesia';
  const scaled = getScaledSectionSpec(targetLen);

  // Distribute checked 1B-1 Secondary Keywords, Semantic Keywords & Related Entities uniquely across all 9 sections
  const secPerBagian = distributeItemsAcrossBuckets(secondaryList, scaled.length);
  const semPerBagian = distributeItemsAcrossBuckets(semanticList, scaled.length);
  const entPerBagian = distributeItemsAcrossBuckets(entityList, scaled.length);

  const enrichedScaled = scaled.map((s, idx) => {
    const secFocus = secPerBagian[idx].join(', ');
    const semFocus = semPerBagian[idx].join(', ');
    const entFocus = entPerBagian[idx].join(', ');
    const uniqueInjectNote = `Fokus Unik 1B-1 -> Keyword Khusus: [${secFocus}] | Semantic/LSI: [${semFocus}] | Related Entities: [${entFocus}]`;
    return {
      ...s,
      secFocus,
      semFocus,
      entFocus,
      uniqueInstruction: `${s.instruction} (${uniqueInjectNote})`
    };
  });

  const structureLines = enrichedScaled
    .map(
      (s) =>
        `[BAGIAN ${s.num}] ${s.title} (~${s.targetWords} kata):\n  • Instruksi: ${s.instruction}\n  • Wajib Sisipkan Secara Alami -> Keyword Khusus: [${s.secFocus}] | Semantic: [${s.semFocus}] | Entitas: [${s.entFocus}]`
    )
    .join('\n');

  const master = `ROLE:
Bertindak sebagai Senior SEO Content Strategist, Topical Authority Architect, dan Penulis Spesialis Berpengalaman (E-E-A-T Tinggi).

INPUT CONFIGURATION (TERHUBUNG DARI CHECKLIST 1B-1):
- Primary Keyword / Topik Utama: ${primaryKw}
- Keyword Khusus Terpilih (${secondaryList.length} item): ${secondaryKw}
- Semantic Keywords / LSI Terpilih (${semanticList.length} item): ${semanticKw}
- Related Entities & Konteks Lokal Terpilih (${entityList.length} item): ${entities}
- Target Panjang: ${targetLen} kata unik/orisinal (Toleransi: ${minLen}–${maxLen} kata)
- Article Type: ${articleType} | Search Intent: ${searchIntent}
- Writing Style: ${writingStyle} | Tone: ${tone}
- Target Audience: ${audience} | Content Depth: ${depth}
- CTA Type: ${ctaType} | Bahasa: ${lang}${mainSeedSnippet}

CONTENT STRUCTURE & PEMETAAN UNIK 9 BAGIAN (WAJIB PAKAI PENANDA [BAGIAN 01] s/d [BAGIAN 09]):
${structureLines}

ATURAN KEUNIKAN ARTIKEL, SEMANTIC SALIENCE & ANTI-KLISE AI:
1. DILARANG memakai kalimat pembuka klise AI (seperti "Di era digital saat ini", "Tidak dapat dipungkiri", "Dalam dunia yang serba cepat"). Buka Bagian 01 langsung dengan skenario nyata yang mengaitkan "${primaryKw}", semantic "${semPerBagian[0].join(', ')}", dan entitas "${entPerBagian[0].join(', ')}".
2. Letakkan Primary Keyword (${primaryKw}) secara organik pada: Judul H1 (#), Paragraf Pembuka (Bagian 01), minimal satu H2 (##), dan Kesimpulan (Bagian 08).
3. Pastikan SELURUH Semantic Keywords (${semanticKw}) dan Related Entities (${entities}) dari checklist 1B-1 terjalin menyatu sebagai argumen teknis, contoh konkret, atau standar kerja nyata sesuai pembagian tiap bagian di atas (bukan sekadar deretan kata kunci).
4. Gunakan satu H1 (#) di awal Bagian 01, variasi H2 (##) berbasis Keyword Khusus/Semantic untuk tiap pembahasan utama, dan H3 (###) untuk rincian spesifik.
5. Sertakan placeholder wilayah {{kecamatan}}, {{label_kota_kabupaten}}, dan {{wilayah}} secara kontekstual agar siap di-spin unik antar daerah tanpa pengulangan ide.`;

  const stage1 = `PROMPT 1 — SEMANTIC & ENTITY RESEARCH MAPPING (${primaryKw}):
Analisis sudut pandang unik sebelum menulis artikel ${targetLen} kata (${articleType} / Intent: ${searchIntent}):
1. Rumuskan sudut pandang pembeda (Unique Angle) untuk "${primaryKw}" bagi pembaca (${audience}) dengan menggabungkan konteks Semantic Keywords: [${semanticKw}].
2. Bangun hubungan antar-entitas (Entity Relationship) dari daftar Related Entities 1B-1: [${entities}] agar artikel memiliki kedalaman E-E-A-T yang tidak generik.
3. Petakan distribusi Keyword Khusus [${secondaryKw}], Semantic Keywords, dan Related Entities ke dalam kerangka H1, H2, dan H3 untuk 9 bagian tanpa tumpang tindih topik.`;

  const stage2 = `PROMPT 2 — UNIQUE CONTENT GENERATION (9 BAGIAN TERPETAKAN = ${targetLen} KATA):
Tuliskan isi artikel lengkap yang unik, spesifik, dan bebas kalimat template AI mengikuti pemetaan checklist 1B-1 berikut (awali tiap bagian dengan label [BAGIAN 01] s/d [BAGIAN 09]):
${structureLines}

Catatan Eksekusi: Setiap bagian WAJIB memadukan Keyword Khusus, Semantic Keyword, dan Related Entity yang ditugaskan pada bagian tersebut ke dalam kalimat informatif bernilai praktis tinggi.`;

  const stage3 = `PROMPT 3 — SEMANTIC SEO & ENTITY SALIENCE OPTIMIZATION:
Optimalkan hasil artikel "${primaryKw}" berdasarkan checklist 1B-1:
- Buat variasi SEO Title, Meta Description, dan URL Slug yang memadukan "${primaryKw}" dengan nilai unik dari [${secPerBagian[0].concat(semPerBagian[0]).join(', ')}]
- Perkuat ko-okurensi (co-occurrence) antara Semantic Keywords [${semanticKw}] dan Related Entities [${entities}] di sekitar subjudul H2 & H3
- Pastikan penempatan Primary Keyword di H1, Intro, H2, dan Conclusion terasa alami serta relevan dengan wilayah Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}`;

  const stage4 = `PROMPT 4 — UNIQUENESS & SEMANTIC COVERAGE AUDIT:
Audit kualitas dan keunikan artikel sebelum finalisasi:
1. Apakah total kata berada di rentang ${minLen}–${maxLen} kata orisinal tanpa kalimat berputar-putar (fluff)?
2. Cek cakupan Checklist 1B-1: apakah Keyword Khusus (${secondaryList.length} item: ${secondaryKw}), Semantic Keywords (${semanticList.length} item: ${semanticKw}), dan Related Entities (${entityList.length} item: ${entities}) sudah masuk secara kontekstual?
3. Pastikan 0% frasa pembuka klise AI dan pastikan struktur H1, H2, H3 serta Search Intent (${searchIntent}) terpenuhi 100%.`;

  return {
    master,
    stage1,
    stage2,
    stage3,
    stage4,
    scaledSpec: enrichedScaled,
    connectedStats: {
      secondaryCount: secondaryList.length,
      semanticCount: semanticList.length,
      entityCount: entityList.length,
      secondaryList,
      semanticList,
      entityList
    }
  };
}

function generateStructured9SectionsDraft(cfg = {}) {
  const primaryKw = String(cfg.primaryKeyword || 'Jasa Pembuatan Website').trim();
  const secondaryList = parseCommaKeywordList(cfg.secondaryKeywords, [
    'jenis layanan',
    'fitur utama',
    'rincian biaya',
    'garansi pemeliharaan'
  ]);
  const semanticList = parseCommaKeywordList(cfg.semanticKeywords, [
    'standar profesional',
    'efisiensi anggaran',
    'konsultasi teknis',
    'hasil terukur'
  ]);
  const entityList = parseCommaKeywordList(cfg.relatedEntities, [
    'pelaku usaha & UMKM',
    'tim teknisi bersertifikat',
    'Kecamatan {{kecamatan}}',
    '{{label_kota_kabupaten}}'
  ]);
  const entitiesJoined = entityList.join(', ');
  const secPick = (i, fb) => secondaryList[i % secondaryList.length] || fb;
  const semPick = (i, fb) => semanticList[i % semanticList.length] || fb;
  const entPick = (i, fb) => entityList[i % entityList.length] || fb;

  return {
    s1_intro: `# ${primaryKw}: Solusi Terukur Berstandar Tinggi di Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}\n\nKebutuhan terhadap ${primaryKw} menuntut perencanaan yang presisi bagi ${entitiesJoined} di Provinsi {{wilayah}}. Tantangan paling krusial di lapangan umumnya berkaitan dengan ${semPick(0, 'kualitas pengerjaan terukur')} serta pemilihan skema ${secPick(0, 'layanan spesifik')} yang benar-benar sesuai kebutuhan aktual agar anggaran memberi dampak jangka panjang. Panduan komprehensif ini mengupas tuntas mekanisme teknis, keunggulan ${semPick(1, 'spesifikasi unggulan')}, keterlibatan ${entPick(0, 'tim ahli')}, hingga rincian biaya ${primaryKw} untuk wilayah Kecamatan {{kecamatan}} ({{label_kota_kabupaten}}).`,
    s2_def: `## Ruang Lingkup ${primaryKw} dan Spesifikasi ${secPick(0, 'Layanan Utama')}\n\nSecara fungsional, ${primaryKw} dirancang sebagai sistem penanganan menyeluruh yang mengintegrasikan ${semPick(1, 'standar operasional')} dengan kebutuhan spesifik pengguna di {{label_kota_kabupaten}}. Pendekatan ini memastikan setiap komponen berjalan selaras bersama dukungan ${entPick(1, 'tenaga spesialis')}.\n\n### Klasifikasi Paket & Fokus ${secPick(1, 'Fitur Spesifik')}\n\nDalam penerapannya di Kecamatan {{kecamatan}}, cakupan ${secPick(0, 'layanan')} dan ${secPick(1, 'spesifikasi teknis')} dibagi ke dalam opsi terukur yang mengedepankan ${semPick(2, 'efisiensi kinerja')} baik untuk skala rumah tangga, UMKM, maupun operasional institusi.`,
    s3_mech: `## Tahapan Kerja, Standar Teknis, dan Peran ${entPick(1, 'Tim Ahli')}\n\nAgar pelaksanaan ${primaryKw} mencapai akurasi maksimal, seluruh alur kerja dijalankan secara sistematis dengan mengacu pada parameter ${semPick(2, 'pengawasan mutu')} sejak tahap evaluasi awal.\n\n### Alur Audit, Implementasi ${secPick(1, 'Teknis')}, dan Pengujian\n\n1. **Pemetaan Kebutuhan & Evaluasi Awal:** Mengukur parameter ${semPick(0, 'kondisi aktual')} serta lingkup ${secPick(1, 'spesifikasi')} pelanggan di Kecamatan {{kecamatan}}.\n2. **Perancangan Teknis Berbasis ${entPick(2, 'Standar Resmi')}:** Menyusun jadwal eksekusi, pemilihan material/komponen, serta target ${semPick(3, 'efisiensi')}.\n3. **Eksekusi & Verifikasi Lapangan:** Pengerjaan presisi yang ditutup dengan uji kelayakan menyeluruh bagi pelanggan di {{label_kota_kabupaten}}.`,
    s4_benefit: `## Keunggulan Utama dan Nilai Tambah ${semPick(3, 'Efisiensi Berkelanjutan')}\n\nMempercayakan ${primaryKw} pada tim yang memahami ${semPick(0, 'detail teknis')} menghadirkan perbedaan signifikan dibandingkan penanganan konvensional. Fokus utamanya adalah memadukan ${secPick(2, 'keunggulan fitur')} dengan keandalan ${entPick(2, 'perangkat & tim teruji')}.\n\n### Diferensiasi Fitur & Dukungan ${semPick(4, 'Purna Jual')}\n\n- **Optimalisasi ${semPick(1, 'Kinerja')}:** Setiap detail ${secPick(2, 'layanan')} diselaraskan agar stabil, aman, dan berdaya guna tinggi.\n- **Dukungan ${entPick(0, 'Mitra Resmi')} & Pemeliharaan:** Dilengkapi ${semPick(4, 'jaminan layanan berkelanjutan')} khusus area Kecamatan {{kecamatan}}.\n- **Skalabilitas Jangka Panjang:** Mudah disesuaikan mengikuti perkembangan kebutuhan di Provinsi {{wilayah}}.`,
    s5_case: `## Penerapan Lapangan dan Estimasi ${secPick(3, 'Biaya Transparan')} di {{kecamatan}}\n\nPada berbagai skenario nyata di koridor Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}, penerapan ${primaryKw} yang memperhatikan aspek ${semPick(5, 'perhitungan beban & spesifikasi')} terbukti menekan risiko pembengkakan anggaran secara signifikan bagi ${entPick(3, 'pelanggan lokal')}.\n\n### Struktur Anggaran ${secPick(3, 'Paket Layanan')} & Pemeliharaan\n\nPerhitungan ${secPick(3, 'estimasi biaya')} ditentukan secara terbuka berdasarkan kapasitas, ruang lingkup ${semPick(2, 'spesifikasi teknis')}, serta opsi perawatan berkala sehingga pelanggan di {{label_kota_kabupaten}} memperoleh kepastian nilai investasi tanpa biaya tersembunyi.`,
    s6_risk: `## Risiko dan Kesalahan Umum Terkait ${semPick(6, 'Pemilihan Spesifikasi')}\n\nKesalahan yang kerap merugikan calon pengguna saat mencari ${primaryKw} adalah mengabaikan aspek ${semPick(6, 'kelayakan teknis')} dan tidak memverifikasi kredibilitas ${entPick(1, 'tim pelaksana')} demi mengejar selisih harga sesaat pada ${secPick(4, 'penawaran awal')}. Solusi terbaiknya adalah memastikan adanya dokumen rincian kerja tertulis, kejelasan standar ${semPick(0, 'mutu pengerjaan')}, serta akses dukungan langsung di wilayah Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}.`,
    s7_faq: `## Pertanyaan yang Sering Diajukan (FAQ) Seputar ${primaryKw}\n\n### Bagaimana rincian ${secPick(0, 'paket layanan')} untuk area Kecamatan {{kecamatan}}?\nSetiap paket disesuaikan dengan kebutuhan aktual di lokasi serta mencakup evaluasi ${semPick(0, 'spesifikasi teknis')} sejak awal agar hasilnya tepat sasaran.\n\n### Apakah ${primaryKw} sudah melibatkan ${entPick(1, 'tenaga berkompeten')} di {{label_kota_kabupaten}}?\nYa, seluruh tahapan ditangani oleh ${entPick(1, 'tim berpengalaman')} dengan mengutamakan ${semPick(1, 'standar mutu')} bagi pelanggan di Kecamatan {{kecamatan}} dan sekitarnya.\n\n### Bagaimana pengaruh ${semPick(2, 'kualitas pengerjaan')} terhadap efisiensi jangka panjang?\nPenerapan ${semPick(2, 'standar teknis yang tepat')} menjaga keawetan hasil kerja sekaligus meminimalkan biaya perbaikan berulang di masa mendatang.`,
    s8_conc: `## Kesimpulan\n\nKeberhasilan memilih ${primaryKw} di Kecamatan {{kecamatan}}, {{label_kota_kabupaten}} sangat ditentukan oleh ketepatan memadukan ${secPick(0, 'jenis layanan')}, penerapan ${semPick(0, 'standar teknis terukur')}, serta keterlibatan ${entPick(0, 'entitas profesional')}. Dengan perencanaan yang matang di Provinsi {{wilayah}}, Anda mendapatkan solusi yang unik, andal, dan bernilai investasi optimal.`,
    s9_cta: `Siap berkonsultasi mengenai ${secPick(0, primaryKw)} bersama ${entPick(1, 'tim spesialis kami')} hari ini? Hubungi kami sekarang untuk mendapatkan pemetaan ${semPick(0, 'kebutuhan teknis')} gratis, rincian anggaran transparan, dan jadwal prioritas khusus wilayah Kecamatan {{kecamatan}}, {{label_kota_kabupaten}}.`
  };
}

function combine9SectionsToRawArticle(sectionsMap = {}) {
  return SEO_PROMPT_SECTIONS_SPEC.map((s) => stripSectionMarkers(sectionsMap[s.id] || ''))
    .filter(Boolean)
    .join('\n\n');
}

function parseChatbotOutputInto9Sections(rawText = '', fallbackCfg = {}) {
  const text = String(rawText || '').trim();
  if (!text) return generateStructured9SectionsDraft(fallbackCfg);

  const result = {};
  const markerRegex = /\[\s*(?:BAGIAN|BAGAN|SECTION)\s*0?([1-9])[^\]]*\][^\n]*\n?([\s\S]*?)(?=\[\s*(?:BAGIAN|BAGAN|SECTION)\s*0?[1-9][^\]]*\]|$)/gi;
  let match;
  let foundMarkers = 0;
  while ((match = markerRegex.exec(text)) !== null) {
    const idx = Number(match[1]) - 1;
    if (SEO_PROMPT_SECTIONS_SPEC[idx]) {
      result[SEO_PROMPT_SECTIONS_SPEC[idx].id] = stripSectionMarkers(match[2]);
      foundMarkers++;
    }
  }
  if (foundMarkers >= 3) return result;

  // Fallback: split by H2 headings (## ) or paragraphs across the 9 buckets
  const cleanedText = stripSectionMarkers(text);
  const blocks = cleanedText.split(/(?=^##\s+)/m).map((b) => b.trim()).filter(Boolean);
  if (blocks.length >= 2) {
    SEO_PROMPT_SECTIONS_SPEC.forEach((spec, idx) => {
      result[spec.id] = blocks[idx] || '';
    });
    if (blocks.length > 9) {
      result.s9_cta = blocks.slice(8).join('\n\n');
    }
    return result;
  }

  const paras = stripSectionMarkers(text).split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  SEO_PROMPT_SECTIONS_SPEC.forEach((spec, idx) => {
    result[spec.id] = paras[idx] || '';
  });
  return result;
}

function countWordsSimple(str) {
  const clean = String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[{}|#*_]/g, ' ')
    .trim();
  if (!clean) return 0;
  return clean.split(/\s+/).filter(Boolean).length;
}

function audit9SectionsAndArticle(sectionsMap = {}, combinedArticle = '', spintaxText = '', cfg = {}) {
  const targetLen = Number(cfg.articleLength || 1000);
  const primaryKw = String(cfg.primaryKeyword || '').trim().toLowerCase();
  const scaled = getScaledSectionSpec(targetLen);

  let filledSections = 0;
  const sectionStats = scaled.map((spec) => {
    const val = String(sectionsMap[spec.id] || '').trim();
    const wc = countWordsSimple(val);
    if (wc > 0) filledSections++;
    return {
      id: spec.id,
      num: spec.num,
      title: spec.title,
      targetWords: spec.targetWords,
      actualWords: wc
    };
  });

  const articleWords = countWordsSimple(combinedArticle);
  const h1Count = (combinedArticle.match(/^#\s+/gm) || []).length;
  const h2Count = (combinedArticle.match(/^##\s+/gm) || []).length;
  const h3Count = (combinedArticle.match(/^###\s+/gm) || []).length;

  const spintaxH2Count = (spintaxText.match(/^##\s+/gm) || []).length;
  const kwInArticle = primaryKw ? combinedArticle.toLowerCase().includes(primaryKw) : true;
  const kwInSpintax = primaryKw ? spintaxText.toLowerCase().includes(primaryKw) : true;
  const isSynced = articleWords > 0 && spintaxText.trim().length > 0 && kwInSpintax && spintaxH2Count >= h2Count;

  return {
    targetLength: targetLen,
    articleWords,
    filledSections,
    totalSections: 9,
    h1Count,
    h2Count,
    h3Count,
    kwInArticle,
    kwInSpintax,
    isSynced,
    sectionStats
  };
}

// Pure-JS CRC32 & PKZIP Builder (1 Article = 1 Individual HTML File inside ZIP)
const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(u8) {
  let crc = 0xffffffff;
  for (let i = 0; i < u8.length; i++) {
    crc = CRC32_TABLE[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function clientBuildZipUint8Array(files = []) {
  const encoder = new TextEncoder();
  const entries = files.map((f) => {
    const safeName = String(f.name || 'file.html').replace(/^[\/\\]+/, '');
    const nameBytes = encoder.encode(safeName);
    const dataBytes = f.content instanceof Uint8Array ? f.content : encoder.encode(String(f.content || ''));
    const crc = crc32Bytes(dataBytes);
    return { nameBytes, dataBytes, crc };
  });

  let localTotal = 0;
  let centralTotal = 0;
  entries.forEach((e) => {
    localTotal += 30 + e.nameBytes.length + e.dataBytes.length;
    centralTotal += 46 + e.nameBytes.length;
  });

  const out = new Uint8Array(localTotal + centralTotal + 22);
  const view = new DataView(out.buffer);
  let localOffset = 0;
  let centralOffset = localTotal;

  entries.forEach((e) => {
    const myLocalOffset = localOffset;
    // Local file header
    view.setUint32(localOffset, 0x04034b50, true);
    view.setUint16(localOffset + 4, 20, true);
    view.setUint16(localOffset + 6, 0x0800, true); // UTF-8 flag
    view.setUint16(localOffset + 8, 0, true); // Store (0)
    view.setUint16(localOffset + 10, 0, true);
    view.setUint16(localOffset + 12, 0x21, true);
    view.setUint32(localOffset + 14, e.crc, true);
    view.setUint32(localOffset + 18, e.dataBytes.length, true);
    view.setUint32(localOffset + 22, e.dataBytes.length, true);
    view.setUint16(localOffset + 26, e.nameBytes.length, true);
    view.setUint16(localOffset + 28, 0, true);
    out.set(e.nameBytes, localOffset + 30);
    out.set(e.dataBytes, localOffset + 30 + e.nameBytes.length);
    localOffset += 30 + e.nameBytes.length + e.dataBytes.length;

    // Central directory header
    view.setUint32(centralOffset, 0x02014b50, true);
    view.setUint16(centralOffset + 4, 20, true);
    view.setUint16(centralOffset + 6, 20, true);
    view.setUint16(centralOffset + 8, 0x0800, true);
    view.setUint16(centralOffset + 10, 0, true);
    view.setUint16(centralOffset + 12, 0, true);
    view.setUint16(centralOffset + 14, 0x21, true);
    view.setUint32(centralOffset + 16, e.crc, true);
    view.setUint32(centralOffset + 20, e.dataBytes.length, true);
    view.setUint32(centralOffset + 24, e.dataBytes.length, true);
    view.setUint16(centralOffset + 28, e.nameBytes.length, true);
    view.setUint16(centralOffset + 30, 0, true);
    view.setUint16(centralOffset + 32, 0, true);
    view.setUint16(centralOffset + 34, 0, true);
    view.setUint16(centralOffset + 36, 0, true);
    view.setUint32(centralOffset + 38, 0, true);
    view.setUint32(centralOffset + 42, myLocalOffset, true);
    out.set(e.nameBytes, centralOffset + 46);
    centralOffset += 46 + e.nameBytes.length;
  });

  // End of central directory
  view.setUint32(centralOffset, 0x06054b50, true);
  view.setUint16(centralOffset + 4, 0, true);
  view.setUint16(centralOffset + 6, 0, true);
  view.setUint16(centralOffset + 8, entries.length, true);
  view.setUint16(centralOffset + 10, entries.length, true);
  view.setUint32(centralOffset + 12, centralTotal, true);
  view.setUint32(centralOffset + 16, localTotal, true);
  view.setUint16(centralOffset + 20, 0, true);

  return out;
}

function sanitizeFolderBracketPart(rawStr = '', fallback = 'Item', maxLen = 45) {
  let clean = String(rawStr || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\{[^}]+\}\}/g, ' ')
    .replace(/[\[\]<>:"/\\|?*\x00-\x1f{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[.\s-]+|[.\s-]+$/g, '')
    .trim();
  if (!clean) clean = fallback;
  if (clean.length > maxLen) {
    clean = clean.slice(0, maxLen).replace(/[\s-]+$/g, '').trim();
  }
  return clean || fallback;
}

function buildSpinSaveFolderName({
  keyword = '',
  provinsi = '',
  kota = '',
  spinCount = 0,
  extraTag = ''
} = {}) {
  const kwPart = sanitizeFolderBracketPart(keyword, 'Artikel', 45);
  const provPart = sanitizeFolderBracketPart(provinsi, 'Indonesia', 30);
  const kotaPart = sanitizeFolderBracketPart(kota, 'Semua Daerah', 35);
  const num = Math.max(0, Number(spinCount) || 0);
  const countLabel = extraTag
    ? `${num} Spin - ${sanitizeFolderBracketPart(extraTag, '', 20)}`
    : `${num} Spin`;
  return `[${kwPart}][${provPart}][${kotaPart}][${countLabel}]`;
}

function summarizeSpinCountsByRegion(items = []) {
  const kabMap = new Map();
  let totalSpins = 0;

  for (const it of Array.isArray(items) ? items : []) {
    if (!it) continue;
    totalSpins++;
    const kabLabel = String(it.labelKotaKabupaten || it.kotaKabupaten || 'Kota/Kabupaten').trim();
    const wilayah = String(it.wilayah || '').trim();
    const jenis = String(it.jenisDaerah || '').trim();
    const kecName = String(it.kecamatan || 'Kecamatan').trim();
    const kabKey = `${wilayah}::${kabLabel}`;

    if (!kabMap.has(kabKey)) {
      kabMap.set(kabKey, {
        label: kabLabel,
        jenis,
        wilayah,
        spinCount: 0,
        kecMap: new Map()
      });
    }
    const kabEntry = kabMap.get(kabKey);
    kabEntry.spinCount++;
    kabEntry.kecMap.set(kecName, (kabEntry.kecMap.get(kecName) || 0) + 1);
  }

  let totalKecamatan = 0;
  const kabupatenList = [];
  for (const [, entry] of kabMap.entries()) {
    const kecamatanList = [];
    for (const [nama, spinCount] of entry.kecMap.entries()) {
      kecamatanList.push({ nama, spinCount });
      totalKecamatan++;
    }
    kabupatenList.push({
      label: entry.label,
      jenis: entry.jenis,
      wilayah: entry.wilayah,
      spinCount: entry.spinCount,
      kecamatanCount: kecamatanList.length,
      kecamatanList
    });
  }

  return {
    totalSpins,
    totalKabupaten: kabupatenList.length,
    totalKecamatan,
    kabupatenList
  };
}

function decodeHtmlEntitiesToUnicode(str = '') {
  return String(str || '')
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&nbsp;/gi, ' ')
    .replace(/&bull;/gi, '•')
    .replace(/&rarr;/gi, '→')
    .replace(/&larr;/gi, '←')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&le;/gi, '≤')
    .replace(/&ge;/gi, '≥')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&amp;/gi, '&');
}

function escapeXmlStrict(str = '') {
  return String(str || '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function stripHtmlToCleanText(html = '') {
  const withoutScripts = String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|h2|h3|h4|li|div|figure|figcaption|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '');
  return decodeHtmlEntitiesToUnicode(withoutScripts)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildWordRunXml(text, fmt = {}) {
  const cleanText = escapeXmlStrict(decodeHtmlEntitiesToUnicode(text));
  if (!cleanText) return '';
  const rPrParts = [];
  if (fmt.bold) rPrParts.push('<w:b/>');
  if (fmt.italic) rPrParts.push('<w:i/>');
  if (fmt.underline) rPrParts.push('<w:u w:val="single"/>');
  if (fmt.color) rPrParts.push(`<w:color w:val="${fmt.color}"/>`);
  if (fmt.sizeHalfPt) rPrParts.push(`<w:sz w:val="${fmt.sizeHalfPt}"/><w:szCs w:val="${fmt.sizeHalfPt}"/>`);
  const rPr = rPrParts.length ? `<w:rPr>${rPrParts.join('')}</w:rPr>` : '';
  return `<w:r>${rPr}<w:t xml:space="preserve">${cleanText}</w:t></w:r>`;
}

function parseInlineHtmlToWordRunsXml(inlineHtml = '', registerHyperlink = null, baseFmt = {}) {
  const html = String(inlineHtml || '');
  // Split out <a ...>...</a> first so hyperlinks become clickable <w:hyperlink> nodes
  const linkRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let lastIdx = 0;
  let match;
  const out = [];

  const renderFormattedChunk = (chunkHtml, extraFmt = {}) => {
    // Tokenize inline formatting tags <strong>, <b>, <em>, <i>, <u>
    const tokenRx = /<(\/?)(strong|b|em|i|u)\b[^>]*>/gi;
    let pos = 0;
    let m;
    const state = {
      bold: Boolean(baseFmt.bold || extraFmt.bold),
      italic: Boolean(baseFmt.italic || extraFmt.italic),
      underline: Boolean(baseFmt.underline || extraFmt.underline),
      color: extraFmt.color || baseFmt.color || '',
      sizeHalfPt: extraFmt.sizeHalfPt || baseFmt.sizeHalfPt || 0
    };
    const runs = [];
    while ((m = tokenRx.exec(chunkHtml)) !== null) {
      if (m.index > pos) {
        const plain = chunkHtml.slice(pos, m.index).replace(/<[^>]+>/g, '');
        runs.push(buildWordRunXml(plain, state));
      }
      const closing = m[1] === '/';
      const tag = m[2].toLowerCase();
      if (tag === 'strong' || tag === 'b') state.bold = !closing;
      else if (tag === 'em' || tag === 'i') state.italic = !closing;
      else if (tag === 'u') state.underline = !closing;
      pos = m.index + m[0].length;
    }
    if (pos < chunkHtml.length) {
      const tail = chunkHtml.slice(pos).replace(/<[^>]+>/g, '');
      runs.push(buildWordRunXml(tail, state));
    }
    return runs.join('');
  };

  while ((match = linkRegex.exec(html)) !== null) {
    if (match.index > lastIdx) {
      out.push(renderFormattedChunk(html.slice(lastIdx, match.index)));
    }
    const attrs = match[1] || '';
    const inner = match[2] || '';
    const hrefMatch = attrs.match(/\bhref=["']([^"']+)["']/i);
    const href = hrefMatch ? decodeHtmlEntitiesToUnicode(hrefMatch[1].trim()) : '';
    if (href && typeof registerHyperlink === 'function' && /^(https?:|mailto:|tel:)/i.test(href)) {
      const rId = registerHyperlink(href);
      const linkRuns = renderFormattedChunk(inner, { underline: true, color: '2563EB', bold: true });
      if (linkRuns) {
        out.push(`<w:hyperlink r:id="${rId}">${linkRuns}</w:hyperlink>`);
      }
    } else {
      out.push(renderFormattedChunk(inner, { underline: true, color: '2563EB' }));
    }
    lastIdx = match.index + match[0].length;
  }

  if (lastIdx < html.length) {
    out.push(renderFormattedChunk(html.slice(lastIdx)));
  }
  return out.join('');
}

function convertArticleToWordParagraphsXml(art = {}, registerHyperlink = null) {
  const paragraphs = [];
  const rawHtml = String(art.htmlContent || '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  // Metadata banner paragraph at top of each article
  const metaHeader = `[#${art.index || 1}] Daerah: Kec. ${art.kecamatan || '-'}, ${art.labelKotaKabupaten || art.kotaKabupaten || '-'} (${art.wilayah || '-'}) | Spin Kec #${art.kecSpinIndex || 1}/${art.kecSpinTotal || 1} | Keunikan: ${art.uniquenessPct ?? 100}% | Slug: /${art.slug || ''}`;
  paragraphs.push(
    `<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="CBD5E1"/></w:pBdr><w:spacing w:after="140"/></w:pPr>${buildWordRunXml(metaHeader, { sizeHalfPt: 18, color: '475569', italic: true })}</w:p>`
  );
  if (art.metaTitle || art.metaDescription) {
    const seoLine = `Meta Title: ${art.metaTitle || '-'} — Meta Desc: ${art.metaDescription || '-'}`;
    paragraphs.push(
      `<w:p><w:pPr><w:spacing w:after="180"/></w:pPr>${buildWordRunXml(seoLine, { sizeHalfPt: 18, color: '1E40AF' })}</w:p>`
    );
  }

  // Parse top-level & nested content blocks in reading order
  const blockRegex = /<(h1|h2|h3|li|figcaption|p)\b[^>]*>([\s\S]*?)<\/\1>|<div\b[^>]*class=["'][^"']*wa-cta-box[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi;
  let m;
  let blockCount = 0;

  while ((m = blockRegex.exec(rawHtml)) !== null) {
    blockCount++;
    if (m[3] !== undefined) {
      // WhatsApp CTA box
      const runs = parseInlineHtmlToWordRunsXml(m[3], registerHyperlink, { bold: true, color: '065F46' });
      if (runs) {
        paragraphs.push(
          `<w:p><w:pPr><w:shd w:val="clear" w:color="auto" w:fill="ECFDF5"/><w:spacing w:before="140" w:after="160"/></w:pPr>${runs}</w:p>`
        );
      }
      continue;
    }

    const tag = m[1].toLowerCase();
    const inner = m[2] || '';
    if (tag === 'h1') {
      const runs = parseInlineHtmlToWordRunsXml(inner, registerHyperlink, { bold: true, sizeHalfPt: 34, color: '0F172A' });
      if (runs) paragraphs.push(`<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:spacing w:before="200" w:after="160"/></w:pPr>${runs}</w:p>`);
    } else if (tag === 'h2') {
      const runs = parseInlineHtmlToWordRunsXml(inner, registerHyperlink, { bold: true, sizeHalfPt: 27, color: '1E3A8A' });
      if (runs) paragraphs.push(`<w:p><w:pPr><w:pStyle w:val="Heading2"/><w:spacing w:before="220" w:after="120"/></w:pPr>${runs}</w:p>`);
    } else if (tag === 'h3') {
      const runs = parseInlineHtmlToWordRunsXml(inner, registerHyperlink, { bold: true, sizeHalfPt: 24, color: '1E40AF' });
      if (runs) paragraphs.push(`<w:p><w:pPr><w:pStyle w:val="Heading3"/><w:spacing w:before="160" w:after="80"/></w:pPr>${runs}</w:p>`);
    } else if (tag === 'li') {
      const bulletRun = buildWordRunXml('• ', { bold: true });
      const runs = parseInlineHtmlToWordRunsXml(inner, registerHyperlink, { sizeHalfPt: 22 });
      if (runs) {
        paragraphs.push(
          `<w:p><w:pPr><w:ind w:left="420" w:hanging="240"/><w:spacing w:after="80"/></w:pPr>${bulletRun}${runs}</w:p>`
        );
      }
    } else if (tag === 'figcaption') {
      const runs = parseInlineHtmlToWordRunsXml(`📷 Gambar: ${inner}`, registerHyperlink, { italic: true, sizeHalfPt: 19, color: '475569' });
      if (runs) paragraphs.push(`<w:p><w:pPr><w:spacing w:before="60" w:after="140"/></w:pPr>${runs}</w:p>`);
    } else {
      const runs = parseInlineHtmlToWordRunsXml(inner, registerHyperlink, { sizeHalfPt: 22 });
      if (runs) paragraphs.push(`<w:p><w:pPr><w:spacing w:after="140" w:line="276" w:lineRule="auto"/></w:pPr>${runs}</w:p>`);
    }
  }

  if (blockCount === 0) {
    const plainLines = stripHtmlToCleanText(rawHtml).split('\n').filter(Boolean);
    plainLines.forEach((line) => {
      paragraphs.push(`<w:p><w:pPr><w:spacing w:after="140"/></w:pPr>${buildWordRunXml(line, { sizeHalfPt: 22 })}</w:p>`);
    });
  }

  return paragraphs.join('');
}

function clientBuildDocxUint8Array(articles = [], options = {}) {
  const list = Array.isArray(articles) ? articles : [articles];
  const folderTitle = String(options.folderName || 'Hasil Generate Artikel Spintax').trim();
  const rels = [
    `<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
  ];
  const linkMap = new Map();
  let linkSeq = 1;

  const registerHyperlink = (href) => {
    const cleanHref = String(href || '').trim();
    if (linkMap.has(cleanHref)) return linkMap.get(cleanHref);
    const rId = `rIdLink${linkSeq++}`;
    linkMap.set(cleanHref, rId);
    rels.push(
      `<Relationship Id="${rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${escapeXmlStrict(cleanHref)}" TargetMode="External"/>`
    );
    return rId;
  };

  const bodyParts = [];
  if (list.length > 1) {
    const summary = summarizeSpinCountsByRegion(list);
    bodyParts.push(
      `<w:p><w:pPr><w:pStyle w:val="Heading1"/><w:spacing w:after="120"/></w:pPr>${buildWordRunXml(`Dokumen Batch Spin: ${folderTitle}`, { bold: true, sizeHalfPt: 32, color: '0F172A' })}</w:p>`
    );
    bodyParts.push(
      `<w:p><w:pPr><w:spacing w:after="160"/></w:pPr>${buildWordRunXml(`Total: ${summary.totalSpins} Artikel Unik | ${summary.totalKabupaten} Kota/Kabupaten | ${summary.totalKecamatan} Kecamatan`, { bold: true, sizeHalfPt: 22, color: '1E40AF' })}</w:p>`
    );
    summary.kabupatenList.forEach((kb, idx) => {
      const kecInfo = kb.kecamatanList.map((kc) => `Kec. ${kc.nama} (${kc.spinCount}x)`).join(', ');
      bodyParts.push(
        `<w:p><w:pPr><w:spacing w:after="80"/></w:pPr>${buildWordRunXml(`${idx + 1}. ${kb.label} (${kb.spinCount}x Spin): ${kecInfo}`, { sizeHalfPt: 20, color: '334155' })}</w:p>`
      );
    });
    bodyParts.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
  }

  list.forEach((art, idx) => {
    bodyParts.push(convertArticleToWordParagraphsXml(art, registerHyperlink));
    if (idx < list.length - 1) {
      bodyParts.push(`<w:p><w:r><w:br w:type="page"/></w:r></w:p>`);
    }
  });

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${rels.join('\n  ')}
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults>
    <w:rPrDefault>
      <w:rPr>
        <w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/>
        <w:sz w:val="22"/>
        <w:szCs w:val="22"/>
        <w:color w:val="0F172A"/>
      </w:rPr>
    </w:rPrDefault>
  </w:docDefaults>
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="34"/><w:color w:val="0F172A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="27"/><w:color w:val="1E3A8A"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading3">
    <w:name w:val="heading 3"/>
    <w:basedOn w:val="Normal"/>
    <w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="1E40AF"/></w:rPr>
  </w:style>
</w:styles>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  return clientBuildZipUint8Array([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'word/document.xml', content: documentXml },
    { name: 'word/_rels/document.xml.rels', content: docRelsXml },
    { name: 'word/styles.xml', content: stylesXml }
  ]);
}

function clientDownloadDocx(filename, articles = [], options = {}) {
  const bytes = clientBuildDocxUint8Array(articles, options);
  const safeFile = String(filename || 'artikel.docx').endsWith('.docx') ? filename : `${filename}.docx`;
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFile;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 400);
}

function colIndexToExcelLetter(colIdx = 0) {
  let n = colIdx;
  let letters = '';
  while (n >= 0) {
    letters = String.fromCharCode((n % 26) + 65) + letters;
    n = Math.floor(n / 26) - 1;
  }
  return letters;
}

function buildWorksheetXmlFromRows(rows = [], colWidths = []) {
  const colsXml = colWidths.length
    ? `<cols>${colWidths
        .map((w, idx) => `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`)
        .join('')}</cols>`
    : '';

  const rowsXml = rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const isHeader = rIdx === 0;
      const styleIdx = isHeader ? 1 : 2;
      const cellsXml = (Array.isArray(row) ? row : [])
        .map((val, cIdx) => {
          const ref = `${colIndexToExcelLetter(cIdx)}${rowNum}`;
          if (typeof val === 'number' && Number.isFinite(val)) {
            return `<c r="${ref}" s="${styleIdx}" t="n"><v>${val}</v></c>`;
          }
          let s = val === null || val === undefined ? '' : String(val);
          // Excel max cell text length is 32,767 chars
          if (s.length > 32000) {
            s = `${s.slice(0, 31950)}\n...[dipotong agar sesuai batas sel Excel 32rb karakter]`;
          }
          return `<c r="${ref}" s="${styleIdx}" t="inlineStr"><is><t xml:space="preserve">${escapeXmlStrict(s)}</t></is></c>`;
        })
        .join('');
      const htAttr = isHeader ? ' ht="26" customHeight="1"' : '';
      return `<row r="${rowNum}"${htAttr}>${cellsXml}</row>`;
    })
    .join('');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
</worksheet>`;
}

function clientBuildArticlesXlsxUint8Array(articles = [], meta = {}) {
  const folderName = String(meta.folderName || '[Artikel][Indonesia][Semua Daerah][0 Spin]');
  const projectName = String(meta.projectName || 'LocalSpin Project');
  const keyword = String(meta.keyword || '');

  const sheet1Headers = [
    'No',
    'Folder Simpan',
    'Project',
    'Wilayah / Provinsi',
    'Jenis Daerah',
    'Kota / Kabupaten',
    'Spin Kab/Kota Ke',
    'Total Spin Kab/Kota',
    'Kecamatan',
    'Spin Kecamatan Ke',
    'Total Spin Kecamatan',
    'Judul Artikel (H1)',
    'Slug URL',
    'Meta Title SEO',
    'Meta Description SEO',
    'Keunikan (%)',
    'Overlap 4-Gram (%)',
    'Jumlah Kata',
    'Link CTA WhatsApp',
    'Judul Gambar Utama',
    'Teks Bersih Artikel',
    'Kode HTML Siap Upload'
  ];

  const sheet1Rows = [sheet1Headers];
  (Array.isArray(articles) ? articles : []).forEach((a, idx) => {
    const rawHtmlClean = String(a.htmlContent || '').replace(/data:image\/[^"'\s>]+/gi, '[embedded-image]');
    const plainArticle = stripHtmlToCleanText(rawHtmlClean);
    sheet1Rows.push([
      Number(a.index || idx + 1),
      folderName,
      projectName,
      a.wilayah || '',
      a.jenisDaerah || '',
      a.labelKotaKabupaten || a.kotaKabupaten || '',
      Number(a.kabSpinIndex || 1),
      Number(a.kabSpinTotal || 1),
      a.kecamatan || '',
      Number(a.kecSpinIndex || 1),
      Number(a.kecSpinTotal || 1),
      decodeHtmlEntitiesToUnicode(a.title || ''),
      a.slug || '',
      decodeHtmlEntitiesToUnicode(a.metaTitle || ''),
      decodeHtmlEntitiesToUnicode(a.metaDescription || ''),
      Number(a.uniquenessPct ?? 100),
      Number(a.maxOverlap4 ?? 0),
      Number(a.wordCount || 0),
      a.whatsappUrl || '',
      (a.assignedImages && a.assignedImages[0] && a.assignedImages[0].title) || '',
      plainArticle,
      rawHtmlClean
    ]);
  });

  const colWidths1 = [6, 42, 24, 18, 14, 22, 14, 16, 20, 15, 17, 38, 32, 36, 44, 14, 16, 13, 34, 30, 55, 55];
  const sheet1Xml = buildWorksheetXmlFromRows(sheet1Rows, colWidths1);

  // Sheet 2: Rekap Spin Kabupaten/Kota & Kecamatan
  const summary = summarizeSpinCountsByRegion(articles);
  const sheet2Rows = [
    ['Folder Simpan', 'Keyword Utama', 'Wilayah / Provinsi', 'Kota / Kabupaten', 'Total Spin Kab/Kota', 'Kecamatan', 'Jumlah Spin Kecamatan']
  ];
  summary.kabupatenList.forEach((kb) => {
    kb.kecamatanList.forEach((kc) => {
      sheet2Rows.push([
        folderName,
        keyword || projectName,
        kb.wilayah || '',
        kb.label || '',
        Number(kb.spinCount || 0),
        kc.nama || '',
        Number(kc.spinCount || 0)
      ]);
    });
  });
  const sheet2Xml = buildWorksheetXmlFromRows(sheet2Rows, [44, 32, 20, 24, 18, 24, 20]);

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Daftar Artikel Spin" sheetId="1" r:id="rId1"/>
    <sheet name="Rekap Spin Daerah" sheetId="2" r:id="rId2"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><color rgb="FF0F172A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
  </fonts>
  <fills count="3">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1E3A8A"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="2">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCBD5E1"/></left>
      <right style="thin"><color rgb="FFCBD5E1"/></right>
      <top style="thin"><color rgb="FFCBD5E1"/></top>
      <bottom style="thin"><color rgb="FFCBD5E1"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">
      <alignment vertical="center" wrapText="1"/>
    </xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">
      <alignment vertical="top" wrapText="1"/>
    </xf>
  </cellXfs>
</styleSheet>`;

  return clientBuildZipUint8Array([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheet1Xml },
    { name: 'xl/worksheets/sheet2.xml', content: sheet2Xml }
  ]);
}

function clientDownloadXlsx(filename, articles = [], meta = {}) {
  const bytes = clientBuildArticlesXlsxUint8Array(articles, meta);
  const safeFile = String(filename || 'artikel.xlsx').endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeFile;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 400);
}

function clientDownloadZip(zipFilename, files = []) {
  const zipBytes = clientBuildZipUint8Array(files);
  const blob = new Blob([zipBytes], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = zipFilename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 400);
}

function buildCleanCsvString(headers = [], rowsArray = []) {
  const escCell = (val) => {
    let s = Array.isArray(val) ? val.join(' | ') : val === null || val === undefined ? '' : String(val);
    s = s.replace(/\r?\n|\r/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^[=+\-@]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const headerLine = headers.map(escCell).join(',');
  const rowLines = rowsArray.map((r) => r.map(escCell).join(','));
  return '\uFEFF' + [headerLine, ...rowLines].join('\r\n');
}

function normalizeGscSiteEntry(rawSiteUrl, customSitemapUrl = '') {
  const raw = String(rawSiteUrl || '').trim();
  if (!raw) return null;
  let propertyUrl = raw;
  let publicBaseUrl = raw;

  if (raw.startsWith('sc-domain:')) {
    const dom = raw.slice('sc-domain:'.length).replace(/^https?:\/\//i, '').replace(/\/+$/, '');
    propertyUrl = `sc-domain:${dom}`;
    publicBaseUrl = `https://${dom}/`;
  } else {
    if (!/^https?:\/\//i.test(propertyUrl)) {
      propertyUrl = `https://${propertyUrl}`;
    }
    if (!propertyUrl.endsWith('/')) {
      propertyUrl += '/';
    }
    publicBaseUrl = propertyUrl;
  }

  let sitemapUrl = String(customSitemapUrl || '').trim();
  if (!sitemapUrl) {
    sitemapUrl = `${publicBaseUrl}sitemap.xml`;
  } else if (!/^https?:\/\//i.test(sitemapUrl)) {
    sitemapUrl = `${publicBaseUrl}${sitemapUrl.replace(/^\/+/, '')}`;
  }

  return {
    propertyUrl,
    publicBaseUrl,
    sitemapUrl
  };
}

// B2B Email Outreach Prompting Quiz & 5-Section Modular Builder
const EMAIL_PROMPT_SECTIONS_SPEC = [
  { id: 'e1_subject', num: '01', title: 'Subject Line Spintax (Subjek Email)', targetWords: 12, instruction: 'Buat subjek spintax B2B yang relevan, menyebut {{nama_usaha}} atau {{komoditas}}, bebas kata spam.' },
  { id: 'e2_greeting', num: '02', title: 'Personalized Greeting & Hook Pembuka', targetWords: 35, instruction: 'Sapaan profesional ke {{nama_usaha}} di {{kota_daerah}} dan alasan menghubungi.' },
  { id: 'e3_value', num: '03', title: 'Value Proposition & Spesifikasi Komoditas', targetWords: 60, instruction: 'Jelaskan keunggulan {{komoditas}}, kualitas/grade, kapasitas suplai, dan origin.' },
  { id: 'e4_proof', num: '04', title: 'Penawaran Sampel, Katalog & Bukti Kualitas', targetWords: 45, instruction: 'Tawarkan pengiriman sampel gratis/katalog spesifikasi untuk evaluasi tim buyer.' },
  { id: 'e5_cta', num: '05', title: 'Low-Friction CTA & Sign-Off Pengirim', targetWords: 30, instruction: 'Ajakan balasan ringan (jadwal call/kirim sampel) + penutup {{nama_pengirim}} ({{email_pengirim}}).' }
];

function buildEmailPromptFramework(cfg = {}) {
  const commodity = String(cfg.commodity || 'Indonesian Specialty Arabica Green Beans').trim();
  const targetMarket = String(cfg.targetMarket || 'Specialty Coffee Roasters & Buyers in Japan').trim();
  const usp = String(cfg.usp || 'Direct Trade, Cupping Score 86+, G1 Grade, 5 Tons/Month Capacity').trim();
  const goal = cfg.emailGoal || 'Sample & Direct Trade Offer';
  const tone = cfg.tone || 'Polite & Consultative B2B';
  const lang = cfg.language || 'English (International B2B)';
  const targetWords = Number(cfg.targetWords || 180);

  const structureLines = EMAIL_PROMPT_SECTIONS_SPEC.map(
    (s) => `[EMAIL ${s.num}] ${s.title} (~${s.targetWords} kata): ${s.instruction}`
  ).join('\n');

  const master = `ROLE:
Bertindak sebagai B2B Export Trade Specialist & Cold Email Copywriter.

INPUT CONFIGURATION:
- Komoditas / Produk: ${commodity}
- Target Penerima / Pasar: ${targetMarket}
- Keunggulan Utama (USP): ${usp}
- Tujuan Email (Intent): ${goal}
- Tone & Bahasa: ${tone} | Bahasa: ${lang}
- Target Panjang: ~${targetWords} kata

WAJIB IKUTI 5 BAGIAN DENGAN PENANDA [EMAIL 01] s/d [EMAIL 05] & FORMAT SPINTAX {opsi 1|opsi 2|opsi 3}:
${structureLines}

ATURAN VARIABEL & ANTI-SPAM:
- Gunakan variabel {{nama_usaha}}, {{kota_daerah}}, {{komoditas}}, {{nama_pengirim}}, dan {{email_pengirim}}.
- Hindari huruf kapital berlebih dan kata pemicu filter spam.`;

  return { master, spec: EMAIL_PROMPT_SECTIONS_SPEC };
}

function generateStructured5EmailParts(cfg = {}) {
  const commodity = String(cfg.commodity || 'Indonesian Specialty Arabica Green Beans').trim();
  const usp = String(cfg.usp || 'Cupping Score 86+, Direct Farm Traceability, and Consistent Moisture Control').trim();
  const isId = String(cfg.language || '').toLowerCase().includes('indonesia');

  if (isId) {
    return {
      e1_subject: `{Penawaran Kerjasama Suplai|Proposal Komoditas Ekspor|Katalog & Sampel Resmi} {{komoditas}} untuk {{nama_usaha}} ({{kota_daerah}})`,
      e2_greeting: `{Yth. Tim Purchasing & Manajemen|Halo Tim Buyer|Salam hangat untuk tim} {{nama_usaha}} di {{kota_daerah}},\n\n{Kami mengikuti perkembangan {{nama_usaha}} sebagai salah satu pelaku usaha terkemuka di {{kota_daerah}}.|Perkenalkan kami dari divisi perdagangan langsung untuk komoditas ${commodity}.}`,
      e3_value: `{Saat ini kami menyuplai|Kami menyediakan langsung dari sentra produksi} {{komoditas}} dengan keunggulan utama berupa ${usp}. {Seluruh batch melewati sortir mutu ketat agar konsisten untuk kebutuhan rutin bisnis Anda.|Kami menjamin ketertelusuran produk serta kestabilan pasokan bulanan.}`,
      e4_proof: `{Sebagai bahan evaluasi awal, kami sangat senang mengirimkan|Kami telah menyiapkan paket} {sampel produk gratis (200g–500g) beserta spesifikasi lengkap|katalog harga grosir terbaru dan lembar hasil uji mutu} langsung ke alamat {{nama_usaha}} di {{kota_daerah}}.`,
      e5_cta: `{Apakah kami boleh mengirimkan rincian spesifikasi dan sampel minggu ini?|Silakan balas email ini dengan alamat penerima sampel jika Anda berkenan memeriksa kualitas produk kami.}\n\nSalam hormat,\n{{nama_pengirim}} ({{email_pengirim}})`
    };
  }

  return {
    e1_subject: `{Direct Trade Sample Offer|Specialty Supply Inquiry|New Harvest Allocation}: {{komoditas}} for {{nama_usaha}} ({{kota_daerah}})`,
    e2_greeting: `{Dear Roasting & Green Buying Team at|Hello Sourcing Team at|Warm greetings to the team at} {{nama_usaha}} in {{kota_daerah}},\n\n{We have been admiring {{nama_usaha}}'s dedication to quality in {{kota_daerah}}.|I am reaching out from our direct-origin export desk specializing in ${commodity}.}`,
    e3_value: `{Our current harvest of|We are currently allocating} {{komoditas}} featuring ${usp}. {Each lot is carefully processed and vacuum-packed to preserve clarity and shelf stability for discerning buyers.|We offer flexible volume allocations from micro-lots to full container loads.}`,
    e4_proof: `{We would be honored to send a complimentary|To support your upcoming menu evaluation, we can dispatch a} {250g sample box along with full technical specs and pricing|roast profile sheet and green sample kit} directly to {{nama_usaha}} in {{kota_daerah}}.`,
    e5_cta: `{Would you be open to receiving our latest offer sheet or a sample pack this week?|Simply reply with your preferred shipping address if you would like to cup or test our current lots.}\n\nWarm regards,\n{{nama_pengirim}} ({{email_pengirim}})`
  };
}

function parseChatbotInto5EmailParts(rawText = '', fallbackCfg = {}) {
  const text = String(rawText || '').trim();
  if (!text) return generateStructured5EmailParts(fallbackCfg);
  const res = generateStructured5EmailParts(fallbackCfg);
  const rx = /\[EMAIL\s*0?([1-5])\][^\n]*\n([\s\S]*?)(?=\[EMAIL\s*0?[1-5]\]|$)/gi;
  let m;
  let hits = 0;
  while ((m = rx.exec(text)) !== null) {
    const idx = Number(m[1]) - 1;
    if (EMAIL_PROMPT_SECTIONS_SPEC[idx]) {
      res[EMAIL_PROMPT_SECTIONS_SPEC[idx].id] = m[2].trim();
      hits++;
    }
  }
  if (hits >= 2) return res;
  const paras = text.split(/\n\s*\n+/).map((p) => p.trim()).filter(Boolean);
  if (paras.length >= 2) {
    res.e1_subject = paras[0].replace(/^subject\s*:\s*/i, '');
    res.e2_greeting = paras[1] || res.e2_greeting;
    res.e3_value = paras[2] || res.e3_value;
    res.e4_proof = paras[3] || res.e4_proof;
    res.e5_cta = paras.slice(4).join('\n\n') || res.e5_cta;
  }
  return res;
}

/**
 * Advanced Spintax Image & File Renamer Engine (Google Images SEO)
 * Menghasilkan nama file unik berbasis nested spintax, geolokasi, dan numbering.
 */
function clientGenerateRenamedFileBatch({
  files = [],
  pattern = '{jual|jasa|harga|pusat}-{{keyword}}-{{kecamatan}}-{{kota}}-{{no_pad2}}',
  keyword = 'produk-unggulan',
  geoPool = [],
  startNumber = 1,
  stepNumber = 1,
  separator = '-',
  lowercase = true,
  deduplicate = true
} = {}) {
  const safeFiles = Array.isArray(files) ? files : [];
  const safeGeo = Array.isArray(geoPool) && geoPool.length > 0
    ? geoPool
    : [{ wilayah: 'Indonesia', kota: 'Jakarta', kecamatan: '' }];
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const yearStr = String(now.getFullYear());
  const usedNames = new Set();

  return safeFiles.map((fileItem, idx) => {
    const origName = String(fileItem.name || `file-${idx + 1}.jpg`).trim();
    const lastDot = origName.lastIndexOf('.');
    const baseOrig = lastDot > 0 ? origName.slice(0, lastDot) : origName;
    const ext = lastDot > 0 ? origName.slice(lastDot).toLowerCase() : '';

    const geo = safeGeo[idx % safeGeo.length] || {};
    const numVal = (Number(startNumber) || 1) + idx * (Number(stepNumber) || 1);
    const pad2 = String(numVal).padStart(2, '0');
    const pad3 = String(numVal).padStart(3, '0');
    const pad4 = String(numVal).padStart(4, '0');
    const randId = Math.random().toString(36).slice(2, 6);

    // 1. Resolve nested spintax
    let resolved = clientResolveSpintax(String(pattern || '{{keyword}}-{{no_pad2}}'));

    // 2. Replace variables
    const vars = {
      '{{keyword}}': keyword || 'produk',
      '{{topik}}': keyword || 'produk',
      '{{kota}}': geo.kota || geo.labelKotaKabupaten || '',
      '{{kota_kabupaten}}': geo.kota || geo.labelKotaKabupaten || '',
      '{{kecamatan}}': geo.kecamatan || '',
      '{{provinsi}}': geo.wilayah || '',
      '{{wilayah}}': geo.wilayah || '',
      '{{no}}': String(numVal),
      '{{no_pad2}}': pad2,
      '{{no_pad3}}': pad3,
      '{{no_pad4}}': pad4,
      '{{nama_asli}}': baseOrig,
      '{{tanggal}}': dateStr,
      '{{tahun}}': yearStr,
      '{{random_id}}': randId
    };

    Object.entries(vars).forEach(([token, val]) => {
      resolved = resolved.split(token).join(String(val || ''));
    });

    // 3. Slugify for Google Images SEO
    const sep = separator === '_' ? '_' : separator === '' ? '' : '-';
    let slug = resolved
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9\s_-]+/g, ' ')
      .trim()
      .replace(/[\s_-]+/g, sep);

    if (sep) {
      const escSep = sep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      slug = slug.replace(new RegExp(`^${escSep}+|${escSep}+$`, 'g'), '');
    }
    if (!slug) slug = `gambar-${pad2}`;
    if (lowercase) slug = slug.toLowerCase();

    let finalName = `${slug}${ext}`;
    if (deduplicate) {
      let counter = 2;
      while (usedNames.has(finalName.toLowerCase())) {
        finalName = `${slug}${sep || '-'}${counter}${ext}`;
        counter++;
      }
      usedNames.add(finalName.toLowerCase());
    }

    // Build Google Images Alt Text & Title recommendation
    const humanAlt = finalName
      .replace(ext, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase())
      .trim();

    return {
      index: idx + 1,
      originalName: origName,
      newName: finalName,
      ext,
      geoLabel: [geo.kecamatan ? `Kec. ${geo.kecamatan}` : '', geo.kota || geo.wilayah].filter(Boolean).join(', '),
      seoAltText: humanAlt,
      seoTitle: `${humanAlt} (${geo.kota || 'Indonesia'})`
    };
  });
}

window.LocalSpinClient = {
  MAX_IMAGES_PER_PROJECT,
  LOCALSPIN_REGIONS,
  DEFAULT_PROJECTS_STATE,
  SEO_PROMPT_SECTIONS_SPEC,
  EMAIL_PROMPT_SECTIONS_SPEC,
  buildKeywordResearchMiniPrompt,
  suggestLocalKeywordsAndEntities,
  parseKeywordResearchIntoChecklist,
  buildSeoPromptFramework,
  generateStructured9SectionsDraft,
  combine9SectionsToRawArticle,
  parseChatbotOutputInto9Sections,
  audit9SectionsAndArticle,
  buildEmailPromptFramework,
  generateStructured5EmailParts,
  parseChatbotInto5EmailParts,
  sanitizeFolderBracketPart,
  buildSpinSaveFolderName,
  summarizeSpinCountsByRegion,
  clientBuildZipUint8Array,
  clientDownloadZip,
  stripHtmlToCleanText,
  clientBuildDocxUint8Array,
  clientDownloadDocx,
  clientBuildArticlesXlsxUint8Array,
  clientDownloadXlsx,
  buildCleanCsvString,
  normalizeGscSiteEntry,
  initWorkspaceLayoutControls,
  initQuickGuideAndScrollTop,
  getStoredActiveWorkspaceId,
  setStoredActiveWorkspaceId,
  enforceAppSessionGuard,
  logoutAppSession,
  apiRequest,
  checkBackendHealth,
  clientCopyText,
  clientDownloadFile,
  clientGenerateSitemapXml,
  renderColorizedSpintaxHtml,
  bindSyntaxHighlightOverlay,
  clientDetectLanguage,
  clientAutoSpinRawArticle,
  clientCalculateSafeCapacity,
  clientRenderProjectImagesForArticle,
  clientBuildWhatsAppUrl,
  clientBuildMasterSpintax,
  clientResolveSpintax,
  clientInjectGeo,
  clientConvertArticleToHtml,
  clientBuildSeoMeta,
  clientCountPermutations,
  stripSectionMarkers,
  normalizeSmartHref,
  clientCompareArticles,
  clientGenerateRenamedFileBatch
};
