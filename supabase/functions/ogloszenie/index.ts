// Edge Function "ogloszenie": Claude Sonnet pisze ogłoszenie OLX dla telefonu.
// Klucz Anthropic jest tylko tutaj (sekret ANTHROPIC_API_KEY), nigdy na stronie.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import Anthropic from "npm:@anthropic-ai/sdk@1.9.0";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const DOZWOLONE = ["https://p4ek.github.io", "http://localhost:8090", "http://127.0.0.1:8090"];

function cors(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": DOZWOLONE.includes(origin) ? origin : DOZWOLONE[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

function odpowiedz(req: Request, status: number, dane: unknown) {
  return new Response(JSON.stringify(dane), {
    status,
    headers: { ...cors(req), "Content-Type": "application/json" },
  });
}

const tekst = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

const SYSTEM = `Piszesz ogłoszenia sprzedaży używanych iPhone'ów na OLX dla osoby, która kupuje, sprawdza i odsprzedaje telefony.

Zasady:
- Pisz po polsku, naturalnie, jak prywatny sprzedawca, który zna się na rzeczy. Bez marketingowego zadęcia, bez wykrzykników co zdanie, bez emoji.
- Opieraj się wyłącznie na podanych danych. Nie wymyślaj kondycji baterii, rys, zawartości zestawu, gwarancji ani historii telefonu. Czego nie ma w danych, tego nie piszesz.
- Możesz zawsze napisać, że telefon jest sprawdzony przed sprzedażą i nie ma blokady iCloud.
- Tytuł: maksymalnie 70 znaków, zaczyna się od modelu i pamięci, potem najmocniejszy konkret z notatek (np. bateria, stan), jeśli jest.
- Opis: 4–8 krótkich zdań w 2–4 akapitach. Najpierw model i pamięć, potem stan z notatek, na końcu odbiór osobisty albo wysyłka OLX i zaproszenie do kontaktu. Nie podawaj ceny w opisie.`;

const SCHEMAT = {
  type: "object",
  properties: {
    tytul: { type: "string", description: "Tytuł ogłoszenia, do 70 znaków" },
    opis: { type: "string", description: "Opis ogłoszenia, akapity rozdzielone pustą linią" },
  },
  required: ["tytul", "opis"],
  additionalProperties: false,
};

Deno.serve(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return odpowiedz(req, 405, { blad: "Tylko POST" });

  // Bramka Supabase przepuszcza też sam klucz anon; tu wymagamy zalogowanego użytkownika
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data: { user } } = await supabase.auth.getUser(token);
  if (!user) return odpowiedz(req, 401, { blad: "Zaloguj się ponownie." });

  if (!Deno.env.get("ANTHROPIC_API_KEY")) {
    return odpowiedz(req, 503, { blad: "Brak klucza ANTHROPIC_API_KEY w sekretach funkcji." });
  }

  let wejscie: Record<string, unknown>;
  try {
    wejscie = await req.json();
  } catch {
    return odpowiedz(req, 400, { blad: "Niepoprawne dane." });
  }
  const model = tekst(wejscie.model, 60);
  if (!model) return odpowiedz(req, 400, { blad: "Brak modelu telefonu." });
  const dane = [
    `Model: ${model}`,
    `Pamięć: ${tekst(wejscie.pamiec, 20) || "nie podano"}`,
    `Notatki sprzedawcy o stanie: ${tekst(wejscie.notatki, 1500) || "brak"}`,
  ].join("\n");

  const client = new Anthropic();
  try {
    const wynik = await client.beta.messages.create({
      model: "claude-sonnet-5-5",
      max_tokens: 4000,
      system: SYSTEM,
      messages: [{ role: "user", content: `Napisz ogłoszenie dla tego telefonu.\n\n${dane}` }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMAT } },
      // Gdy klasyfikator bezpieczeństwa odmówi, API samo powtarza prośbę na modelu zapasowym
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    });

    if (wynik.stop_reason === "refusal") {
      return odpowiedz(req, 422, { blad: "Model odmówił napisania tego ogłoszenia. Spróbuj zmienić notatki." });
    }
    if (wynik.stop_reason === "max_tokens") {
      return odpowiedz(req, 502, { blad: "Odpowiedź została ucięta. Spróbuj jeszcze raz." });
    }
    const json = wynik.content.find(b => b.type === "text")?.text;
    if (!json) return odpowiedz(req, 502, { blad: "Pusta odpowiedź modelu." });
    const { tytul, opis } = JSON.parse(json);
    return odpowiedz(req, 200, { tytul: String(tytul).slice(0, 70), opis: String(opis) });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      return odpowiedz(req, 503, { blad: "Klucz Anthropic jest nieprawidłowy." });
    }
    if (e instanceof Anthropic.RateLimitError) {
      return odpowiedz(req, 429, { blad: "Za dużo zapytań naraz. Spróbuj za chwilę." });
    }
    if (e instanceof Anthropic.APIError) {
      console.error("Anthropic", e.status, e.message);
      return odpowiedz(req, 502, { blad: `Błąd Claude (${e.status ?? "sieć"}). Spróbuj jeszcze raz.` });
    }
    console.error(e);
    return odpowiedz(req, 500, { blad: "Nie udało się napisać ogłoszenia." });
  }
});
