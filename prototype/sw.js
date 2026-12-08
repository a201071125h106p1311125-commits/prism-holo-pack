const CACHE = 'prism-home-pwa-v288';
const CORE = [
  './',
  './index.html',
  './home.css',
  './home.js',
  './ro-auto-hunt.html',
  './firebase-config.public.js',
  './cloud-save.js',
  './manifest.webmanifest',
  '../assets/title-bg.png',
  '../assets/select-bg.jpg',
  '../assets/select-bg.mp4',
  '../assets/sprites/traveler-sprite-sheet.png',
  '../assets/sprites/lunadrakepriest-sprite-sheet.png',
  '../assets/sprites/midnightnecromancer-sprite-sheet.png',
  '../assets/sprites/batranger-sprite-sheet.png',
  '../assets/sprites/tideclockalchemist-sprite-sheet.png',
  '../assets/sprites/doomgiver-sprite-sheet.png',
  '../assets/sprites/silveredge-sprite-sheet.png',
  '../assets/sprites/knight-sprite-sheet.png',
  '../assets/sprites/rogue-sprite-sheet.png',
  '../assets/sprites/satsuki-sprite-sheet.png',
  '../assets/sprites/voidruler-sprite-sheet.png',
  '../assets/sprites/frostthundersaint-sprite-sheet.png',
  '../assets/sprites/waltzgunner-sprite-sheet.png',
  '../assets/sprites/malek-sprite-sheet.png',
  '../assets/sprites/earthwalker-sprite-sheet.png',
  '../assets/sprites/crimsonembercannon-sprite-sheet.png',
  '../assets/sprites/abyssqueen-sprite-sheet.png',
  '../assets/sprites/farmer-sprite-sheet.png',
  '../assets/sprites/miner-sprite-sheet.png',
  '../assets/sprites/lumberjack-sprite-sheet.png',
  '../assets/sprites/mimiprincess-sprite-sheet.png',
  '../assets/sprites/eclipseempress-sprite-sheet.png',
  '../assets/sprites/seniorblacksmith-sprite-sheet.png',
  '../assets/sprites/legendblacksmith-sprite-sheet.png',
  '../assets/sprites/herbalist-sprite-sheet.png',
  '../assets/sprites/elitefarmer-sprite-sheet.png',
  '../assets/sprites/seniorfarmer-sprite-sheet.png',
  '../assets/sprites/masterfarmer-sprite-sheet.png',
  '../assets/sprites/eliteminer-sprite-sheet.png',
  '../assets/sprites/seniorminer-sprite-sheet.png',
  '../assets/sprites/masterminer-sprite-sheet.png',
  '../assets/sprites/elitelumber-sprite-sheet.png',
  '../assets/sprites/gateguard-sprite-sheet.png',
  '../assets/sprites/foresthunter-sprite-sheet.png',
  '../assets/sprites/magicapprentice-sprite-sheet.png',
  '../assets/sprites/beastrider-sprite-sheet.png',
  '../assets/sprites/smith-sprite-sheet.png',
  '../assets/sprites/blacksmith-sprite-sheet.png',
  '../assets/sprites/advblacksmith-sprite-sheet.png',
  '../assets/sprites/advherbalist-sprite-sheet.png',
  '../assets/sprites/seniorherbalist-sprite-sheet.png',
  '../assets/sprites/seniorlumber-sprite-sheet.png',
  '../assets/sprites/masterlumber-sprite-sheet.png',
  '../assets/sprites/masterherbalist-sprite-sheet.png',
  '../assets/sprites/moss-titan-sprite-sheet.png',
  '../assets/sprites/abyss-dragon-sprite-sheet.png',
  '../assets/sprites/magma-tyrant-sprite-sheet.png',
  '../assets/enemies/bosses/moss-titan-reference.png',
  '../assets/enemies/bosses/abyss-dragon-reference.png',
  '../assets/enemies/bosses/magma-tyrant-reference.png',
  '../assets/sprites/summoner-stage2-sprite-sheet.png',
  '../assets/sprites/summoner-stage3-sprite-sheet.png',
  '../assets/sprites/knight-stage1-sprite-sheet.png',
  '../assets/sprites/knight-stage4-sprite-sheet.png',
  '../assets/sprites/beastrider-stage1-sprite-sheet.png',
  '../assets/sprites/beastrider-stage3-sprite-sheet.png',
  '../assets/sprites/glutton-tyrant-sprite-sheet.png',
  '../assets/icons/icon-192.png',
  '../assets/icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (!response || response.status !== 200 || response.type !== 'basic') return response;
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request, { ignoreSearch: true }))
  );
});
