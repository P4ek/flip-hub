// ==UserScript==
// @name         Łowca okazji OLX — Auto + Flip Hub
// @namespace    lowca.olx
// @version      7.5
// @description  Kolejka ofert OLX, przygotowywanie wiadomości, opcjonalne auto-wysyłanie, zapis rozmów we Flip Hub i wykrywanie odpowiedzi sprzedających
// @match        https://www.olx.pl/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      gdmynwywomsfjbgzvfjt.supabase.co
// @run-at       document-idle
// ==/UserScript==

(() => {
    "use strict";

    if (window.__LOWCA_OLX_V75__) return;
    window.__LOWCA_OLX_V75__ = true;

    const FORM_TIMEOUT_MS = 180000;
    const RETRY_DELAY_MS = 700;
    const SEND_DELAY_MS = 1500;
    const MAX_SENDS_PER_HOUR = 15;
    const MIN_SEND_INTERVAL_MS = 175000;
    const REPLY_SCAN_MIN_GAP_MS = 15000;

    const DATA_KEY = "lowca_v6_data";
    const QUEUE_KEY = "lowca_v6_queue";
    const DONE_KEY = "lowca_v6_done";
    const CURRENT_KEY = "lowca_v6_current";
    const AUTOSEND_KEY = "lowca_v7_autosend";
    const SENT_KEY = "lowca_v7_sent";
    const SENDLOG_KEY = "lowca_v7_sendlog";
    const AUTH_KEY = "lowca_flip_hub_auth";
    const SYNC_NOTE_KEY = "lowca_flip_hub_note";
    const COLLAPSED_KEY = "lowca_v7_collapsed";
    const MARK_SEEN_KEY = "lowca_v7_mark_seen";
    const PANEL_ID = "lowca-v73-panel";

    const FLIP_HUB_URL = "https://gdmynwywomsfjbgzvfjt.supabase.co";
    const FLIP_HUB_KEY =
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkbXlud3l3b21zZmpiZ3p2Zmp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4NzM0NDQsImV4cCI6MjEwODQ0OTQ0NH0.bvvctdix-DsWTOWCGYzGHzqr0zf3--mTaJa4KTxc4fg";

    const PRICES = {
        "iPhone 11": { "64 GB": 200, "128 GB": 200, "256 GB": 200 },
        "iPhone 11 Pro": { "64 GB": 200, "256 GB": 200, "512 GB": 316 },
        "iPhone 11 Pro Max": { "128 GB": 200, "256 GB": 200, "512 GB": 200 },
        "iPhone 12": { "64 GB": 200, "128 GB": 200, "256 GB": 200 },
        "iPhone 12 mini": { "64 GB": 200, "128 GB": 200, "256 GB": 200 },
        "iPhone 12 Pro": { "128 GB": 200, "256 GB": 200, "512 GB": 442 },
        "iPhone 12 Pro Max": { "128 GB": 233, "256 GB": 321, "512 GB": 462 },
        "iPhone 13": { "128 GB": 200, "256 GB": 276, "512 GB": 517 },
        "iPhone 13 mini": { "128 GB": 200, "256 GB": 217 },
        "iPhone 13 Pro": { "128 GB": 410, "256 GB": 438, "512 GB": 731, "1 TB": 700 },
        "iPhone 13 Pro Max": {
            "128 GB": 535, "256 GB": 692, "512 GB": 830, "1 TB": 1475
        },
        "iPhone 14": { "128 GB": 600, "256 GB": 581, "512 GB": 750 },
        "iPhone 14 Plus": { "128 GB": 490, "256 GB": 664 },
        "iPhone 14 Pro": {
            "128 GB": 885, "256 GB": 1100, "512 GB": 1266, "1 TB": 1310
        },
        "iPhone 14 Pro Max": {
            "128 GB": 957, "256 GB": 1024, "512 GB": 1327, "1 TB": 1500
        },
        "iPhone 15": { "128 GB": 930, "256 GB": 1125, "512 GB": 1288 },
        "iPhone 15 Plus": { "128 GB": 1009, "256 GB": 1219 },
        "iPhone 15 Pro": {
            "128 GB": 1400, "256 GB": 1627, "512 GB": 1812, "1 TB": 2182
        },
        "iPhone 15 Pro Max": { "256 GB": 1713, "512 GB": 1800, "1 TB": 2242 },
        "iPhone 16": { "128 GB": 1500, "256 GB": 1711 },
        "iPhone 16 Plus": { "128 GB": 1656, "256 GB": 1754 },
        "iPhone 16 Pro": {
            "128 GB": 2000, "256 GB": 2359, "512 GB": 2659, "1 TB": 3040
        },
        "iPhone 16 Pro Max": { "256 GB": 2480, "512 GB": 2707, "1 TB": 3287 },
        "iPhone 16e": { "128 GB": 838, "256 GB": 1225 },
        "iPhone 17": { "256 GB": 2513, "512 GB": 2850 },
        "iPhone 17 Pro": { "256 GB": 3576, "512 GB": 3898, "1 TB": 4644 },
        "iPhone 17 Pro Max": {
            "256 GB": 3714, "512 GB": 4269, "1 TB": 4833, "2 TB": 5450
        },
        "iPhone 17e": { "256 GB": 1649 },
        "iPhone Air": { "256 GB": 2177 },
        "iPhone SE (2nd generation)": { "64 GB": 200, "256 GB": 200 },
        "iPhone SE (3rd generation)": { "64 GB": 200 }
    };

    const MESSAGES = [
        "Dzień dobry, czy ogłoszenie jest nadal aktualne? Jeśli tak, to mogę zaproponować {cena} zł i jutro podjechać z gotówką, sfinalizować zakup. Czy taka kwota byłaby do zaakceptowania? 😊",
        "Cześć! Czy telefon jest jeszcze do wzięcia? Jeśli tak, chętnie kupię go za {cena} zł. Mogę podjechać jutro z gotówką i załatwić wszystko od ręki. Daj znać, czy taka cena by Ci pasowała 🙂",
        "Dzień dobry! Ogłoszenie dalej aktualne? Jestem zainteresowany zakupem i mogę zaproponować {cena} zł. Gotówka, odbiór osobisty jutro. Czy taka kwota Ci odpowiada? 😊",
        "Hej, dzień dobry! Czy telefon nadal dostępny? Jeśli tak, to proponuję {cena} zł, a jutro mogę podjechać z gotówką i sfinalizować zakup. Co Ty na to? 🙂",
        "Dzień dobry, jestem zainteresowany. Czy ogłoszenie jest jeszcze aktualne? Mogę dać {cena} zł i odebrać telefon jutro, płatność gotówką na miejscu. Czy taka oferta byłaby dla Ciebie w porządku? 😊",
        "Cześć, czy to ogłoszenie jest jeszcze aktualne? Jeśli tak, to mogę zaproponować {cena} zł i podjechać jutro z gotówką. Jeśli cena jest za niska, daj znać, może się dogadamy 🙂",
        "Dzień dobry! Chętnie kupię ten telefon. Czy jest jeszcze dostępny? Proponuję {cena} zł, gotówka, mogę być jutro. Czy taka kwota byłaby do przyjęcia? 😊"
    ];

    const NO_PRICE_MESSAGE =
        "Dzień dobry, czy ogłoszenie jest nadal aktualne? Jaka byłaby najniższa cena przy odbiorze jutro, gotówką na miejscu? 🙂";

    const BROKEN = [
        /na części/i,
        /uszkodzon/i,
        /zbity/i,
        /pęknięt/i,
        /nie działa/i,
        /atrapa/i,
        /na dawcę/i,
        /do naprawy/i,
        /niekompletn/i,
        /zalany/i
    ];

    const MONTHS = [
        "stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
        "lipca", "sierpnia", "września", "października", "listopada", "grudnia"
    ];

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    function read(key, fallback) {
        try {
            const value = GM_getValue(key, fallback);
            return value == null ? fallback : value;
        } catch (error) {
            console.error("[Łowca] Odczyt:", error);
            return fallback;
        }
    }

    function write(key, value) {
        try {
            GM_setValue(key, value);
        } catch (error) {
            console.error("[Łowca] Zapis:", error);
            setStatus("Nie udało się zapisać danych. Sprawdź Tampermonkey.");
        }
    }

    function normalizeLink(value) {
        try {
            const url = new URL(value, location.origin);
            url.search = "";
            url.hash = "";
            return url.href.replace(/\/$/, "");
        } catch {
            return value;
        }
    }

    function isBroken(text) {
        return BROKEN.some(pattern => pattern.test(text || ""));
    }

    // Pamięć z jednostką: „128 GB”, „128gb”, „128 G”, „1 TB”
    function parseMemory(text) {
        const match = (text || "").match(
            /(?<![\d.,])(64|128|256|512)\s*g(?:b|ig)?(?![a-z])|(?<![\d.,])(1|2)\s*tb(?![a-z])/i
        );
        if (!match) return null;
        return match[1] ? `${match[1]} GB` : `${match[2]} TB`;
    }

    // W tytule wystarczy sama liczba („iPhone 13 128”), byle nie cena ani procent
    function parseBareMemory(text) {
        const match = (text || "").match(
            /(?<![\d.,])(64|128|256|512)(?![\d.,]|\s*(?:zł|zl|pln|%))/i
        );
        return match ? `${match[1]} GB` : null;
    }

    function parseModel(text) {
        const t = (text || "").toLowerCase();

        if (/iphone\s*air\b/.test(t)) return "iPhone Air";

        if (/iphone\s*se\b/.test(t)) {
            if (/2022|3rd|3\.?\s*gen|\bse\s*3\b/.test(t)) return "iPhone SE (3rd generation)";
            if (/2020|2nd|2\.?\s*gen|\bse\s*2\b/.test(t)) return "iPhone SE (2nd generation)";
            return null;
        }

        // „iPhone 13pro”, „iphone13 pro max”, „iPhone 16e”
        const match = t.match(/iphone\s*(1[1-7])(?:\s*(e)(?![a-z]))?(?!\d)/);
        if (!match) return null;

        let model = `iPhone ${match[1]}${match[2] || ""}`;
        // Wariant szukamy tuż za numerem, żeby „AirPods Pro” dalej w opisie nie zmieniło modelu
        const after = t.slice(match.index + match[0].length, match.index + match[0].length + 16);
        if (/^\W*pro\s*max/.test(after)) model += " Pro Max";
        else if (/^\W*pro(?![a-z])/.test(after)) model += " Pro";
        else if (/^\W*plus(?![a-z])|^\s?\+(?!\s*\p{L})/u.test(after)) model += " Plus";
        else if (/^\W*mini(?![a-z])/.test(after)) model += " mini";
        // „iPhone 13+” to nie model Apple: zostaje sam numer
        if (!PRICES[model]) model = `iPhone ${match[1]}${match[2] || ""}`;
        return model;
    }

    function memorySize(memory) {
        const [value, unit] = memory.split(" ");
        return Number(value) * (unit === "TB" ? 1024 : 1);
    }

    function lowestMemory(model) {
        const options = Object.keys(PRICES[model] || {});
        return options.sort((a, b) => memorySize(a) - memorySize(b))[0] || null;
    }

    // Kolejność: tytuł, potem opis i parametry ogłoszenia, a gdy pamięci nie ma
    // nigdzie, najniższa pamięć tego modelu (najostrożniejsza cena).
    function parsePhone(title, details = "") {
        let model = parseModel(title);
        if (!model && details) model = parseModel(details);

        let memory = parseMemory(title) || parseBareMemory(title);
        let memorySource = memory ? "tytuł" : null;

        if (!memory && details) {
            memory = parseMemory(details);
            if (memory) memorySource = "opis";
        }

        if (!memory && model) {
            memory = lowestMemory(model);
            if (memory) memorySource = "najniższa";
        }

        const price = model && memory ? PRICES[model]?.[memory] ?? null : null;
        return { model, memory, memorySource, price };
    }

    // „1 250 zł”, „1 250,50 zł do negocjacji”; „Zamienię” i „Za darmo” to brak ceny
    function parsePrice(text) {
        const match = (text || "")
            .replace(/[\s ]/g, "")
            .match(/(\d+)(?:,\d+)?zł/i);
        return match ? Number(match[1]) : null;
    }

    function offerDetailsText() {
        const selectors = [
            '[data-cy="ad_description"]',
            '[data-testid="ad_description"]',
            '[data-testid="ad-parameters-container"]',
            '[data-testid="ad-parameters"]',
            '[data-cy="ad-parameters"]'
        ];
        return [...new Set(selectors.flatMap(s => [...document.querySelectorAll(s)]))]
            .map(element => element.innerText || element.textContent || "")
            .join("\n");
    }

    function offerPagePrice() {
        const element =
            document.querySelector('[data-testid="ad-price-container"]') ||
            document.querySelector('[data-cy="ad-price"]');
        return element ? parsePrice(element.innerText || element.textContent) : null;
    }

    function parseCardDate(text) {
        const t = (text || "").toLowerCase();

        let match = t.match(/(dzisiaj|wczoraj)\s*o\s*(\d{1,2}):(\d{2})/);
        if (match) {
            const date = new Date();
            if (match[1] === "wczoraj") date.setDate(date.getDate() - 1);
            date.setHours(Number(match[2]), Number(match[3]), 0, 0);
            return date.getTime();
        }

        match = t.match(
            new RegExp(`(\\d{1,2})\\s+(${MONTHS.join("|")})\\s+(\\d{4})`)
        );
        if (match) {
            return new Date(
                Number(match[3]),
                MONTHS.indexOf(match[2]),
                Number(match[1])
            ).getTime();
        }

        return 0;
    }

    // Elementy panelu; panel siedzi w Shadow DOM, więc document.getElementById ich nie widzi
    const ui = {};

    // ton: "ok", "blad" albo pusty (zwykła informacja)
    function setStatus(message, tone = "") {
        if (ui.status) {
            ui.status.textContent = message;
            ui.statusBox.dataset.ton = tone;
            ui.card.dataset.ton = tone;
        }
        console.log("[Łowca OLX]", message);
    }

    function updateCount() {
        const queue = read(QUEUE_KEY, []);
        if (ui.count) {
            ui.count.textContent =
                queue.length === 1 ? "1 w kolejce" : `${queue.length} w kolejce`;
        }
        updateAutoSendButton();
    }

    function isVisible(element) {
        if (!element || !element.getClientRects().length) return false;
        const style = getComputedStyle(element);
        return style.visibility !== "hidden" && style.display !== "none";
    }

    function collectVisible() {
        const cards = [...document.querySelectorAll('[data-cy="l-card"]')];
        const queue = read(QUEUE_KEY, []);
        const data = read(DATA_KEY, {});
        const done = new Set(read(DONE_KEY, []));
        const queued = new Set(queue);
        const newLinks = [];

        let added = 0;
        let skippedBroken = 0;

        for (const card of cards) {
            const anchor = card.querySelector('a[href*="/d/oferta/"]');
            const heading = card.querySelector("h4, h6");
            if (!anchor || !heading) continue;

            const link = normalizeLink(anchor.href);
            const title = heading.innerText.trim();
            const cardText = card.innerText || title;

            if (
                !link ||
                !title ||
                done.has(link) ||
                queued.has(link) ||
                data[link]
            ) {
                continue;
            }

            if (isBroken(cardText)) {
                done.add(link);
                skippedBroken++;
                continue;
            }

            const parsed = parsePhone(title);
            const priceElement = card.querySelector('[data-testid="ad-price"]');
            data[link] = {
                link,
                title,
                model: parsed.model,
                memory: parsed.memory,
                memorySource: parsed.memorySource,
                price: parsed.price,
                listingPrice: parsePrice(
                    priceElement ? priceElement.innerText : cardText
                ),
                date: parseCardDate(cardText)
            };

            newLinks.push(link);
            queued.add(link);
            added++;
        }

        newLinks.sort((a, b) => (data[b].date || 0) - (data[a].date || 0));
        queue.unshift(...newLinks);

        write(DATA_KEY, data);
        write(QUEUE_KEY, queue);
        write(DONE_KEY, [...done].slice(-3000));
        updateCount();
        setStatus(
            `Dodano ${added} ofert. Pominięto uszkodzonych: ${skippedBroken}. ` +
            `Kolejka: ${queue.length}.`
        );
    }

    function findOfferData() {
        const data = read(DATA_KEY, {});
        const currentLink = normalizeLink(location.href);
        if (data[currentLink]) return data[currentLink];

        const currentPath = new URL(currentLink).pathname.replace(/\/$/, "");
        for (const [link, item] of Object.entries(data)) {
            try {
                if (new URL(link).pathname.replace(/\/$/, "") === currentPath) {
                    return item;
                }
            } catch {
                // pomijamy
            }
        }
        return null;
    }

    function visibleOfferTitle() {
        const candidates = [
            document.querySelector("h1"),
            document.querySelector('[data-cy="ad_title"]'),
            document.querySelector('[data-testid*="ad-title" i]')
        ].filter(Boolean);

        for (const element of candidates) {
            const text = (element.innerText || element.textContent || "").trim();
            if (text && /iphone/i.test(text)) return text;
        }

        const title = (document.title || "").replace(/\s*[-|].*$/, "").trim();
        return /iphone/i.test(title) ? title : "";
    }

    function getCurrentItem() {
        const found = findOfferData();
        if (found) return found;

        const saved = read(CURRENT_KEY, null);
        if (
            saved &&
            normalizeLink(saved.link) === normalizeLink(location.href)
        ) {
            return saved;
        }

        const title = visibleOfferTitle();
        if (!title) return null;

        return { link: normalizeLink(location.href), title };
    }

    function enrichItem(item) {
        if (!item) {
            const title = visibleOfferTitle();
            if (!title) return null;
            item = { link: normalizeLink(location.href), title };
        }

        const title = item.title || visibleOfferTitle();
        const onOffer = /\/d\/oferta\//.test(location.pathname);
        // Na stronie oferty dochodzi opis i parametry; liczymy wszystko od nowa,
        // bo opis może podać pamięć, której nie było w tytule na liście wyników.
        const parsed = parsePhone(title, onOffer ? offerDetailsText() : "");
        const model = parsed.model || item.model || null;
        const memory = parsed.model ? parsed.memory : item.memory || null;

        return {
            ...item,
            link: item.link || normalizeLink(location.href),
            title: title || item.title || "",
            model,
            memory,
            memorySource: parsed.model ? parsed.memorySource : item.memorySource || null,
            price: (model && memory && PRICES[model]?.[memory]) ?? null,
            listingPrice: item.listingPrice ?? (onOffer ? offerPagePrice() : null)
        };
    }

    function openNextOffer() {
        const queue = read(QUEUE_KEY, []);
        const data = read(DATA_KEY, {});
        const sent = new Set(read(SENT_KEY, []));

        while (queue.length) {
            const link = normalizeLink(queue.shift());
            const item = data[link];
            if (!item || sent.has(link)) continue;

            write(QUEUE_KEY, queue);
            write(CURRENT_KEY, item);
            updateCount();
            setStatus(`Otwieram ofertę: ${item.title}`);
            location.href = item.link;
            return;
        }

        write(QUEUE_KEY, []);
        write(CURRENT_KEY, null);
        updateCount();
        setStatus("Kolejka pusta. Zbierz kolejne oferty na stronie wyników.");
    }

    // --- Flip Hub ---

    function flipHubRequest(method, path, { body, token, headers = {} } = {}) {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method,
                url: FLIP_HUB_URL + path,
                headers: {
                    apikey: FLIP_HUB_KEY,
                    "Content-Type": "application/json",
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    ...headers
                },
                data: body === undefined ? undefined : JSON.stringify(body),
                timeout: 15000,
                onload: response => {
                    let json = null;
                    try {
                        json = response.responseText
                            ? JSON.parse(response.responseText)
                            : null;
                    } catch {
                        // bez JSON
                    }
                    resolve({ status: response.status, json });
                },
                onerror: () => reject(new Error("brak połączenia z Flip Hub")),
                ontimeout: () => reject(new Error("Flip Hub nie odpowiada"))
            });
        });
    }

    function flipHubError(json, fallback) {
        return json?.error_description || json?.msg || json?.message || fallback;
    }

    function saveTokens(json) {
        write(AUTH_KEY, {
            access_token: json.access_token,
            refresh_token: json.refresh_token,
            expires_at:
                json.expires_at ||
                Math.floor(Date.now() / 1000) + (json.expires_in || 3600)
        });
    }

    async function flipHubLogin(email, password) {
        const { status, json } = await flipHubRequest(
            "POST",
            "/auth/v1/token?grant_type=password",
            { body: { email, password } }
        );
        if (status !== 200) {
            throw new Error(flipHubError(json, `błąd logowania (${status})`));
        }
        saveTokens(json);
    }

    async function flipHubToken(force = false) {
        const auth = read(AUTH_KEY, null);
        if (!auth) return null;
        if (!force && auth.expires_at * 1000 - 60000 > Date.now()) {
            return auth.access_token;
        }

        const { status, json } = await flipHubRequest(
            "POST",
            "/auth/v1/token?grant_type=refresh_token",
            { body: { refresh_token: auth.refresh_token } }
        );

        if (status === 400 || status === 401) {
            write(AUTH_KEY, null);
            renderFlipHub();
            throw new Error("sesja wygasła, kliknij „Połącz z Flip Hub”");
        }
        if (status !== 200) {
            throw new Error(flipHubError(json, `błąd odświeżania (${status})`));
        }

        saveTokens(json);
        return json.access_token;
    }

    // Zapytanie z tokenem; przy 401 jeden raz odświeża sesję i ponawia
    async function flipHubAuthed(method, path, options = {}) {
        const send = async force =>
            flipHubRequest(method, path, {
                ...options,
                token: await flipHubToken(force)
            });

        let response = await send(false);
        if (response.status === 401) response = await send(true);
        if (response.status >= 300) {
            throw new Error(
                flipHubError(response.json, `błąd Flip Hub (${response.status})`)
            );
        }
        return response.json;
    }

    async function saveConversation(item) {
        await flipHubAuthed("POST", "/rest/v1/rozmowy?on_conflict=user_id,link", {
            body: {
                link: normalizeLink(item.link),
                tytul: item.title || null,
                model: item.model || null,
                pamiec: item.memory || null,
                cena_proponowana: item.price ?? null,
                cena_ogloszenia: item.listingPrice ?? null
            },
            headers: { Prefer: "resolution=merge-duplicates,return=minimal" }
        });
    }

    async function recordConversation(item) {
        if (!read(AUTH_KEY, null)) {
            write(
                SYNC_NOTE_KEY,
                "Rozmowa nie zapisana: Łowca nie jest połączony z Flip Hub."
            );
            return "off";
        }

        setStatus("Zapisuję rozmowę we Flip Hub…");

        try {
            await saveConversation(enrichItem(item));
            write(
                SYNC_NOTE_KEY,
                `Ostatnia rozmowa zapisana (${item.title || "bez tytułu"}).`
            );
            return "ok";
        } catch (error) {
            console.error("[Łowca] Błąd zapisu rozmowy:", error);
            write(
                SYNC_NOTE_KEY,
                `Nie zapisano rozmowy: ${error?.message || error}.`
            );
            return "error";
        }
    }

    // --- Odpowiedzi sprzedających (strona wiadomości OLX) ---
    // Tylko czyta listę rozmów: nic nie klika, nie otwiera rozmów, niczego nie wysyła.

    function isMessagesPage() {
        return !!document.querySelector('[data-cy="buying-tab"]');
    }

    function isBuyingTabActive() {
        const tab = document.querySelector('[data-cy="buying-tab"]');
        return (
            !!tab &&
            (tab.getAttribute("data-testid") === "tab-active" ||
                !!tab.querySelector('[aria-pressed="true"]'))
        );
    }

    function titleKey(title) {
        return (title || "")
            .toLowerCase()
            .normalize("NFD")
            .replace(/\p{M}/gu, "")
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
    }

    function readConversationList() {
        const items = document.querySelectorAll(
            '[data-testid^="conversations-list-item-"]'
        );
        const conversations = [];

        for (const element of items) {
            const title = (
                element.querySelector('[data-testid="list-item-context-title"]')
                    ?.textContent || ""
            ).trim();
            const message = element.querySelector(
                '[data-testid="list-item-message-text"]'
            );
            if (!title || !message) continue;

            // OLX stawia ikonę „ptaszków” przed ostatnią wiadomością tylko wtedy,
            // gdy wysłaliśmy ją my; bez ikony ostatnie słowo ma sprzedający.
            const ticks = message.parentElement?.querySelector("svg") || null;
            const fromSeller = !ticks;

            const anchor =
                element.querySelector('a[href*="/d/oferta/"]') ||
                element.closest('a[href*="/d/oferta/"]');

            conversations.push({
                id: element
                    .getAttribute("data-testid")
                    .replace("conversations-list-item-", ""),
                title,
                key: titleKey(title),
                link: anchor ? normalizeLink(anchor.href) : null,
                fromSeller,
                seen: !fromSeller && isBlueIcon(ticks)
            });
        }

        return conversations;
    }

    // Szare ptaszki: dostarczone. Niebieskie: sprzedający odczytał.
    // Kształt ikony jest ten sam, OLX zmienia tylko kolor, więc czytamy kolor.
    function isBlueIcon(svg) {
        const colors = [svg, svg.querySelector("path")]
            .filter(Boolean)
            .flatMap(node => {
                const style = getComputedStyle(node);
                return [style.color, style.fill];
            });

        return colors.some(color => {
            const match = (color || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (!match) return false;
            const [r, g, b] = match.slice(1).map(Number);
            return b >= 140 && b - r >= 60 && b - g >= 25;
        });
    }

    function matchConversations(conversations, rows) {
        const byLink = new Map();
        const byTitle = new Map();
        for (const row of rows) {
            byLink.set(normalizeLink(row.link), row);
            const key = titleKey(row.tytul);
            if (!key) continue;
            if (!byTitle.has(key)) byTitle.set(key, []);
            byTitle.get(key).push(row);
        }

        const titleCount = new Map();
        for (const conversation of conversations) {
            titleCount.set(
                conversation.key,
                (titleCount.get(conversation.key) || 0) + 1
            );
        }

        const result = { matched: 0, ambiguous: [], toReply: [], toSeen: [] };
        const markSeen = read(MARK_SEEN_KEY, true);

        for (const conversation of conversations) {
            let row = conversation.link ? byLink.get(conversation.link) : null;

            if (!row) {
                const candidates = byTitle.get(conversation.key) || [];
                if (!candidates.length) continue;
                // Ten sam tytuł w kilku ogłoszeniach: nie zgadujemy, które to
                if (candidates.length > 1 || titleCount.get(conversation.key) > 1) {
                    result.ambiguous.push(conversation.title);
                    continue;
                }
                row = candidates[0];
            }

            result.matched++;
            if (
                conversation.fromSeller &&
                (row.status === "wyslano" || row.status === "odczytal")
            ) {
                result.toReply.push(row);
            } else if (markSeen && conversation.seen && row.status === "wyslano") {
                result.toSeen.push(row);
            }
        }

        result.ambiguous = [...new Set(result.ambiguous)];
        return result;
    }

    async function setConversationStatus(rows, from, to) {
        if (!rows.length) return [];
        const ids = rows.map(row => row.id).join(",");
        return (
            (await flipHubAuthed(
                "PATCH",
                `/rest/v1/rozmowy?id=in.(${ids})&status=in.(${from.join(",")})&select=id,tytul`,
                {
                    body: { status: to },
                    headers: { Prefer: "return=representation" }
                }
            )) || []
        );
    }

    let scanningReplies = false;
    let lastReplySignature = "";
    let lastReplyScan = 0;
    let replyTimer = null;

    async function scanReplies(force = false) {
        if (!isMessagesPage()) return;

        if (!isBuyingTabActive()) {
            renderReplies({
                note: "Przełącz OLX na zakładkę „Kupuję”, żeby sprawdzić odpowiedzi."
            });
            return;
        }

        const conversations = readConversationList();
        if (!conversations.length) {
            renderReplies({ note: "Lista rozmów jeszcze się nie wczytała." });
            return;
        }

        const signature = conversations
            .map(c => `${c.id}:${c.fromSeller ? 1 : 0}${c.seen ? 1 : 0}`)
            .join("|");
        if (!force && signature === lastReplySignature) return;

        if (!read(AUTH_KEY, null)) {
            renderReplies({
                note: "Połącz Łowcę z Flip Hub, żeby oznaczać rozmowy, w których sprzedający odpisał."
            });
            return;
        }

        if (scanningReplies) return;

        const wait = lastReplyScan + REPLY_SCAN_MIN_GAP_MS - Date.now();
        if (!force && wait > 0) {
            clearTimeout(replyTimer);
            replyTimer = setTimeout(() => scanReplies(), wait);
            return;
        }

        scanningReplies = true;
        lastReplyScan = Date.now();
        renderReplies({ busy: true, total: conversations.length });

        try {
            const rows = await flipHubAuthed(
                "GET",
                "/rest/v1/rozmowy?select=id,link,tytul,status"
            );
            const result = matchConversations(conversations, rows || []);

            const replied = await setConversationStatus(
                result.toReply,
                ["wyslano", "odczytal"],
                "odpisal"
            );

            let seen = [];
            let seenError = "";
            try {
                seen = await setConversationStatus(result.toSeen, ["wyslano"], "odczytal");
            } catch (error) {
                // Np. baza bez statusu „odczytal”: odpowiedzi i tak zostały zapisane
                seenError = `Nie oznaczono odczytanych: ${error?.message || error}`;
            }

            lastReplySignature = signature;
            renderReplies({
                total: conversations.length,
                matched: result.matched,
                replied,
                seen,
                seenError,
                ambiguous: result.ambiguous
            });

            if (replied.length) {
                setStatus(
                    replied.length === 1
                        ? "Sprzedający odpisał w 1 rozmowie. Status we Flip Hub: Odpisał."
                        : `Sprzedający odpisali w ${replied.length} rozmowach. Status we Flip Hub: Odpisał.`,
                    "ok"
                );
            } else if (seen.length) {
                setStatus(
                    seen.length === 1
                        ? "1 sprzedający odczytał wiadomość, ale nie odpisał. Status: Odczytał."
                        : `${seen.length} sprzedających odczytało wiadomość, ale nie odpisało. Status: Odczytał.`
                );
            }
        } catch (error) {
            console.error("[Łowca] Błąd sprawdzania odpowiedzi:", error);
            renderReplies({
                error: `Nie udało się sprawdzić odpowiedzi: ${error?.message || error}`
            });
        } finally {
            scanningReplies = false;
        }
    }

    function renderReplies(state) {
        const box = ui.replies;
        if (!box) return;
        box.textContent = "";

        if (state.note || state.error) {
            box.appendChild(
                el("p", state.error ? "notka blad" : "notka", state.note || state.error)
            );
            return;
        }

        if (state.busy) {
            box.appendChild(el("p", "notka", `Czytam ${state.total} rozmów z listy…`));
            return;
        }

        const stats = el("div", "liczby");
        const stat = (value, label, tone) => {
            const cell = el("div", `liczba${value ? ` ${tone}` : ""}`);
            cell.append(el("strong", "", String(value)), el("span", "", label));
            stats.appendChild(cell);
        };
        stat(state.matched, "we Flip Hub", "");
        stat(state.replied.length, "odpisało", "zielona");
        stat(state.seen.length, "odczytało", "niebieska");
        box.appendChild(stats);

        const list = (rows, className) => {
            if (!rows.length) return;
            const ul = el("ul", `tytuly ${className}`);
            for (const row of rows) {
                ul.appendChild(el("li", "", row.tytul || "Rozmowa bez tytułu"));
            }
            box.appendChild(ul);
        };
        list(state.replied, "zielona");
        list(state.seen, "niebieska");

        box.appendChild(
            el(
                "p",
                "notka",
                `Przeczytano ${state.total} rozmów z listy. Liczby pokazują zmiany z tego sprawdzenia.`
            )
        );

        if (state.seenError) box.appendChild(el("p", "notka blad", state.seenError));

        if (state.ambiguous.length) {
            box.appendChild(
                el(
                    "p",
                    "notka",
                    `Pominięte, bo ten sam tytuł ma kilka ogłoszeń: ${state.ambiguous.join(", ")}.`
                )
            );
        }
    }

    function updateSeenSwitch() {
        if (!ui.seenSwitch) return;
        ui.seenSwitch.setAttribute("aria-checked", String(!!read(MARK_SEEN_KEY, true)));
    }

    function toggleMarkSeen() {
        const enabled = !read(MARK_SEEN_KEY, true);
        write(MARK_SEEN_KEY, enabled);
        updateSeenSwitch();
        setStatus(
            enabled
                ? "Łowca oznaczy jako Odczytał rozmowy z niebieskimi ptaszkami bez odpowiedzi."
                : "Odczytane bez odpowiedzi zostają jako Wysłano."
        );
        if (enabled) scanReplies(true);
    }

    function renderFlipHub() {
        const box = ui.flipHub;
        if (!box) return;

        box.textContent = "";
        const connected = !!read(AUTH_KEY, null);

        const row = el("div", "fliphub-wiersz");
        const label = el("span", `fliphub-stan${connected ? " polaczony" : ""}`);
        label.append(
            el("i", "kropka"),
            el("span", "", connected ? "Flip Hub połączony" : "Flip Hub niepołączony")
        );
        row.appendChild(label);

        if (connected) {
            row.appendChild(
                makeButton("Rozłącz", "cichy maly", () => {
                    write(AUTH_KEY, null);
                    write(SYNC_NOTE_KEY, "");
                    renderFlipHub();
                })
            );
        } else {
            row.appendChild(makeButton("Połącz", "maly", showLoginForm));
        }
        box.appendChild(row);

        const note = read(SYNC_NOTE_KEY, "");
        if (note) box.appendChild(el("p", "notka", note));
    }

    function showLoginForm() {
        const box = ui.flipHub;
        if (!box || box.querySelector("form")) return;

        const form = el("form", "logowanie");

        const email = el("input");
        Object.assign(email, {
            type: "email",
            placeholder: "E-mail z Flip Hub",
            required: true,
            autocomplete: "email"
        });

        const password = el("input");
        Object.assign(password, {
            type: "password",
            placeholder: "Hasło",
            required: true,
            autocomplete: "current-password"
        });

        const submit = el("button", "btn glowny", "Zaloguj");
        submit.type = "submit";

        form.append(email, password, submit);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            event.stopPropagation();
            submit.disabled = true;
            setStatus("Łączę z Flip Hub…");

            try {
                await flipHubLogin(email.value.trim(), password.value);
                write(SYNC_NOTE_KEY, "");
                setStatus(
                    "Połączono z Flip Hub. Wysłane rozmowy będą tam zapisywane.",
                    "ok"
                );
                renderFlipHub();
                scanReplies(true);
            } catch (error) {
                setStatus(
                    `Nie udało się połączyć z Flip Hub: ${error?.message || error}`,
                    "blad"
                );
                submit.disabled = false;
            }
        });

        box.appendChild(form);
        email.focus();
    }

    // --- Formularz wiadomości ---

    function findMessageField() {
        const selectors = [
            'textarea[placeholder="Napisz wiadomość..."]',
            'textarea[placeholder*="wiadomość" i]',
            'textarea[placeholder*="wiadomosc" i]',
            'textarea[aria-label*="wiadomość" i]',
            'textarea[aria-label*="wiadomosc" i]',
            'textarea[data-testid*="message" i]',
            'textarea[name*="message" i]',
            'textarea',
            '[contenteditable="true"][role="textbox"]',
            '[contenteditable="true"]',
            'input[placeholder*="wiadomość" i]',
            'input[placeholder*="wiadomosc" i]'
        ];

        const fields = [];
        for (const selector of selectors) {
            try {
                fields.push(...document.querySelectorAll(selector));
            } catch {
                // pomijamy
            }
        }

        return (
            [...new Set(fields)].find(field => {
                if (!isVisible(field) || field.disabled || field.readOnly) return false;
                if (field.closest(`#${PANEL_ID}`)) return false;

                const hint = `${field.getAttribute("placeholder") || ""} ${field.getAttribute("aria-label") || ""
                    } ${field.getAttribute("name") || ""} ${field.getAttribute("data-testid") || ""
                    }`.toLowerCase();

                const isTextArea = field.tagName === "TEXTAREA";
                const isEditable = field.getAttribute("contenteditable") === "true";

                return (
                    isTextArea ||
                    isEditable ||
                    /wiadomo|message|chat/.test(hint)
                );
            }) || null
        );
    }

    function findContactButton() {
        const buttons = [
            ...document.querySelectorAll(
                'button[data-cy="ad-contact-message-button"],' +
                'button[data-testid="ad-contact-message-button"]'
            )
        ];
        return (
            buttons.find(
                button =>
                    isVisible(button) &&
                    !button.disabled &&
                    button.getAttribute("aria-disabled") !== "true"
            ) || null
        );
    }

    function findSendButton() {
        const field = findMessageField();
        if (!field) return null;

        const scopes = [];
        const form = field.closest("form");
        if (form) scopes.push(form);

        let node = field.parentElement;
        for (let i = 0; i < 6 && node; i++) {
            if (!scopes.includes(node)) scopes.push(node);
            node = node.parentElement;
        }
        scopes.push(document.body);

        const scored = [];

        for (const scope of scopes) {
            const candidates = [
                ...scope.querySelectorAll(
                    'button, [role="button"], input[type="submit"], a[role="button"]'
                )
            ];

            for (const button of candidates) {
                if (!isVisible(button) || button.disabled) continue;
                if (button.getAttribute("aria-disabled") === "true") continue;
                if (button.closest(`#${PANEL_ID}`)) continue;

                const text = (
                    button.innerText ||
                    button.textContent ||
                    ""
                )
                    .trim()
                    .toLowerCase()
                    .replace(/\s+/g, " ");

                const label = [
                    button.getAttribute("aria-label"),
                    button.getAttribute("title"),
                    button.getAttribute("data-testid"),
                    button.getAttribute("data-cy"),
                    button.getAttribute("name"),
                    button.className
                ]
                    .filter(Boolean)
                    .join(" ")
                    .toLowerCase();

                let score = 0;

                if (
                    /^(wyślij|wyslij|wyślij wiadomość|wyslij wiadomosc|send|send message)$/.test(
                        text
                    )
                ) {
                    score += 100;
                } else if (/wyślij|wyslij/.test(text) && text.length < 40) {
                    score += 80;
                } else if (/\bsend\b/.test(text) && text.length < 40) {
                    score += 70;
                }

                if (/wyślij|wyslij|send.?message|submit.?message/.test(label)) {
                    score += 50;
                }

                const hasSendIcon =
                    !!button.querySelector(
                        'svg path[d*="m2 3"], svg path[d*="M2 3"], svg[aria-label*="wyślij" i], svg[aria-label*="send" i]'
                    ) ||
                    /send|wyślij|wyslij/.test(
                        button.querySelector("svg")?.getAttribute("aria-label") || ""
                    );
                if (hasSendIcon) score += 40;

                try {
                    const fr = field.getBoundingClientRect();
                    const br = button.getBoundingClientRect();
                    const dist = Math.hypot(fr.right - br.left, fr.bottom - br.top);
                    if (dist < 120) score += 30;
                    else if (dist < 280) score += 15;
                } catch {
                    // ignore
                }

                if (
                    /zamknij|anuluj|cancel|close|wstecz|back|usuń|delete|dołącz|załącz/.test(
                        text
                    )
                ) {
                    score -= 100;
                }

                if (score >= 50) {
                    scored.push({ button, score, text, label });
                }
            }

            if (scored.length) break;
        }

        if (!scored.length) {
            console.warn("[Łowca] Brak kandydata na przycisk Wyślij");
            return null;
        }

        scored.sort((a, b) => b.score - a.score);
        console.log(
            "[Łowca] Kandydaci Wyślij:",
            scored.slice(0, 5).map(s => ({ score: s.score, text: s.text }))
        );
        return scored[0].button;
    }

    function setFieldValue(field, text) {
        field.focus();
        if (field.getAttribute("contenteditable") === "true") {
            field.textContent = text;
            field.dispatchEvent(
                new InputEvent("input", {
                    bubbles: true,
                    inputType: "insertText",
                    data: text
                })
            );
            field.dispatchEvent(new Event("change", { bubbles: true }));
            return;
        }

        const prototype =
            field instanceof HTMLTextAreaElement
                ? HTMLTextAreaElement.prototype
                : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
        if (setter) setter.call(field, text);
        else field.value = text;

        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
    }

    function canSendNow(link) {
        const log = read(SENDLOG_KEY, []);
        const now = Date.now();
        const recent = log.filter(time => now - time < 60 * 60 * 1000);
        write(SENDLOG_KEY, recent);

        if (recent.length >= MAX_SENDS_PER_HOUR) {
            setStatus(
                `Limit bezpieczeństwa: maksymalnie ${MAX_SENDS_PER_HOUR} wysyłek na godzinę.`
            );
            return false;
        }

        const last = recent.length ? recent[recent.length - 1] : 0;
        if (last && now - last < MIN_SEND_INTERVAL_MS) {
            setStatus(
                "Limit prędkości: odczekaj co najmniej 30 sekund między wysyłkami."
            );
            return false;
        }

        const sent = new Set(read(SENT_KEY, []));
        if (sent.has(link)) {
            setStatus("Ta oferta została już oznaczona jako wysłana. Pomijam.");
            return false;
        }

        return true;
    }

    function markSent(link) {
        const sent = new Set(read(SENT_KEY, []));
        sent.add(link);
        write(SENT_KEY, [...sent].slice(-5000));

        const log = read(SENDLOG_KEY, []);
        log.push(Date.now());
        write(SENDLOG_KEY, log.slice(-100));
    }

    let preparing = false;

    async function prepareMessage() {
        if (preparing) {
            setStatus("Sprawdzanie formularza już trwa.");
            return;
        }
        preparing = true;

        try {
            let item = enrichItem(findOfferData() || getCurrentItem());
            if (!item) {
                setStatus(
                    "Nie rozpoznano oferty. Otwórz ofertę z kolejki lub zbierz ją ponownie."
                );
                return;
            }

            write(CURRENT_KEY, item);

            if (isBroken(item.title)) {
                setStatus("Oferta wygląda na uszkodzoną. Nie przygotowuję wiadomości.");
                return;
            }

            const link = normalizeLink(location.href);
            const sent = new Set(read(SENT_KEY, []));
            if (sent.has(link)) {
                setStatus(
                    "Ta oferta jest już oznaczona jako wysłana. Nie wysyłam ponownie."
                );
                return;
            }

            const deadline = Date.now() + FORM_TIMEOUT_MS;
            let contactClicked = false;

            setStatus(
                item.model && item.memory && item.price
                    ? `Oferta: ${item.model}, ${item.memory}, ${item.price} zł. Szukam formularza…`
                    : `Oferta: ${item.title || link}. Szukam formularza…`
            );

            while (Date.now() < deadline) {
                const field = findMessageField();

                if (field) {
                    if ((field.value || field.textContent || "").trim()) {
                        setStatus("Pole zawiera już tekst. Nie nadpisuję go.");
                        return;
                    }

                    item = enrichItem(item);

                    if (!item.model || !item.memory || !item.price) {
                        setFieldValue(field, NO_PRICE_MESSAGE);
                        setStatus(
                            `Brak pewnych danych: model=${item.model || "?"}, ` +
                            `pamięć=${item.memory || "?"}, cena=${item.price ?? "?"}. ` +
                            "Wpisałem pytanie o cenę — wyślij ręcznie."
                        );
                        return;
                    }

                    const message = MESSAGES[
                        Math.floor(Math.random() * MESSAGES.length)
                    ].replace(/\{cena\}/g, String(item.price));

                    setFieldValue(field, message);
                    write(CURRENT_KEY, item);

                    const memoryNote =
                        item.memorySource === "najniższa"
                            ? ` Pamięci nie ma w tytule ani opisie, przyjąłem najniższą: ${item.memory}.`
                            : item.memorySource === "opis"
                                ? ` Pamięć ${item.memory} wziąłem z opisu.`
                                : "";

                    setStatus(
                        `Wiadomość wpisana: ${item.model}, ${item.memory}, ${item.price} zł.${memoryNote} ` +
                        "Auto-wysyłanie włączone, szukam przycisku Wyślij…"
                    );

                    if (!read(AUTOSEND_KEY, false)) {
                        setStatus(
                            `Wiadomość wpisana: ${item.model}, ${item.memory}, ${item.price} zł.${memoryNote} ` +
                            "Auto-wysyłanie wyłączone, wyślij ręcznie."
                        );
                        return;
                    }

                    await sleep(SEND_DELAY_MS);

                    if (normalizeLink(location.href) !== link) {
                        setStatus("Adres oferty zmienił się. Anuluję wysyłanie.");
                        return;
                    }

                    const currentField = findMessageField();
                    const currentText = (
                        currentField?.value ||
                        currentField?.textContent ||
                        ""
                    ).trim();
                    const norm = s => (s || "").replace(/\s+/g, " ").trim();

                    if (!currentField || norm(currentText) !== norm(message)) {
                        setStatus(
                            "Treść wiadomości się zmieniła lub pole zniknęło. Anuluję automatyczne wysyłanie."
                        );
                        return;
                    }

                    if (!canSendNow(link)) return;

                    let sendButton = findSendButton();
                    if (!sendButton) {
                        await sleep(800);
                        sendButton = findSendButton();
                    }

                    if (!sendButton) {
                        setStatus(
                            "Nie znaleziono przycisku „Wyślij” (sprawdź konsolę F12 → [Łowca]). " +
                            "Wiadomość zostaje w polu — wyślij ręcznie."
                        );
                        return;
                    }

                    sendButton.focus();
                    sendButton.click();

                    await sleep(300);
                    const stillThere = findMessageField();
                    if (
                        stillThere &&
                        norm(stillThere.value || stillThere.textContent || "") ===
                        norm(message)
                    ) {
                        stillThere.focus();
                        stillThere.dispatchEvent(
                            new KeyboardEvent("keydown", {
                                key: "Enter",
                                code: "Enter",
                                keyCode: 13,
                                which: 13,
                                bubbles: true
                            })
                        );
                    }

                    markSent(link);

                    const syncResult = await recordConversation(item);
                    renderFlipHub();

                    if (syncResult === "ok") {
                        setStatus(
                            "Kliknięto „Wyślij” i zapisano rozmowę we Flip Hub. Sprawdź potwierdzenie OLX."
                        );
                    } else if (syncResult === "off") {
                        setStatus(
                            "Kliknięto „Wyślij”. Flip Hub niepołączony — rozmowa nie zapisana."
                        );
                    } else {
                        setStatus(
                            "Kliknięto „Wyślij”. " +
                            (read(SYNC_NOTE_KEY, "") || "Błąd zapisu we Flip Hub.")
                        );
                    }
                    return;
                }

                if (!contactClicked) {
                    const contactButton = findContactButton();
                    if (contactButton) {
                        contactClicked = true;
                        contactButton.click();
                        setStatus("Otwieram formularz kontaktowy…");
                    }
                }

                await sleep(RETRY_DELAY_MS);
            }

            setStatus("Nie znaleziono pola wiadomości po 180 sekundach.");
        } catch (error) {
            console.error("[Łowca] Błąd:", error);
            setStatus(`Błąd skryptu: ${error?.message || error}`);
        } finally {
            preparing = false;
        }
    }

    let finishing = false;

    function goNext() {
        finishing = false;
        openNextOffer();
    }

    async function finishCurrent(action) {
        if (finishing) return;

        const item = getCurrentItem();
        if (!item) {
            setStatus("Nie rozpoznano bieżącej oferty.");
            return;
        }

        finishing = true;
        const link = normalizeLink(item.link);
        const done = new Set(read(DONE_KEY, []));
        done.add(link);
        write(DONE_KEY, [...done].slice(-3000));
        write(CURRENT_KEY, null);

        if (action !== "sent") {
            setStatus("Oferta pominięta.");
            setTimeout(goNext, 250);
            return;
        }

        markSent(link);
        const result = await recordConversation(item);
        renderFlipHub();

        if (result === "ok") {
            setStatus("Oferta obsłużona i zapisana we Flip Hub.");
            setTimeout(goNext, 250);
            return;
        }

        setStatus(
            `Oferta obsłużona. ${read(SYNC_NOTE_KEY, "")} Przechodzę do następnej…`
        );
        setTimeout(goNext, 2500);
    }

    // --- Panel ---

    function el(tag, className = "", text = "") {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    }

    function makeButton(label, variant, callback) {
        const button = el("button", `btn ${variant}`.trim(), label);
        button.type = "button";

        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            try {
                const result = callback();
                if (result && typeof result.catch === "function") {
                    result.catch(error => {
                        console.error("[Łowca] Błąd przycisku:", error);
                        setStatus(`Błąd: ${error?.message || error}`, "blad");
                    });
                }
            } catch (error) {
                console.error("[Łowca] Błąd przycisku:", error);
                setStatus(`Błąd: ${error?.message || error}`, "blad");
            }
        });

        return button;
    }

    function makeSwitch(label, hint, variant, callback) {
        const button = el("button", `przelacznik ${variant}`.trim());
        button.type = "button";
        button.setAttribute("role", "switch");
        const text = el("span");
        text.append(el("b", "", label), el("small", "", hint));
        button.append(text, el("i", "tor"));
        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();
            callback();
        });
        return button;
    }

    function updateAutoSendButton() {
        if (!ui.autoSend) return;
        const enabled = !!read(AUTOSEND_KEY, false);
        ui.autoSend.setAttribute("aria-checked", String(enabled));
        ui.autoSendHint.textContent = enabled
            ? "Bot sam klika „Wyślij” na stronie oferty."
            : "Wiadomość czeka w polu, wysyłasz sam.";
        ui.card.dataset.auto = enabled ? "1" : "";
    }

    function toggleAutoSend() {
        const enabled = read(AUTOSEND_KEY, false);
        if (!enabled) {
            const confirmed = confirm(
                "Włączyć automatyczne wysyłanie wiadomości na OLX?\n\n" +
                "Bot będzie klikał „Wyślij” po rozpoznaniu modelu, pamięci i ceny.\n" +
                "Może wysłać błędną wiadomość, jeśli OLX zmieni formularz.\n\n" +
                "Włączaj tylko wtedy, gdy rozumiesz ryzyko."
            );
            if (!confirmed) {
                setStatus("Auto-wysyłanie pozostaje wyłączone.");
                return;
            }
        }
        write(AUTOSEND_KEY, !enabled);
        updateAutoSendButton();
        setStatus(
            !enabled
                ? "Auto-wysyłanie włączone. Sprawdź pierwsze działanie."
                : "Auto-wysyłanie wyłączone."
        );
    }

    function pageKind() {
        if (/\/d\/oferta\//.test(location.pathname)) return "oferta";
        if (isMessagesPage()) return "wiadomosci";
        if (document.querySelector('[data-cy="l-card"]')) return "lista";
        return "inna";
    }

    function updateContext() {
        if (!ui.card) return;
        const kind = pageKind();
        ui.card.dataset.strona = kind;
        ui.offerSection.hidden = kind !== "oferta";
        ui.repliesSection.hidden = kind !== "wiadomosci";
        ui.collect.hidden = kind !== "lista";
        ui.collect.classList.toggle("glowny", kind === "lista");
        ui.next.classList.toggle("glowny", kind !== "lista" && kind !== "oferta");
    }

    function setCollapsed(collapsed) {
        write(COLLAPSED_KEY, collapsed);
        ui.card.dataset.zwiniety = collapsed ? "1" : "";
        ui.toggle.setAttribute("aria-expanded", String(!collapsed));
        ui.toggle.setAttribute("aria-label", collapsed ? "Rozwiń panel" : "Zwiń panel");
    }

    const PANEL_CSS = `
        :host {
            all: initial;
            position: fixed;
            left: 16px;
            bottom: 16px;
            z-index: 2147483647;
            color-scheme: dark;
        }

        * { box-sizing: border-box; }
        [hidden] { display: none !important; }

        .karta {
            --tlo: #0B0C0F;
            --tusz: #F1F2F5;
            --cichy: #8B919C;
            --linia: rgba(255, 255, 255, 0.08);
            --swiezy: #4FD1A5;
            --uwaga: #FFB547;
            --zalega: #FF5A4E;
            --odczytane: #6FA8FF;
            --swiatlo: rgba(110, 130, 255, 0.22);

            position: relative;
            width: 316px;
            max-height: calc(100vh - 32px);
            display: flex;
            flex-direction: column;
            border-radius: 18px;
            border: 1px solid var(--linia);
            background: rgba(16, 18, 23, 0.9);
            backdrop-filter: blur(20px) saturate(150%);
            -webkit-backdrop-filter: blur(20px) saturate(150%);
            box-shadow:
                inset 0 1px 0 rgba(255, 255, 255, 0.06),
                0 28px 60px -16px rgba(0, 0, 0, 0.7),
                0 0 0 1px rgba(0, 0, 0, 0.35);
            color: var(--tusz);
            font: 400 13px/1.45 "Hanken Grotesk", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
            -webkit-font-smoothing: antialiased;
            overflow: hidden;
            animation: wjazd 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
        }

        /* Światło w kolorze stanu: jedyny „efekt” panelu */
        .karta::before {
            content: "";
            position: absolute;
            inset: -40% -30% auto -30%;
            height: 220px;
            background: radial-gradient(closest-side, var(--swiatlo), transparent);
            pointer-events: none;
            transition: background 0.6s ease;
        }

        .karta[data-auto="1"] { --swiatlo: rgba(255, 181, 71, 0.22); }
        .karta[data-ton="ok"] { --swiatlo: rgba(79, 209, 165, 0.26); }
        .karta[data-ton="blad"] { --swiatlo: rgba(255, 90, 78, 0.26); }

        @keyframes wjazd {
            from { opacity: 0; transform: translateY(14px) scale(0.98); }
        }

        .gora {
            position: relative;
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 14px 12px 12px 16px;
        }

        .marka {
            font-weight: 700;
            font-size: 15px;
            letter-spacing: -0.015em;
        }

        .wersja {
            color: var(--cichy);
            font-size: 11px;
        }

        .licznik {
            margin-left: auto;
            padding: 3px 10px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.06);
            font-size: 12px;
            font-weight: 500;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
        }

        .zwin {
            width: 28px;
            height: 28px;
            display: grid;
            place-items: center;
            border: 0;
            border-radius: 50%;
            background: transparent;
            color: var(--cichy);
            cursor: pointer;
        }

        .zwin:hover { color: var(--tusz); background: rgba(255, 255, 255, 0.06); }
        .zwin svg { transition: transform 0.25s ease; }
        .karta[data-zwiniety="1"] .zwin svg { transform: rotate(180deg); }
        .karta[data-zwiniety="1"] .tresc { display: none; }
        .karta[data-zwiniety="1"] { width: auto; }

        .tresc {
            position: relative;
            padding: 0 16px 16px;
            overflow-y: auto;
            scrollbar-width: thin;
        }

        .status {
            display: flex;
            gap: 10px;
            align-items: baseline;
            margin: 0 0 14px;
            padding: 10px 12px;
            border-radius: 12px;
            background: rgba(255, 255, 255, 0.035);
            border: 1px solid var(--linia);
        }

        .status p {
            margin: 0;
            overflow-wrap: anywhere;
        }

        .kropka {
            flex: none;
            width: 7px;
            height: 7px;
            border-radius: 50%;
            background: var(--cichy);
            transform: translateY(-1px);
        }

        .status[data-ton="ok"] .kropka { background: var(--swiezy); box-shadow: 0 0 10px var(--swiezy); }
        .status[data-ton="blad"] .kropka { background: var(--zalega); box-shadow: 0 0 10px var(--zalega); }

        .sekcja + .sekcja { margin-top: 14px; }

        .sekcja h3 {
            margin: 0 0 7px;
            font-size: 12px;
            font-weight: 500;
            color: var(--cichy);
        }

        .stos { display: grid; gap: 6px; }
        .siatka { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }

        .btn {
            font: inherit;
            font-weight: 500;
            padding: 9px 12px;
            border-radius: 10px;
            border: 1px solid var(--linia);
            background: rgba(255, 255, 255, 0.045);
            color: var(--tusz);
            text-align: center;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
        }

        .btn:hover { background: rgba(255, 255, 255, 0.09); }
        .btn:active { transform: scale(0.98); }
        .btn:disabled { opacity: 0.5; cursor: default; }

        .btn.glowny {
            background: var(--tusz);
            border-color: var(--tusz);
            color: var(--tlo);
            font-weight: 600;
        }

        .btn.glowny:hover { background: #fff; }

        .btn.zielony {
            background: rgba(79, 209, 165, 0.13);
            border-color: rgba(79, 209, 165, 0.32);
            color: #9AEBCF;
        }

        .btn.zielony:hover { background: rgba(79, 209, 165, 0.2); }

        .btn.cichy {
            background: transparent;
            border-color: transparent;
            color: var(--cichy);
        }

        .btn.cichy:hover { color: var(--tusz); background: rgba(255, 255, 255, 0.05); }
        .btn.maly { padding: 5px 10px; font-size: 12px; }

        :focus-visible {
            outline: 2px solid var(--tusz);
            outline-offset: 2px;
        }

        .przelacznik {
            display: flex;
            align-items: center;
            gap: 12px;
            width: 100%;
            margin-top: 14px;
            padding: 10px 12px;
            border-radius: 12px;
            border: 1px solid var(--linia);
            background: transparent;
            color: inherit;
            font: inherit;
            text-align: left;
            cursor: pointer;
        }

        .przelacznik:hover { background: rgba(255, 255, 255, 0.035); }
        .przelacznik[aria-checked="true"] { border-color: rgba(255, 181, 71, 0.35); }

        .przelacznik span { flex: 1; display: grid; }
        .przelacznik b { font-weight: 600; }
        .przelacznik small { color: var(--cichy); font-size: 12px; }

        .tor {
            flex: none;
            position: relative;
            width: 34px;
            height: 20px;
            border-radius: 999px;
            background: rgba(255, 255, 255, 0.12);
            transition: background 0.2s ease;
        }

        .tor::after {
            content: "";
            position: absolute;
            top: 3px;
            left: 3px;
            width: 14px;
            height: 14px;
            border-radius: 50%;
            background: var(--tusz);
            transition: transform 0.2s cubic-bezier(0.3, 0.7, 0.4, 1.3);
        }

        .przelacznik[aria-checked="true"] .tor { background: var(--uwaga); }
        .przelacznik[aria-checked="true"] .tor::after { transform: translateX(14px); background: var(--tlo); }

        .przelacznik.niebieski { margin-top: 10px; }
        .przelacznik.niebieski[aria-checked="true"] { border-color: rgba(111, 168, 255, 0.35); }
        .przelacznik.niebieski[aria-checked="true"] .tor { background: var(--odczytane); }

        .liczby {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 6px;
            margin-bottom: 8px;
        }

        .liczba {
            display: grid;
            padding: 8px 10px;
            border-radius: 10px;
            background: rgba(255, 255, 255, 0.035);
        }

        .liczba strong {
            font-size: 20px;
            font-weight: 600;
            letter-spacing: -0.02em;
            font-variant-numeric: tabular-nums;
        }

        .liczba span { color: var(--cichy); font-size: 11px; }
        .liczba.zielona { background: rgba(79, 209, 165, 0.12); }
        .liczba.zielona strong { color: var(--swiezy); }
        .liczba.niebieska { background: rgba(111, 168, 255, 0.12); }
        .liczba.niebieska strong { color: var(--odczytane); }

        .tytuly {
            list-style: none;
            margin: 0 0 8px;
            padding: 0;
            display: grid;
            gap: 4px;
        }

        .tytuly li {
            position: relative;
            padding-left: 15px;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }

        .tytuly li::before {
            content: "";
            position: absolute;
            left: 2px;
            top: 7px;
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: var(--swiezy);
        }

        .tytuly.niebieska li::before { background: var(--odczytane); }

        .notka {
            margin: 6px 0 0;
            color: var(--cichy);
            font-size: 12px;
        }

        .notka.blad { color: #FF9088; }

        .fliphub {
            margin-top: 16px;
            padding-top: 12px;
            border-top: 1px solid var(--linia);
        }

        .fliphub-wiersz {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
        }

        .fliphub-stan {
            display: flex;
            align-items: center;
            gap: 8px;
            color: var(--cichy);
        }

        .fliphub-stan.polaczony { color: var(--tusz); }
        .fliphub-stan.polaczony .kropka { background: var(--swiezy); }

        .logowanie {
            display: grid;
            gap: 6px;
            margin-top: 10px;
        }

        .logowanie input {
            font: inherit;
            padding: 9px 11px;
            border-radius: 10px;
            border: 1px solid var(--linia);
            background: rgba(255, 255, 255, 0.05);
            color: var(--tusz);
        }

        .logowanie input::placeholder { color: var(--cichy); }
        .logowanie input:focus { outline: none; border-color: rgba(255, 255, 255, 0.3); }

        @media (max-width: 420px) {
            :host { left: 8px; right: 8px; bottom: 8px; }
            .karta { width: auto; }
        }

        @media (prefers-reduced-motion: reduce) {
            .karta, .karta::before, .tor, .tor::after, .zwin svg, .btn {
                animation: none;
                transition: none;
            }
        }
    `;

    function createPanel() {
        if (document.getElementById(PANEL_ID)) return;

        const host = document.createElement("div");
        host.id = PANEL_ID;
        const root = host.attachShadow({ mode: "open" });

        // Skróty klawiszowe OLX nie mogą przechwytywać pisania w panelu
        for (const type of ["keydown", "keyup", "keypress"]) {
            host.addEventListener(type, event => event.stopPropagation());
        }

        const style = el("style");
        style.textContent = PANEL_CSS;

        const card = el("section", "karta");
        card.setAttribute("aria-label", "Łowca okazji OLX");
        ui.card = card;

        const top = el("header", "gora");
        ui.count = el("span", "licznik", "0 w kolejce");
        ui.toggle = el("button", "zwin");
        ui.toggle.type = "button";
        ui.toggle.innerHTML =
            '<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6"/></svg>';
        ui.toggle.addEventListener("click", () =>
            setCollapsed(card.dataset.zwiniety !== "1")
        );
        top.append(
            el("span", "marka", "Łowca"),
            el("span", "wersja", "v7.5"),
            ui.count,
            ui.toggle
        );

        const body = el("div", "tresc");

        ui.statusBox = el("div", "status");
        ui.statusBox.setAttribute("role", "status");
        ui.status = el("p", "", "Gotowy.");
        ui.statusBox.append(el("i", "kropka"), ui.status);

        // Strona oferty
        ui.offerSection = el("div", "sekcja");
        const offerButtons = el("div", "stos");
        const offerRow = el("div", "siatka");
        offerRow.append(
            makeButton("Wysłano, dalej", "zielony", () => finishCurrent("sent")),
            makeButton("Pomiń", "", () => finishCurrent("skip"))
        );
        offerButtons.append(
            offerRow,
            makeButton("Przygotuj wiadomość", "cichy", prepareMessage)
        );
        ui.offerSection.append(el("h3", "", "Ta oferta"), offerButtons);

        // Strona wiadomości
        ui.repliesSection = el("div", "sekcja");
        ui.replies = el("div");
        ui.seenSwitch = makeSwitch(
            "Oznaczaj odczytane",
            "Niebieskie ptaszki bez odpowiedzi: status Odczytał.",
            "niebieski",
            toggleMarkSeen
        );
        ui.repliesSection.append(
            el("h3", "", "Odpowiedzi sprzedających"),
            ui.replies,
            makeButton("Sprawdź listę ponownie", "cichy maly", () => scanReplies(true)),
            ui.seenSwitch
        );

        // Kolejka
        const queueSection = el("div", "sekcja");
        ui.collect = makeButton("Zbierz oferty z tej strony", "", collectVisible);
        ui.next = makeButton("Otwórz następną ofertę", "", openNextOffer);
        const clear = makeButton("Wyczyść kolejkę", "cichy maly", () => {
            if (!confirm("Wyczyścić kolejkę ofert?")) return;
            write(QUEUE_KEY, []);
            write(DATA_KEY, {});
            write(CURRENT_KEY, null);
            updateCount();
            setStatus("Kolejka wyczyszczona. Zbierz oferty od nowa.");
        });
        const queueButtons = el("div", "stos");
        queueButtons.append(ui.collect, ui.next, clear);
        queueSection.append(el("h3", "", "Kolejka"), queueButtons);

        ui.autoSend = makeSwitch("Auto-wysyłanie", "", "", toggleAutoSend);
        ui.autoSendHint = ui.autoSend.querySelector("small");

        ui.flipHub = el("div", "fliphub");

        body.append(
            ui.statusBox,
            ui.offerSection,
            ui.repliesSection,
            queueSection,
            ui.autoSend,
            ui.flipHub
        );
        card.append(top, body);
        root.append(style, card);
        document.body.appendChild(host);

        setCollapsed(!!read(COLLAPSED_KEY, false));
        updateSeenSwitch();
        renderFlipHub();
        updateCount();
        updateContext();
    }

    // OLX to aplikacja SPA: obserwujemy zmiany strony zamiast czekać na przeładowanie.
    // Panel jest w Shadow DOM, więc jego zmiany nie wyzwalają tego obserwatora.
    let pageTimer = null;
    function onPageChange() {
        clearTimeout(pageTimer);
        pageTimer = setTimeout(() => {
            if (!document.getElementById(PANEL_ID)) createPanel();
            updateContext();
            if (pageKind() === "wiadomosci") scanReplies();
        }, 800);
    }

    function start() {
        createPanel();

        if (/\/d\/oferta\//.test(location.pathname)) {
            const item = enrichItem(findOfferData() || getCurrentItem());
            if (item) {
                write(CURRENT_KEY, item);
                prepareMessage();
            } else {
                setStatus(
                    "Oferta otwarta, ale nie rozpoznano danych. Sprawdź tytuł i pamięć."
                );
            }
        }

        new MutationObserver(onPageChange).observe(document.body, {
            childList: true,
            subtree: true
        });
        onPageChange();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();
