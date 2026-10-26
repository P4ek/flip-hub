// ==UserScript==
// @name         Łowca okazji OLX — jedna oferta naraz
// @namespace    lowca.olx
// @version      7.1
// @description  Czeka na formularz OLX, przygotowuje wiadomość i zapisuje rozmowy we Flip Hubie
// @match        https://www.olx.pl/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      gdmynwywomsfjbgzvfjt.supabase.co
// @run-at       document-idle
// ==/UserScript==

(() => {
    "use strict";

    if (window.__LOWCA_OLX_V63__) return;
    window.__LOWCA_OLX_V63__ = true;

    const FORM_TIMEOUT_MS = 180000;
    const RETRY_DELAY_MS = 500;

    const DATA_KEY = "lowca_v6_data";
    const QUEUE_KEY = "lowca_v6_queue";
    const DONE_KEY = "lowca_v6_done";
    const CURRENT_KEY = "lowca_v6_current";
    const PANEL_ID = "lowca-v63-panel";

    // Flip Hub (Supabase). Klucz anon jest publiczny, jak w index.html.
    const FLIP_HUB_URL = "https://gdmynwywomsfjbgzvfjt.supabase.co";
    const FLIP_HUB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdkbXlud3l3b21zZmpiZ3p2Zmp0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI4NzM0NDQsImV4cCI6MjEwODQ0OTQ0NH0.bvvctdix-DsWTOWCGYzGHzqr0zf3--mTaJa4KTxc4fg";
    // Tylko tokeny sesji; hasła nigdzie nie zapisujemy.
    const AUTH_KEY = "lowca_flip_hub_auth";
    const SYNC_NOTE_KEY = "lowca_flip_hub_note";

    const PRICES = {
        "iPhone 11": {
            "64 GB": 253, "128 GB": 346, "256 GB": 363
        },
        "iPhone 11 Pro": {
            "64 GB": 344, "256 GB": 456, "512 GB": 766
        },
        "iPhone 11 Pro Max": {
            "64 GB": 471, "256 GB": 535, "512 GB": 633
        },
        "iPhone 12": {
            "64 GB": 405, "128 GB": 433, "256 GB": 562
        },
        "iPhone 12 mini": {
            "64 GB": 354, "128 GB": 335, "256 GB": 360
        },
        "iPhone 12 Pro": {
            "128 GB": 537, "256 GB": 526, "512 GB": 892
        },
        "iPhone 12 Pro Max": {
            "128 GB": 683, "256 GB": 771, "512 GB": 912
        },
        "iPhone 13": {
            "128 GB": 624, "256 GB": 726, "512 GB": 967
        },
        "iPhone 13 mini": {
            "128 GB": 579, "256 GB": 667
        },
        "iPhone 13 Pro": {
            "128 GB": 860, "256 GB": 888, "512 GB": 1181, "1 TB": 1150
        },
        "iPhone 13 Pro Max": {
            "128 GB": 985, "256 GB": 1142, "512 GB": 1280, "1 TB": 1925
        },
        "iPhone 14": {
            "128 GB": 835, "256 GB": 1031, "512 GB": 1200
        },
        "iPhone 14 Plus": {
            "128 GB": 940, "256 GB": 1114
        },
        "iPhone 14 Pro": {
            "128 GB": 1335, "256 GB": 1522, "512 GB": 1716, "1 TB": 1760
        },
        "iPhone 14 Pro Max": {
            "128 GB": 1407, "256 GB": 1474, "512 GB": 1777, "1 TB": 1950
        },
        "iPhone 15": {
            "128 GB": 1380, "256 GB": 1575, "512 GB": 1738
        },
        "iPhone 15 Plus": {
            "128 GB": 1459, "256 GB": 1669
        },
        "iPhone 15 Pro": {
            "128 GB": 1951, "256 GB": 2077, "512 GB": 2262, "1 TB": 2632
        },
        "iPhone 15 Pro Max": {
            "256 GB": 2163, "512 GB": 2250, "1 TB": 2692
        },
        "iPhone 16": {
            "128 GB": 1953, "256 GB": 2161
        },
        "iPhone 16 Plus": {
            "128 GB": 2106, "256 GB": 2204
        },
        "iPhone 16 Pro": {
            "128 GB": 2573, "256 GB": 2809, "512 GB": 3109, "1 TB": 3490
        },
        "iPhone 16 Pro Max": {
            "256 GB": 2930, "512 GB": 3157, "1 TB": 3737
        },
        "iPhone 16e": {
            "128 GB": 1288, "256 GB": 1675
        },
        "iPhone 17": {
            "256 GB": 2963, "512 GB": 3300
        },
        "iPhone 17 Pro": {
            "256 GB": 4026, "512 GB": 4348, "1 TB": 5094
        },
        "iPhone 17 Pro Max": {
            "256 GB": 4164, "512 GB": 4719, "1 TB": 5283, "2 TB": 5900
        },
        "iPhone 17e": {
            "256 GB": 2099
        },
        "iPhone Air": {
            "256 GB": 2627
        },
        "iPhone SE (2nd generation)": {
            "64 GB": 210, "256 GB": 400
        },
        "iPhone SE (3rd generation)": {
            "64 GB": 357
        }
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

    const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

    function read(key, fallback) {
        try {
            const value = GM_getValue(key, fallback);
            return value == null ? fallback : value;
        } catch (error) {
            console.error("[Łowca] Błąd odczytu:", error);
            return fallback;
        }
    }

    function write(key, value) {
        GM_setValue(key, value);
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

    function parsePhone(title) {
        const text = (title || "").toLowerCase();

        const memoryMatch = text.match(
            /\b(64|128|256|512)\s*gb\b|\b(1|2)\s*tb\b/i
        );

        // "256GB", "256 gb" i "256 GB" zamieniamy na "256 GB", jak w PRICES.
        const memory = memoryMatch
            ? (memoryMatch[1] ? `${memoryMatch[1]} GB` : `${memoryMatch[2]} TB`)
            : null;

        let model = null;

        if (/\biphone\s*air\b/i.test(text)) {
            model = "iPhone Air";
        } else if (/\biphone\s*se\b/i.test(text)) {
            if (/2022|3rd|3\.?\s*gen|\bse\s*3\b/i.test(text)) {
                model = "iPhone SE (3rd generation)";
            } else if (/2020|2nd|2\.?\s*gen|\bse\s*2\b/i.test(text)) {
                model = "iPhone SE (2nd generation)";
            } else {
                return null;
            }
        } else {
            const match = text.match(/\biphone\s*(1[1-7])\s*(e)?\b/i);
            if (!match) return null;

            model = `iPhone ${match[1]}${match[2] || ""}`;

            if (/pro\s*max/i.test(text)) {
                model += " Pro Max";
            } else if (/\bpro\b/i.test(text)) {
                model += " Pro";
            } else if (/\bplus\b/i.test(text)) {
                model += " Plus";
            } else if (/\bmini\b/i.test(text)) {
                model += " mini";
            }
        }

        const price = memory && PRICES[model]
            ? PRICES[model][memory]
            : null;

        return { model, memory, price: price ?? null };
    }

    function setStatus(message) {
        const element = document.getElementById("lowca-v63-status");
        if (element) element.textContent = message;
        console.log("[Łowca OLX]", message);
    }

    function updateCount() {
        const element = document.getElementById("lowca-v63-count");
        if (element) {
            element.textContent = `W kolejce: ${read(QUEUE_KEY, []).length}`;
        }
    }

    function isVisible(element) {
        if (!element || !element.getClientRects().length) return false;
        const style = getComputedStyle(element);
        return style.visibility !== "hidden" && style.display !== "none";
    }

    const MONTHS = [
        "stycznia", "lutego", "marca", "kwietnia", "maja", "czerwca",
        "lipca", "sierpnia", "września", "października", "listopada", "grudnia"
    ];

    // Zamienia datę z karty OLX ("Dzisiaj o 14:32", "23 października 2026")
    // na liczbę, którą da się porównać. Nieznana data daje 0 (na koniec).
    function parseCardDate(text) {
        const t = (text || "").toLowerCase();

        let match = t.match(/(dzisiaj|wczoraj)\s*o\s*(\d{1,2}):(\d{2})/);
        if (match) {
            const date = new Date();
            if (match[1] === "wczoraj") date.setDate(date.getDate() - 1);
            date.setHours(Number(match[2]), Number(match[3]), 0, 0);
            return date.getTime();
        }

        match = t.match(new RegExp(`(\\d{1,2})\\s+(${MONTHS.join("|")})\\s+(\\d{4})`));
        if (match) {
            return new Date(
                Number(match[3]), MONTHS.indexOf(match[2]), Number(match[1])
            ).getTime();
        }

        return 0;
    }

    function collectVisible() {
        const cards = [...document.querySelectorAll('[data-cy="l-card"]')];
        const queue = read(QUEUE_KEY, []);
        const data = read(DATA_KEY, {});
        const done = new Set(read(DONE_KEY, []));
        const queued = new Set(queue);

        let added = 0;
        let skippedBroken = 0;
        const newLinks = [];

        for (const card of cards) {
            const anchor = card.querySelector('a[href*="/d/oferta/"]');
            const heading = card.querySelector("h4, h6");

            if (!anchor || !heading) continue;

            const link = normalizeLink(anchor.href);
            const title = heading.innerText.trim();
            const cardText = card.innerText || title;

            if (!link || !title || done.has(link) ||
                queued.has(link) || data[link]) {
                continue;
            }

            if (isBroken(cardText)) {
                done.add(link);
                skippedBroken++;
                continue;
            }

            const parsed = parsePhone(title);

            data[link] = {
                link,
                title,
                model: parsed?.model || null,
                memory: parsed?.memory || null,
                price: parsed?.price ?? null,
                date: parseCardDate(cardText)
            };

            newLinks.push(link);
            queued.add(link);
            added++;
        }

        // Najnowsze ogłoszenia na początek, niezależnie od kolejności na stronie.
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
                const path = new URL(link).pathname.replace(/\/$/, "");
                if (path === currentPath) return item;
            } catch {
                // Pomijamy nieprawidłowy adres.
            }
        }

        return null;
    }

    function getCurrentItem() {
        const item = findOfferData();
        if (item) return item;

        const saved = read(CURRENT_KEY, null);
        if (!saved) return null;

        return normalizeLink(saved.link) === normalizeLink(location.href)
            ? saved
            : null;
    }

    function openNextOffer() {
        const queue = read(QUEUE_KEY, []);
        const data = read(DATA_KEY, {});

        while (queue.length) {
            const link = queue.shift();
            const item = data[normalizeLink(link)];

            if (!item) continue;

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

    // --- Flip Hub: logowanie i zapis rozmów ---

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
                        json = response.responseText ? JSON.parse(response.responseText) : null;
                    } catch {
                        // Odpowiedź bez JSON-a, wystarczy sam status.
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
            expires_at: json.expires_at || Math.floor(Date.now() / 1000) + (json.expires_in || 3600)
        });
    }

    async function flipHubLogin(email, password) {
        const { status, json } = await flipHubRequest(
            "POST", "/auth/v1/token?grant_type=password", { body: { email, password } }
        );
        if (status !== 200) throw new Error(flipHubError(json, `błąd logowania (${status})`));
        saveTokens(json);
    }

    // Zwraca ważny token; wygasły (albo odrzucony, gdy force) odświeża sam.
    async function flipHubToken(force = false) {
        const auth = read(AUTH_KEY, null);
        if (!auth) return null;
        if (!force && auth.expires_at * 1000 - 60000 > Date.now()) return auth.access_token;

        const { status, json } = await flipHubRequest(
            "POST", "/auth/v1/token?grant_type=refresh_token",
            { body: { refresh_token: auth.refresh_token } }
        );

        if (status === 400 || status === 401) {
            // Sesja unieważniona; trzeba połączyć się ponownie.
            write(AUTH_KEY, null);
            renderFlipHub();
            throw new Error("sesja wygasła, kliknij „Połącz z Flip Hub”");
        }
        if (status !== 200) throw new Error(flipHubError(json, `błąd odświeżania (${status})`));

        saveTokens(json);
        return json.access_token;
    }

    async function saveConversation(item) {
        const body = {
            link: normalizeLink(item.link),
            tytul: item.title || null,
            model: item.model || null,
            pamiec: item.memory || null,
            cena_proponowana: item.price ?? null
        };

        // Bez statusu w danych: ponowny zapis tego samego linku nie cofa statusu.
        const send = async force => flipHubRequest(
            "POST", "/rest/v1/rozmowy?on_conflict=user_id,link",
            {
                body,
                token: await flipHubToken(force),
                headers: { Prefer: "resolution=merge-duplicates,return=minimal" }
            }
        );

        let response = await send(false);
        if (response.status === 401) response = await send(true);
        if (response.status >= 300) {
            throw new Error(flipHubError(response.json, `błąd zapisu (${response.status})`));
        }
    }

    // Wynik: "ok", "off" (niepołączony) albo "error". Notatka zostaje na następnej stronie.
    async function recordConversation(item) {
        if (!read(AUTH_KEY, null)) {
            write(SYNC_NOTE_KEY, "Rozmowa nie zapisana: Łowca nie jest połączony z Flip Hub.");
            return "off";
        }

        setStatus("Zapisuję rozmowę we Flip Hub…");

        try {
            await saveConversation(enrichCurrentItem(item));
            write(SYNC_NOTE_KEY, `Ostatnia rozmowa zapisana (${item.title || "bez tytułu"}).`);
            return "ok";
        } catch (error) {
            console.error("[Łowca] Błąd zapisu rozmowy:", error);
            write(SYNC_NOTE_KEY, `Nie zapisano rozmowy: ${error?.message || error}.`);
            return "error";
        }
    }

    function renderFlipHub() {
        const box = document.getElementById("lowca-flip-hub");
        if (!box) return;

        box.textContent = "";
        const connected = !!read(AUTH_KEY, null);

        const line = document.createElement("p");
        line.style.margin = "6px 0 0";
        line.textContent = connected ? "Flip Hub: połączono." : "Flip Hub: niepołączony.";
        box.appendChild(line);

        const note = read(SYNC_NOTE_KEY, "");
        if (note) {
            const small = document.createElement("p");
            small.id = "lowca-flip-hub-note";
            Object.assign(small.style, { margin: "4px 0 0", color: "#555" });
            small.textContent = note;
            box.appendChild(small);
        }

        if (connected) {
            addButton(box, "lowca-flip-hub-logout", "Rozłącz z Flip Hub", () => {
                write(AUTH_KEY, null);
                write(SYNC_NOTE_KEY, "");
                renderFlipHub();
            });
        } else {
            addButton(box, "lowca-flip-hub-connect", "Połącz z Flip Hub", showLoginForm);
        }
    }

    function showLoginForm() {
        const box = document.getElementById("lowca-flip-hub");
        if (!box || box.querySelector("form")) return;

        const form = document.createElement("form");
        const fieldStyle = {
            display: "block",
            width: "100%",
            boxSizing: "border-box",
            padding: "6px",
            marginTop: "6px"
        };

        const email = document.createElement("input");
        Object.assign(email, { type: "email", placeholder: "e-mail z Flip Hub", required: true, autocomplete: "email" });
        Object.assign(email.style, fieldStyle);

        const password = document.createElement("input");
        Object.assign(password, { type: "password", placeholder: "hasło", required: true, autocomplete: "current-password" });
        Object.assign(password.style, fieldStyle);

        const submit = document.createElement("button");
        submit.type = "submit";
        submit.textContent = "Zaloguj";
        Object.assign(submit.style, { ...fieldStyle, padding: "8px", cursor: "pointer" });

        form.append(email, password, submit);
        form.addEventListener("submit", async event => {
            event.preventDefault();
            event.stopPropagation();
            submit.disabled = true;
            setStatus("Łączę z Flip Hub…");

            try {
                await flipHubLogin(email.value.trim(), password.value);
                write(SYNC_NOTE_KEY, "");
                setStatus("Połączono z Flip Hub. Wysłane rozmowy będą tam zapisywane.");
                renderFlipHub();
            } catch (error) {
                setStatus(`Nie udało się połączyć z Flip Hub: ${error?.message || error}`);
                submit.disabled = false;
            }
        });

        // Klawisze w formularzu nie powinny trafiać do skrótów OLX.
        form.addEventListener("keydown", event => event.stopPropagation());

        box.querySelector("#lowca-flip-hub-connect")?.remove();
        box.appendChild(form);
        email.focus();
    }

    let finishing = false;

    // Przy pustej kolejce strona się nie zmienia, więc zdejmujemy blokadę.
    function goNext() {
        finishing = false;
        openNextOffer();
    }

    async function finishCurrent(action) {
        // Drugie kliknięcie w trakcie zapisu nie obsługuje oferty dwa razy.
        if (finishing) return;

        const item = getCurrentItem();

        if (!item) {
            setStatus("Nie rozpoznano bieżącej oferty. Wróć do wyników i zbierz ją ponownie.");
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

        const result = await recordConversation(item);
        renderFlipHub();

        if (result === "ok") {
            setStatus("Oferta obsłużona i zapisana we Flip Hub.");
            setTimeout(goNext, 250);
            return;
        }

        // Błąd zapisu nie blokuje pracy: pokazujemy go chwilę i idziemy dalej.
        setStatus(`Oferta obsłużona. ${read(SYNC_NOTE_KEY, "")} Przechodzę do następnej…`);
        setTimeout(goNext, 2500);
    }

    // Szuka pola wiadomości w różnych wersjach formularza OLX.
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

        const candidates = [];

        for (const selector of selectors) {
            try {
                candidates.push(...document.querySelectorAll(selector));
            } catch (error) {
                console.warn("[Łowca] Nieprawidłowy selektor:", selector, error);
            }
        }

        return [...new Set(candidates)].find(field => {
            if (!isVisible(field) || field.disabled || field.readOnly) return false;
            if (field.closest("#lowca-v63-panel")) return false;

            const hint = `${field.getAttribute("placeholder") || ""} ${field.getAttribute("aria-label") || ""
                } ${field.getAttribute("name") || ""} ${field.getAttribute("data-testid") || ""
                }`.toLowerCase();

            const isTextArea = field.tagName === "TEXTAREA";
            const isEditable = field.getAttribute("contenteditable") === "true";

            return isTextArea || isEditable || /wiadomo|message|chat/.test(hint);
        }) || null;
    }

    // Wyszukuje wszystkie przyciski i wybiera pierwszy widoczny oraz aktywny.
    function findContactButton() {
        const buttons = [
            ...document.querySelectorAll(
                'button[data-cy="ad-contact-message-button"], ' +
                'button[data-testid="ad-contact-message-button"]'
            )
        ];

        return buttons.find(button =>
            isVisible(button) &&
            !button.disabled &&
            button.getAttribute("aria-disabled") !== "true"
        ) || null;
    }

    function setFieldValue(field, text) {
        field.focus();

        if (field.getAttribute("contenteditable") === "true") {
            field.textContent = text;
            field.dispatchEvent(new InputEvent("input", {
                bubbles: true,
                inputType: "insertText",
                data: text
            }));
            field.dispatchEvent(new Event("change", { bubbles: true }));
            return;
        }

        const prototype = field instanceof HTMLTextAreaElement
            ? HTMLTextAreaElement.prototype
            : HTMLInputElement.prototype;

        const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;

        if (setter) setter.call(field, text);
        else field.value = text;

        field.dispatchEvent(new Event("input", { bubbles: true }));
        field.dispatchEvent(new Event("change", { bubbles: true }));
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

    function enrichCurrentItem(item) {
        const title = item?.title || visibleOfferTitle();
        const parsed = parsePhone(title);

        if (!item) {
            const link = normalizeLink(location.href);
            if (!title) return null;
            item = { link, title };
        }

        return {
            ...item,
            link: item.link || normalizeLink(location.href),
            title: title || item.title || "",
            model: item.model || parsed?.model || null,
            memory: item.memory || parsed?.memory || null,
            price: item.price ?? parsed?.price ?? null
        };
    }

    let preparing = false;
    let retryRequested = false;
    let lastFilledUrl = "";
    let lastFilledMessage = "";

    async function prepareMessage() {
        if (preparing) {
            retryRequested = true;
            setStatus("Sprawdzanie formularza już trwa — ponawiam próbę…");
            return;
        }

        preparing = true;

        try {
            let item = enrichCurrentItem(findOfferData() || getCurrentItem());

            if (!item) {
                setStatus(
                    "Nie znalazłem danych tej oferty. Najpierw otwórz ofertę z kolejki " +
                    "albo zbierz ją na stronie wyników."
                );
                return;
            }

            write(CURRENT_KEY, item);

            if (isBroken(item.title)) {
                setStatus(
                    "Ogłoszenie wygląda na uszkodzone. Nie przygotowuję wiadomości; " +
                    "możesz je pominąć."
                );
                return;
            }

            const url = normalizeLink(location.href);
            const deadline = Date.now() + FORM_TIMEOUT_MS;
            let contactClicked = false;

            setStatus(
                `Sprawdzam formularz dla: ${item.title || url}. ` +
                "Czekam maksymalnie 180 sekund…"
            );

            while (Date.now() < deadline) {
                retryRequested = false;

                const field = findMessageField();

                if (field) {
                    if ((field.value || field.textContent || "").trim()) {
                        setStatus(
                            "Pole wiadomości zawiera już tekst. Nie nadpisuję go — " +
                            "sprawdź go i wyślij ręcznie."
                        );
                        return;
                    }

                    // Odśwież rozpoznanie tuż przed wpisaniem, na wypadek,
                    // gdyby tytuł pojawił się później.
                    item = enrichCurrentItem(item);

                    // Bez ceny z tabeli wpisujemy pytanie o cenę zamiast kwoty.
                    if (!item.price) {
                        if (!(lastFilledUrl === url && lastFilledMessage)) {
                            lastFilledMessage = NO_PRICE_MESSAGE;
                        }
                        setFieldValue(field, lastFilledMessage);
                        lastFilledUrl = url;

                        setStatus(
                            "Nie rozpoznano ceny z tabeli (model: " +
                            `${item.model || "brak"}, pamięć: ${item.memory || "brak"}). ` +
                            "Wpisałem pytanie o cenę. Sprawdź i wyślij ręcznie."
                        );
                        return;
                    }

                    const message = lastFilledUrl === url && lastFilledMessage
                        ? lastFilledMessage
                        : MESSAGES[
                            Math.floor(Math.random() * MESSAGES.length)
                        ].replace(/\{cena\}/g, String(item.price));

                    setFieldValue(field, message);

                    lastFilledUrl = url;
                    lastFilledMessage = message;

                    setStatus(
                        `Wiadomość wpisana — ${item.model}, ${item.memory}, ` +
                        `${item.price} zł. Sprawdź treść i wyślij ręcznie.`
                    );
                    return;
                }

                if (!contactClicked) {
                    const button = findContactButton();

                    if (button) {
                        contactClicked = true;
                        button.click();

                        setStatus(
                            "Kliknięto „Wyślij wiadomość”. Szukam pola tekstowego…"
                        );
                    }
                }

                if (retryRequested) continue;

                await sleep(RETRY_DELAY_MS);
            }

            const lastDiagnostic =
                `Nie wykryto pola wiadomości. Tytuł odczytany przez skrypt: ${item.title || "brak"
                }. Model: ${item.model || "brak"}, pamięć: ${item.memory || "brak"
                }, cena: ${item.price ?? "brak"}.`;

            setStatus(
                lastDiagnostic +
                " Otwórz formularz ręcznie i kliknij ponownie „Spróbuj uzupełnić wiadomość”."
            );
        } catch (error) {
            console.error("[Łowca] Błąd przygotowania wiadomości:", error);

            setStatus(
                `Błąd skryptu: ${error?.message || error}. Szczegóły w konsoli (F12).`
            );
        } finally {
            preparing = false;
        }
    }

    function addButton(panel, id, label, callback) {
        const button = document.createElement("button");

        button.id = id;
        button.type = "button";
        button.textContent = label;

        Object.assign(button.style, {
            display: "block",
            width: "100%",
            padding: "8px",
            marginTop: "7px",
            cursor: "pointer"
        });

        button.addEventListener("click", event => {
            event.preventDefault();
            event.stopPropagation();

            console.log(`[Łowca OLX] Kliknięto: ${label}`);

            try {
                const result = callback();

                if (result && typeof result.catch === "function") {
                    result.catch(error => {
                        console.error("[Łowca] Błąd przycisku:", error);
                        setStatus(`Błąd przycisku: ${error?.message || error}`);
                    });
                }
            } catch (error) {
                console.error("[Łowca] Błąd przycisku:", error);
                setStatus(`Błąd przycisku: ${error?.message || error}`);
            }
        });

        panel.appendChild(button);
    }

    function createPanel() {
        if (document.getElementById(PANEL_ID)) return;

        const panel = document.createElement("div");
        panel.id = PANEL_ID;

        Object.assign(panel.style, {
            position: "fixed",
            left: "12px",
            bottom: "12px",
            zIndex: "2147483647",
            width: "300px",
            maxHeight: "75vh",
            overflowY: "auto",
            padding: "12px",
            border: "1px solid #888",
            borderRadius: "10px",
            background: "#fff",
            color: "#111",
            boxShadow: "0 3px 14px #0003",
            font: "13px Arial, sans-serif"
        });

        const heading = document.createElement("strong");
        heading.textContent = "Łowca okazji OLX v7.1";
        panel.appendChild(heading);

        const flipHub = document.createElement("div");
        flipHub.id = "lowca-flip-hub";
        panel.appendChild(flipHub);

        const count = document.createElement("p");
        count.id = "lowca-v63-count";
        count.textContent = "W kolejce: 0";
        panel.appendChild(count);

        const status = document.createElement("p");
        status.id = "lowca-v63-status";
        status.textContent = "Gotowy.";
        panel.appendChild(status);

        addButton(
            panel,
            "lowca-v63-collect",
            "Zbierz widoczne oferty",
            collectVisible
        );

        addButton(
            panel,
            "lowca-v63-clear",
            "Wyczyść kolejkę",
            () => {
                // Obsłużone (done) zostają, więc nie wrócą do kolejki.
                write(QUEUE_KEY, []);
                write(DATA_KEY, {});
                write(CURRENT_KEY, null);
                updateCount();
                setStatus("Kolejka wyczyszczona. Zbierz oferty od nowa.");
            }
        );

        addButton(
            panel,
            "lowca-v63-next",
            "Otwórz następną ofertę",
            openNextOffer
        );

        addButton(
            panel,
            "lowca-v63-prepare",
            "Spróbuj uzupełnić wiadomość",
            prepareMessage
        );

        addButton(
            panel,
            "lowca-v63-sent",
            "Wysłano — następna oferta",
            () => finishCurrent("sent")
        );

        addButton(
            panel,
            "lowca-v63-skip",
            "Pomiń — następna oferta",
            () => finishCurrent("skip")
        );

        document.body.appendChild(panel);
        renderFlipHub();
        updateCount();
    }

    function start() {
        createPanel();

        if (/\/d\/oferta\//.test(location.pathname)) {
            const item = enrichCurrentItem(findOfferData() || getCurrentItem());

            if (item) {
                write(CURRENT_KEY, item);

                setStatus(
                    `Otwarta oferta: ${item.title || location.pathname}. ` +
                    "Uruchamiam sprawdzanie formularza…"
                );

                prepareMessage();
            } else {
                setStatus(
                    "Otwarta oferta, ale nie ma jej w kolejce. Kliknij „Spróbuj " +
                    "uzupełnić wiadomość”, aby sprawdzić ją ponownie; do wyceny " +
                    "potrzebny jest rozpoznany model i pamięć."
                );
            }
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();