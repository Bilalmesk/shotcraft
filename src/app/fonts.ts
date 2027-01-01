/**
 * Self-hosted font loader for the browser. Fonts ship in public/fonts and are
 * registered with the FontFace API so canvas can render them.
 */

export interface FontDef {
  family: string;
  url: string;
  weight: string;
  style?: string;
}

const FONTS: FontDef[] = [
  { family: "Inter", url: "fonts/Inter-Variable.ttf", weight: "100 900" },
  { family: "Noto Sans Arabic", url: "fonts/NotoSansArabic-Variable.ttf", weight: "100 900" },
  { family: "Noto Sans Hebrew", url: "fonts/NotoSansHebrew-Variable.ttf", weight: "100 900" },
  { family: "Space Grotesk", url: "fonts/SpaceGrotesk-Variable.ttf", weight: "300 700" },
  { family: "Playfair Display", url: "fonts/PlayfairDisplay-Variable.ttf", weight: "400 900" },
  { family: "Playfair Display", url: "fonts/PlayfairDisplay-Italic-Variable.ttf", weight: "400 900", style: "italic" },
  { family: "DM Serif Display", url: "fonts/DMSerifDisplay-Regular.ttf", weight: "400" },
  { family: "JetBrains Mono", url: "fonts/JetBrainsMono-Variable.ttf", weight: "100 800" },
  { family: "Caveat", url: "fonts/Caveat-Variable.ttf", weight: "400 700" },
  { family: "Archivo Black", url: "fonts/ArchivoBlack-Regular.ttf", weight: "400" },
  { family: "Poppins", url: "fonts/Poppins-Regular.ttf", weight: "400" },
  { family: "Poppins", url: "fonts/Poppins-SemiBold.ttf", weight: "600" },
  { family: "Poppins", url: "fonts/Poppins-ExtraBold.ttf", weight: "800" },
  { family: "Poppins", url: "fonts/Poppins-Black.ttf", weight: "900" }
];

let loaded = false;

export async function loadFonts(): Promise<Set<string>> {
  const families = new Set(FONTS.map((f) => f.family));
  if (loaded || typeof FontFace === "undefined") return families;

  const faces = FONTS.map(async (f) => {
    const face = new FontFace(f.family, `url("${f.url}")`, {
      weight: f.weight,
      style: f.style ?? "normal",
      display: "swap"
    });
    await face.load();
    (document.fonts as FontFaceSet).add(face);
  });

  await Promise.allSettled(faces);
  loaded = true;
  return families;
}

export function fontFamilies(): Set<string> {
  return new Set(FONTS.map((f) => f.family));
}
