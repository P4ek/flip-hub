// Flip Hub offline: strona i biblioteki z pamięci, gdy nie ma zasięgu.
// Zapytania do Supabase idą zawsze do sieci; dane offline trzyma sama strona.
const WERSJA = "flip-hub-v1";
const PLIKI = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "icon.svg",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png"
];
// Biblioteki z CDN (wersjonowane) i fonty
const OBCE = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(WERSJA).then(c => c.addAll(PLIKI)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(klucze => Promise.all(klucze.filter(k => k !== WERSJA).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Własne pliki: najpierw sieć (świeża wersja po wdrożeniu), po 4 s albo bez sieci pamięć
async function najpierwSiec(zadanie) {
  const pamiec = await caches.open(WERSJA);
  try {
    const odpowiedz = await Promise.race([
      fetch(zadanie),
      new Promise((_, odrzuc) => setTimeout(() => odrzuc(new Error("timeout")), 4000))
    ]);
    if (odpowiedz.ok) pamiec.put(zadanie, odpowiedz.clone());
    return odpowiedz;
  } catch (blad) {
    const zapisana = await pamiec.match(zadanie, { ignoreSearch: true })
      || (zadanie.mode === "navigate" ? await pamiec.match("index.html") : undefined);
    if (zapisana) return zapisana;
    throw blad;
  }
}

// Obce pliki: od razu z pamięci, w tle odświeżane
async function zPamieci(zadanie) {
  const pamiec = await caches.open(WERSJA);
  const zapisana = await pamiec.match(zadanie);
  const zSieci = fetch(zadanie).then(odpowiedz => {
    // CSS fontów przychodzi bez CORS (opaque) i też musi trafić do pamięci
    if (odpowiedz.ok || odpowiedz.type === "opaque") pamiec.put(zadanie, odpowiedz.clone());
    return odpowiedz;
  });
  if (zapisana) {
    zSieci.catch(() => { });
    return zapisana;
  }
  return zSieci;
}

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin === self.location.origin) e.respondWith(najpierwSiec(e.request));
  else if (OBCE.includes(url.hostname)) e.respondWith(zPamieci(e.request));
});
