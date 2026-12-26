/* Sample media, queue, library and history for the prototype.
   Stage 08 replaces this file with real yt-dlp responses. */
window.VYWO_SAMPLES = (() => {
  const art = (stops, body) =>
    'data:image/svg+xml,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice">
      <linearGradient id="s" x2="0" y2="1">${stops
        .map(([at, c]) => `<stop offset="${at}" stop-color="${c}"/>`)
        .join('')}</linearGradient><rect width="320" height="180" fill="url(#s)"/>${body}</svg>`
    );

  const windows = (list) =>
    list.map(([x, y]) => `<path d="M${x} ${y}h2v2.5h-2z"/>`).join('');

  const scenes = {
    alps: art(
      [[0, '#3C5C9C'], [0.5, '#EFAE98'], [0.72, '#FCE3B9']],
      `<circle cx="256" cy="80" r="14" fill="#FFF7E2"/>
      <path d="M0 114l36-20 28 12 44-28 48 28 38-16 40 16 34-20 52 24v80H0z" fill="#A3AFD0"/>
      <path d="M132 156l100-92 24 25 17-11 70 78z" fill="#7F93C1"/>
      <path d="M132 156l100-92-9 44 11 19-15 29z" fill="#5A70A5"/>
      <path d="M232 64l18 19-6 9-8-6-10 9 1-14z" fill="#FFEBD4"/><path d="M232 64l-5 25-8 5-6-6-9 3z" fill="#BCC9E6"/>
      <path d="M-14 160L84 30l33 44 18-15 84 101z" fill="#6A80B3"/>
      <path d="M-14 160L84 30l-7 54 14 25-21 51z" fill="#42588C"/>
      <path d="M84 30l25 34-8 11-10-8-12 14 1-17z" fill="#FFF2DF"/><path d="M84 30l-4 34-9 12-8-9-14 9z" fill="#BFCCE8"/>
      <path d="M0 146q54-18 118-4t112-3 90 3v38H0z" fill="#2C4069"/>
      <path d="M0 180v-22l7-15 7 15 6-11 7 13 7-19 9 21 6-10 7 12 8-17 8 18 8-9 9 9 60-3 9-15 8 14 7-10 7 11 8-20 9 20 6-11 8 13 7-17 8 16 8-9 8 9 9-20 8 19 6-10 7 12 6-9 7 9 8-16 7 14 6-9 8 13 8-12V180z" fill="#17233F"/>`
    ),
    bogaz: art(
      [[0, '#0A1232'], [0.42, '#3B2C68'], [0.64, '#E0707C']],
      `<circle cx="52" cy="32" r="8" fill="#FFE8C6"/>
      <path d="M0 106q40-22 84-9t90 2 78-8 68 11v14H0z" fill="#2A2152"/>
      <path d="M0 114V92h8v-7h9v10h10V80h7v16h12v-6h8v24zM258 114V94h10V82h8v13h11V76h9v21h10v-8h14v25z" fill="#120F30"/>
      <g fill="#FFD48A">${windows([[3, 97], [11, 90], [20, 100], [30, 86], [30, 95], [40, 102], [50, 96], [262, 99], [270, 87], [281, 101], [290, 82], [290, 92], [301, 102], [311, 95]])}</g>
      <rect y="113" width="320" height="67" fill="#1A1642"/>
      <path d="M0 113h320v10q-80 8-160 2T0 124z" fill="#6B3F6E" opacity=".75"/>
      <path d="M96 114l-5 62h10zM224 114l-5 62h10z" fill="#FF9FA8" opacity=".35"/>
      <path d="M94 116V44h4v72zM222 116V44h4v72z" fill="#FFD9D6"/>
      <path d="M96 46q64 96 128 0M96 46L-6 98M224 46l102 52" fill="none" stroke="#FFB4B4" stroke-width="1.6"/>
      <path d="M110 64v36M124 78v22M138 87v13M152 92v8M168 92v8M182 87v13M196 78v22M210 64v36M80 55v45M62 64v36M44 73v27M26 82v18M240 55v45M258 64v36M276 73v27M294 82v18" stroke="#FFB4B4" stroke-width=".7" opacity=".75"/>
      <path d="M0 100h320v3.5H0z" fill="#FFE3CF"/>
      <path d="M118 138h34M176 146h26M134 158h20M40 142h28M252 152h34M60 166h40" stroke="#FFB9A6" stroke-width="1.4" opacity=".5"/>`
    ),
    kahve: art(
      [[0, '#EFDCC2'], [1, '#E3C7A3']],
      `<path d="M0 0h150L36 134H0z" fill="#F9EDD9"/>
      <path d="M0 134h320v46H0z" fill="#A9683F"/><path d="M0 134h320v5H0z" fill="#C98755"/>
      <ellipse cx="184" cy="162" rx="66" ry="7" fill="#7E4727"/>
      <path d="M132 106h66q-3 12 7 26t-6 28h-68q-16-14-6-28t7-26z" fill="#F6E7D5" opacity=".8"/>
      <path d="M123 136h84q3 14-8 24h-68q-11-10-8-24z" fill="#4A2213"/><path d="M170 136h37q3 14-8 24h-29z" fill="#35160B"/>
      <path d="M205 114q22 2 20 20t-20 16" fill="none" stroke="#F6E7D5" stroke-width="5"/>
      <path d="M124 100h82v7h-82z" fill="#D9CBBB"/>
      <path d="M108 52h114l-34 49h-46z" fill="#FFFDF8"/><path d="M165 52h57l-34 49h-23z" fill="#DDCFBE"/>
      <path d="M122 52l27 47M142 52l13 47M200 52l-19 47" stroke="#CDBCA8" stroke-width="1.5"/>
      <path d="M102 47h126v6H102z" fill="#F1E6D8"/>
      <path d="M-4 62q38 4 58-24 18-24 62-12l8 5-5 6q-40-8-54 14Q44 84-4 82z" fill="#2B2A31"/>
      <path d="M-4 62q38 4 58-24 18-24 62-12-38-4-54 20Q40 72-4 68z" fill="#5C5A66"/>
      <path d="M121 35q24 2 26 14" fill="none" stroke="#FFFFFF" stroke-width="3"/>
      <path d="M176 38q-8-9 0-17t0-15M194 36q-7-8 0-14t0-13" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".7"/>`
    ),
    piyano: art(
      [[0, '#1C1114'], [0.4, '#33191D']],
      `<path d="M0 0h320v58H0z" fill="#22161A"/><path d="M0 0h210L150 58H0z" fill="#3A2227"/>
      <path d="M0 58h320v5H0z" fill="#B8333C"/>
      <path d="M0 63h320v117H0z" fill="#F7F0E2"/>
      <path d="M0 63h320v9H0z" fill="#CDBFA9"/>
      <path d="M196 63h124v117H132z" fill="#D8CBB6"/>
      <path d="M32 63v117M64 63v117M96 63v117M128 63v117M160 63v117M192 63v117M224 63v117M256 63v117M288 63v117" stroke="#A99B86" stroke-width="1.5"/>
      <g fill="#141116">${[22, 54, 118, 150, 182, 246, 278].map((x) => `<path d="M${x} 63h20v70q0 4-4 4h-12q-4 0-4-4z"/>`).join('')}</g>
      <g fill="#4A434D">${[24, 56, 120, 152, 184, 248, 280].map((x) => `<path d="M${x} 63h5v62h-5z"/>`).join('')}</g>`
    ),
    kapadokya: art(
      [[0, '#5D74BD'], [0.45, '#F6A77C'], [0.75, '#FFE2AE']],
      `<circle cx="44" cy="106" r="16" fill="#FFF5DA"/>
      <path d="M0 134l28-10 40 8 50-14 64 12 56-10 82 14v46H0z" fill="#D88E6A"/>
      <path d="M0 180v-26q30-10 52-4l8-34q6-16 13 0l9 36 14 2 8-22q5-12 10 0l8 26 90 2 6-26q5-12 11 0l8 24 14-2 9-42q7-18 15 0l10 42q20 0 35 8v16z" fill="#A9583F"/>
      <path d="M60 116q6-16 13 0l9 36h-9l-6-34zM104 132q5-12 10 0l8 26h-9zM218 134q5-12 11 0l8 24h-9zM260 114q7-18 15 0l10 42h-11z" fill="#6E3430"/>
      <path d="M57 118q9-20 19 0zM257 117q10-22 21 0z" fill="#5A2A2B"/>
      <g><path d="M206 12c27 0 40 19 40 37 0 20-19 32-31 44h-18c-12-12-31-24-31-44 0-18 13-37 40-37z" fill="#E4483C"/>
      <path d="M206 12c14 0 18 19 18 37 0 20-7 32-13 44h-10c-6-12-13-24-13-44 0-18 4-37 18-37z" fill="#FFF0D8"/>
      <path d="M206 12c5 0 6 19 6 37 0 20-2 32-4 44h-4c-2-12-4-24-4-44 0-18 1-37 6-37z" fill="#E4483C"/>
      <path d="M206 12c27 0 40 19 40 37 0 20-19 32-31 44h-6c18-14 27-26 25-46-1-18-10-31-28-35z" fill="#8E1F2C" opacity=".35"/>
      <path d="M199 94l3 9h8l3-9M200 103h12v8h-12z" fill="#5A2A2B"/></g>
      <g><path d="M112 34c14 0 21 10 21 20 0 11-10 17-16 24h-10c-6-7-16-13-16-24 0-10 7-20 21-20z" fill="#3B4E9B"/>
      <path d="M112 34c7 0 9 10 9 20 0 11-3 17-6 24h-6c-3-7-6-13-6-24 0-10 2-20 9-20z" fill="#FFD37A"/><path d="M108 81h8v5h-8z" fill="#3A2230"/></g>
      <g><path d="M282 60c8 0 12 6 12 11 0 7-6 10-9 14h-6c-3-4-9-7-9-14 0-5 4-11 12-11z" fill="#2F7F86"/><path d="M279 87h6v3h-6z" fill="#3A2230"/></g>
      <path d="M158 88c5 0 8 4 8 8s-4 7-6 9h-4c-2-2-6-5-6-9s3-8 8-8z" fill="#C93F55"/>`
    ),
    orman: art(
      [[0, '#16393A'], [0.8, '#4E8270']],
      `<path d="M28 0h9v150h-9zM74 0h7v150h-7zM126 0h8v150h-8zM182 0h7v150h-7zM232 0h9v150h-9zM286 0h7v150h-7z" fill="#5C9380" opacity=".5"/>
      <path d="M48 0h13l3 152H45zM104 0h11l2 152h-15zM206 0h12l3 152h-17zM262 0h11l2 152h-15z" fill="#24514A"/>
      <path d="M0 138q80-14 160-4t160 0v46H0z" fill="#0F2B2B"/>
      <ellipse cx="164" cy="152" rx="84" ry="13" fill="#D98A35" opacity=".45"/>
      <path d="M104 152l54-68 66 68z" fill="#F5A63E"/><path d="M158 84l66 68h-40z" fill="#BE6C22"/>
      <path d="M158 84l-22 68h36z" fill="#FFE6A8"/><path d="M158 84l-4 68h18z" fill="#FFCF78"/>
      <path d="M158 84l-3-7M104 152l-14 6M224 152l14 6" stroke="#0A1F20" stroke-width="2"/>
      <path d="M-4 0h26l6 180H-4zM296 0h28v180h-34z" fill="#081A1C"/>
      <path d="M-4 0h9l5 180H-4z" fill="#123335"/>
      <path d="M60 8l-7 26M92 40l-7 26M140 14l-7 26M178 46l-6 22M206 10l-7 26M250 34l-7 26M276 78l-6 24M70 92l-6 22M236 96l-6 22M112 100l-5 18M190 108l-5 18M40 60l-6 22" stroke="#D7F0E6" stroke-width="1.2" opacity=".45" stroke-linecap="round"/>`
    ),
    podcast: art(
      [[0, '#F06A56'], [1, '#E5533F']],
      `<circle cx="160" cy="88" r="74" fill="#F78A74"/>
      <path d="M160 180h-52q8-22 52-22t52 22z" fill="#A8301F"/>
      <path d="M156 128h8v40h-8z" fill="#1F2138"/><path d="M126 164h68q6 0 6 6v3h-80v-3q0-6 6-6z" fill="#1F2138"/>
      <path d="M112 78v10a48 48 0 0 0 96 0V78" fill="none" stroke="#1F2138" stroke-width="7" stroke-linecap="round"/>
      <rect x="130" y="24" width="60" height="94" rx="30" fill="#2D3050"/>
      <path d="M160 24a30 30 0 0 1 30 30v34a30 30 0 0 1-30 30z" fill="#1F2138"/>
      <path d="M137 46h32M133 58h36M133 70h36" stroke="#6A6F9C" stroke-width="3" stroke-linecap="round"/>
      <path d="M130 82h60v8h-60z" fill="#FFD9C9"/>
      <path d="M84 62q-12 24 0 48M66 50q-20 36 0 72M236 62q12 24 0 48M254 50q20 36 0 72" fill="none" stroke="#FFE4DA" stroke-width="5" stroke-linecap="round"/>`
    ),
    deniz: art(
      [[0, '#2FC4C9'], [0.55, '#0E7F9C'], [1, '#07405F']],
      `<path d="M60 0h34L40 180H-30zM136 0h24l-6 180h-56zM210 0h32l68 180h-62z" fill="#E9FFFB" opacity=".13"/>
      <path d="M0 160q46-16 92-6t100 2 128-8v32H0z" fill="#0A5570"/>
      <path d="M22 168q-6-22 4-30 2 12 8 14-2-18 8-24 0 16 6 20 2-12 10-14-2 20-10 34zM270 166q-4-18 6-26 2 10 6 12 0-14 10-18-2 14 4 18 4-8 10-8-2 14-12 24z" fill="#F0705A"/>
      <path d="M0 172q70-14 150-4t170-4v16H0z" fill="#E9CE97"/>
      <g transform="translate(168 84) rotate(-14)">
      <path d="M34-14q34-30 58-26-8 26-42 42zM34 14q22 22 24 40-24-2-42-30zM-36-14q-16-16-34-18 6 18 24 28zM-36 14q-12 16-28 20 2-16 18-28z" fill="#3E7C58"/>
      <path d="M46-8q24-6 30 8t-30 10z" fill="#5B9B6E"/><circle cx="66" cy="-2" r="2.2" fill="#10312B"/>
      <ellipse rx="50" ry="31" fill="#24573F"/><ellipse cy="-4" rx="46" ry="26" fill="#7DB36F"/>
      <path d="M-16-18h30l12 14-12 16h-30l-12-16zM-28-4h-17M26-4h19M-16-18l-9-8M14-18l9-8M-16 12l-9 8M14 12l9 8" fill="none" stroke="#24573F" stroke-width="3.5"/></g>
      <g fill="#FFE28A"><path d="M52 58l10-4v8zM50 58a8 4 0 1 1-16 0 8 4 0 0 1 16 0zM76 76l10-4v8zM74 76a8 4 0 1 1-16 0 8 4 0 0 1 16 0zM40 86l8-3v6zM38 86a7 3.5 0 1 1-14 0 7 3.5 0 0 1 14 0z"/></g>
      <g fill="none" stroke="#E9FFFB" stroke-width="1.5" opacity=".8"><circle cx="262" cy="52" r="5"/><circle cx="272" cy="36" r="3.5"/><circle cx="258" cy="26" r="2.5"/></g>`
    ),
    tren: art(
      [[0, '#8FB4D6'], [0.6, '#F3E4DA']],
      `<path d="M0 98l42-34 30 20 46-44 52 42 34-20 44 30 38-22 34 24v60H0z" fill="#B4C6DA"/>
      <path d="M118 40l52 42-22-6-10 12-14-16zM42 64l30 20-16-3-8 8zM204 62l44 30-20-4-8 8z" fill="#FFFFFF"/>
      <path d="M0 116q80-16 160-6t160-4v74H0z" fill="#F7FAFD"/><path d="M0 116q80-16 160-6t160-4v9q-80-6-160 2T0 126z" fill="#D5E1EC"/>
      <path d="M30 122l9-30 9 30zM54 120l7-24 7 24zM262 114l10-34 10 34zM288 114l8-26 8 26z" fill="#2B4A5E"/>
      <path d="M30 122l9-30v30zM262 114l10-34v34z" fill="#46697E"/>
      <path d="M0 150h320v5H0z" fill="#6B7787"/><path d="M0 155h320v3H0z" fill="#C6D3DF"/>
      <path d="M-6 112h88v36H-6zM88 112h92v36H88z" fill="#C32A3A"/><path d="M186 112h78q22 2 34 24 4 12-6 12H186z" fill="#C32A3A"/>
      <path d="M-6 112h88v5H-6zM88 112h92v5H88zM186 112h78q8 1 14 5h-92z" fill="#D9505E"/>
      <path d="M-6 136h88v4H-6zM88 136h92v4H88zM186 136h112l1 4H186z" fill="#FFF3EA"/>
      <path d="M2 121h12v10H2zM20 121h12v10H20zM38 121h12v10H38zM56 121h12v10H56zM98 121h12v10H98zM116 121h12v10h-12zM134 121h12v10h-12zM152 121h12v10h-12zM196 121h12v10h-12zM214 121h12v10h-12z" fill="#FFE7A6"/>
      <path d="M256 119h10q12 3 18 13h-28z" fill="#23303F"/>
      <g fill="#2A3038"><circle cx="16" cy="149" r="4"/><circle cx="62" cy="149" r="4"/><circle cx="104" cy="149" r="4"/><circle cx="160" cy="149" r="4"/><circle cx="204" cy="149" r="4"/><circle cx="268" cy="149" r="4"/></g>
      <path d="M0 158h320v22H0z" fill="#EAF1F8"/><path d="M0 170q90-12 190-3t130-3v16H0z" fill="#FFFFFF"/>`
    ),
  };

  // sec: duration, max: highest video height (0 = audio only).
  const media = {
    alps: { title: 'Alpler’de bir sabah', by: 'Dağ Günlüğü', sec: 768, max: 2160 },
    bogaz: { title: 'Boğaz’da gece çekimi', by: 'Kıyı Stüdyosu', sec: 1450, max: 2160 },
    kahve: { title: 'V60 ile filtre kahve, baştan sona', by: 'Ağır Demleme', sec: 516, max: 1080 },
    piyano: { title: 'Odaklanmak için iki saat piyano', by: 'Sessiz Oda', sec: 7400, max: 1080 },
    kapadokya: { title: 'Kapadokya’da balon turu', by: 'Rota Defteri', sec: 1025, max: 1440 },
    orman: { title: 'Yağmurda tek başına kamp', by: 'Orman Evi', sec: 2482, max: 1080 },
    podcast: { title: 'Bölüm 42: Sesin tasarımı', by: 'Ara Ses', sec: 3374, max: 0 },
    deniz: { title: 'Kaş’ta tüplü dalış', by: 'Mavi Not', sec: 592, max: 2160 },
    tren: { title: 'Kışın Doğu Ekspresi', by: 'Raylar', sec: 2020, max: 720 },
  };
  for (const key in media) Object.assign(media[key], { key, art: scenes[key] });

  // Links with a scripted outcome. Any other valid link returns the first sample.
  const links = {
    'https://example.org/alpler': { media: 'alps' },
    'https://example.org/dogu-ekspresi': { media: 'tren' },
    'https://example.org/liste/evde-kahve': {
      media: 'kahve',
      list: { title: 'Evde kahve: tüm seri', count: 24, sec: 12360 },
    },
    'https://ses.example/bolum-42': { media: 'podcast' },
    'https://example.org/iletisim': { error: 'none' },
    'https://example.org/uyelere-ozel/dalis': { media: 'deniz', login: true },
    'https://example.org/kapadokya': { media: 'kapadokya', fail: { at: 0.45, kind: 'network' } },
  };

  const queue = [
    { media: 'alps', fmt: 'mp4', q: 1080, state: 'downloading', at: 0.76 },
    { media: 'bogaz', fmt: 'mp4', q: 2160, state: 'downloading', at: 0.31 },
    { media: 'kapadokya', fmt: 'mp4', q: 1440, state: 'failed', at: 0.64, error: 'network' },
    { media: 'kahve', fmt: 'mp4', q: 1080, state: 'waiting' },
    { media: 'piyano', fmt: 'mp3', q: 320, state: 'waiting' },
    { media: 'deniz', fmt: 'mp4', q: 2160, state: 'done' },
  ];

  // [media, format, quality, hours ago, missing on disk]
  const library = [
    ['deniz', 'mp4', 2160, 0.3],
    ['podcast', 'mp3', 192, 4.6],
    ['orman', 'mp4', 1080, 19.2],
    ['kahve', 'mp4', 720, 23.5],
    ['tren', 'mp4', 720, 68],
    ['piyano', 'wav', 1536, 76.4, true],
    ['kapadokya', 'mp4', 1080, 143],
  ];

  // Failed and cancelled attempts that never reached the library.
  const attempts = [
    ['kapadokya', 'mp4', 1440, 0.1, 'failed'],
    ['bogaz', 'mp4', 2160, 19.8, 'cancelled'],
    ['tren', 'mp4', 720, 68.2, 'failed'],
  ];

  // [minutes ago, text]
  const log = [
    [24, 'yt-dlp 2026.12.15 ve FFmpeg hazır'],
    [24, 'Yerel köprü açık: 127.0.0.1:47892'],
    [18, 'Tamamlandı: Kaş’ta tüplü dalış'],
    [7, 'Başlatıldı (MP4): Kapadokya’da balon turu'],
    [6, 'Hata: Unable to download video data: [WinError 10054]'],
    [2, 'Başlatıldı (MP4): Alpler’de bir sabah'],
    [2, 'Başlatıldı (MP4): Boğaz’da gece çekimi'],
  ];

  return {
    media,
    log,
    links,
    queue,
    library,
    attempts,
    folders: ['D:\\Videolar\\VYWO', 'D:\\Müzik', 'E:\\Kurgu\\Ham görüntü'],
    freeSpace: 412 * 1024 ** 3,
  };
})();
