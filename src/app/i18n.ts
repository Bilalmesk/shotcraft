/**
 * ShotCraft localization — translate a project's copy into other languages,
 * then export localized sets. Ships with templates + optional LibreTranslate
 * endpoint (user-provided).
 */

export interface Locale {
  code: string;
  name: string;
  flag: string;
}

export const LOCALES: Locale[] = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "ar", name: "العربية", flag: "🇸🇦" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "pt", name: "Português", flag: "🇧🇷" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "ja", name: "日本語", flag: "🇯🇵" },
  { code: "ko", name: "한국어", flag: "🇰🇷" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
  { code: "ru", name: "Русский", flag: "🇷🇺" },
  { code: "tr", name: "Türkçe", flag: "🇹🇷" },
  { code: "hi", name: "हिन्दी", flag: "🇮🇳" },
  { code: "id", name: "Indonesia", flag: "🇮🇩" },
  { code: "nl", name: "Nederlands", flag: "🇳🇱" },
  { code: "pl", name: "Polski", flag: "🇵🇱" }
];

export function isRtl(code: string): boolean {
  return ["ar", "he", "fa", "ur"].includes(code);
}

/**
 * Machine translation via a LibreTranslate-compatible endpoint.
 * The user supplies the URL; nothing leaves the browser otherwise.
 */
export async function translateText(
  texts: string[],
  target: string,
  endpoint: string,
  source = "auto"
): Promise<string[]> {
  if (!endpoint || target === "en") return texts;
  const out: string[] = [];
  for (const t of texts) {
    if (!t.trim()) { out.push(t); continue; }
    const res = await fetch(endpoint.replace(/\/$/, "") + "/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: t, source, target, format: "text" })
    });
    if (!res.ok) throw new Error(`Translate failed (${res.status})`);
    const data = (await res.json()) as { translatedText?: string };
    out.push(data.translatedText ?? t);
  }
  return out;
}
