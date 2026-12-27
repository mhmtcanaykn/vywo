/* Sample pages and scenarios for the browser extension prototype.
   Titles, artwork and durations come from Desktop_App/samples.js. This file adds
   what an extension would learn from a page. Nothing is fetched from a site. */
window.VYWO_EXT_DATA = (() => {
  const base = window.VYWO_SAMPLES.media;
  const HEIGHTS = [2160, 1440, 1080, 720, 480, 360];
  const upTo = (max) => HEIGHTS.filter((q) => q <= max);

  // formats: the qualities each format really has for that media, best first.
  // unknown: the page does not say how large the file is.
  // block: the media is visible, but may not be downloaded.
  const extra = {
    alps: { formats: { mp4: upTo(2160), webm: upTo(2160), mp3: [256, 192, 128], m4a: [256, 128] } },
    bogaz: { formats: { mp4: upTo(2160), webm: upTo(2160), mp3: [256, 192, 128], m4a: [256, 128] } },
    kahve: { formats: { mp4: upTo(1080), webm: upTo(1080), mp3: [192, 128], m4a: [128] } },
    kapadokya: { formats: { mp4: upTo(1080), webm: upTo(1440), mp3: [256, 192, 128], m4a: [256, 128] } },
    deniz: { formats: { mp4: upTo(2160), mp3: [192, 128], m4a: [192, 128] } },
    tren: { formats: { mp4: upTo(720), mp3: [128], m4a: [128] } },
    podcast: { formats: { mp3: [320, 256, 192, 128], m4a: [256, 128] } },
  };
  const media = {};
  for (const key in extra) media[key] = { ...base[key], ...extra[key] };
  media.yayin = { ...base.orman, key: 'yayin', title: 'Ormanda gece sesleri, kesintisiz kayıt', formats: { mp4: upTo(1080), mp3: [192, 128] }, unknown: true };
  media.uzun = {
    ...base.bogaz,
    key: 'uzun',
    title: 'Boğaz’da gün batımından gece yarısına kadar kesintisiz çekim: köprü ışıkları, vapur seferleri, kıyı mahalleleri ve şehrin sesi, 4K sürüm, yönetmenin notlarıyla birlikte',
    formats: extra.bogaz.formats,
  };
  media.film = { ...base.piyano, key: 'film', title: 'Son Perde: konser filmi', by: 'Sahne Arşivi', sec: 5520, formats: {}, block: 'protected' };

  // state: what the scan ends with. The same media can appear twice on a page.
  const pages = {
    single: { site: 'example.org', state: 'found', items: ['alps'] },
    many: { site: 'example.org', state: 'found', items: ['alps', 'kahve', 'kapadokya', 'podcast', 'alps', 'tren', 'yayin', 'film', 'kahve'] },
    none: { site: 'haber.example', state: 'none', items: [] },
    unsupported: { site: 'oyun.example', state: 'unsupported', items: [] },
    protected: { site: 'sinema.example', state: 'found', items: ['film'] },
    login: { site: 'uyelik.example', state: 'login', items: ['deniz'] },
    unknown: { site: 'example.org', state: 'found', items: ['yayin'] },
    long: { site: 'example.org', state: 'found', items: ['uzun'] },
  };

  // [media, format, quality, state, share already downloaded]
  const busy = [
    ['bogaz', 'mp4', 1080, 'downloading', 0.31],
    ['kahve', 'mp4', 1080, 'waiting'],
    ['deniz', 'mp4', 2160, 'done'],
  ];

  /* page: which sample page is open. jobs: what the desktop queue holds.
     world: what is wrong with the desktop. conn: the state shown at once.
     tab, narrow, prefs, view: how the preview shows it. act: a step that runs
     through the same functions the buttons use. */
  const scenarios = [
    { name: 'Tek medya algılandı' },
    { name: 'Çoklu medya algılandı', page: 'many' },
    { name: 'Medya bulunamadı', page: 'none' },
    { name: 'Medya taranıyor', act: 'scan' },
    { name: 'Desteklenmeyen içerik', page: 'unsupported' },
    { name: 'Korumalı içerik', page: 'protected' },
    { name: 'Oturum açılması gerekiyor', page: 'login' },
    { name: 'Masaüstü bağlı', jobs: busy },
    { name: 'Masaüstü kapalı', jobs: busy, world: { app: false }, conn: 'closed' },
    { name: 'Bağlantı kuruluyor', conn: 'connecting' },
    { name: 'Bağlantı kesildi', jobs: busy, conn: 'lost' },
    { name: 'Sürüm uyumsuzluğu', world: { protocol: false }, conn: 'mismatch' },
    { name: 'İndirme başladı', act: 'download' },
    { name: 'İndirme duraklatıldı', jobs: [['alps', 'mp4', 2160, 'paused', 0.42]], tab: 'downloads' },
    { name: 'İndirme tamamlandı', jobs: [['alps', 'mp4', 2160, 'done']], tab: 'downloads' },
    { name: 'İndirme başarısız', jobs: [['alps', 'mp4', 2160, 'failed', 0.64]], tab: 'downloads' },
    { name: 'Yinelenen indirme', jobs: [['alps', 'mp4', 1080, 'done']], act: 'ask' },
    { name: 'Bilinmeyen dosya boyutu', page: 'unknown' },
    { name: 'Çok uzun medya başlığı', page: 'long' },
    { name: 'Dar pencere', page: 'many', narrow: true },
    { name: 'Overlay devre dışı', overlayOff: true, view: 'overlay' },
    { name: 'Toplu indirme', page: 'many', act: 'selectAll' },
    { name: 'Boş indirme kuyruğu', tab: 'downloads' },
    { name: 'Yeniden bağlantı başarılı', jobs: busy, conn: 'lost', act: 'connect' },
  ];

  return { media, pages, scenarios };
})();
