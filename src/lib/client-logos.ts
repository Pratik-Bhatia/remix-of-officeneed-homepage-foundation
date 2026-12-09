/**
 * Real client logos (src/assets/client-logos), shared by the /clients page
 * and the homepage "Trusted by Companies Across India" strip.
 *
 * Only files matched to a name in CLIENT_LOGO_NAMES are treated as
 * confirmed clients. Two files in the folder have no name entry and are
 * deliberately NOT shown on the homepage until the business confirms them:
 * "ChatGPT-Image-May-25-2026-...jpg" (a "Vertex Infracore" logo -- the
 * filename suggests it was AI-generated) and "banner more senors more
 * solution.png" (Banner Engineering).
 */
// Served from client-logos-web/: the same files resized to at most 600px wide
// (proportional) and re-encoded as WebP where that was smaller -- 1.29 MB ->
// 0.34 MB for 28 logos shown at most ~140px (strip) / ~240px (/clients) wide.
// The originals stay in client-logos/. `size` and `crop` below describe the
// originals; only their proportions are used, and resizing keeps those.
const logoModules = import.meta.glob("@/assets/client-logos-web/*.{png,jpg,jpeg,svg,webp}", { eager: true }) as Record<
  string,
  { default: string }
>;

export const CLIENT_LOGO_NAMES: Record<string, string> = {
  BAJAJFINSV: "Bajaj Finserv",
  "Bajaj-Allianz": "Bajaj Allianz Life Insurance",
  "Bank-of-Baroda": "Bank of Baroda",
  "DY patil": "DY Patil International University",
  Godrej: "Godrej Properties",
  "Mega-Fibre": "Mega Fibre",
  Physcis: "Physics Wallah",
  Roche: "Roche",
  Symbiosis: "Symbiosis",
  Thermax: "Thermax",
  "alfa-laval": "Alfa Laval",
  "bal-raksha": "Bal Raksha Bharat",
  ccpl: "CCPL",
  cenomi: "Cenomi",
  "cocoa melts": "Cocoa Melts",
  "deutsche-bank": "Deutsche Bank",
  hdfc: "HDFC Bank",
  "jw marriot": "JW Marriott",
  kawasaki: "Kawasaki",
  sidbi: "SIDBI",
  nippon: "Nippon India Mutual Fund",
  "pune metro": "Pune Metro",
  sbi: "State Bank of India",
  siemens: "Siemens",
  "tata-aig": "Tata AIG",
  wendy: "Wendy's",
};

/**
 * Measured artwork of each logo file (pixels, not guesses): `size` is the
 * file's natural width x height; `crop` is the empty margin around the actual
 * mark as fractions of that size [top, right, bottom, left], already including
 * a 2% safety margin; `ink` is how much of the cropped box the mark fills
 * (0.96 = a solid block, 0.14 = thin line-art). Many files carry large built-in
 * padding (Siemens is 84% empty space vertically), so sizing the files
 * themselves can't produce consistent logos. Re-measure if a file is replaced.
 */
export type LogoArt = { size: [number, number]; crop: [number, number, number, number]; ink: number };

export const CLIENT_LOGO_ART: Record<string, LogoArt> = {
  "Bajaj Finserv": { size: [1544, 672], crop: [0, 0, 0, 0], ink: 0.43 },
  "Bajaj Allianz Life Insurance": { size: [1875, 190], crop: [0, 0, 0, 0], ink: 0.37 },
  "Bank of Baroda": { size: [3840, 2160], crop: [0.225, 0, 0.269, 0], ink: 0.38 },
  "DY Patil International University": { size: [200, 200], crop: [0.022, 0.062, 0.022, 0.062], ink: 0.29 },
  "Godrej Properties": { size: [1150, 608], crop: [0.252, 0.047, 0.252, 0.048], ink: 0.2 },
  "Mega Fibre": { size: [1024, 326], crop: [0, 0, 0, 0], ink: 0.18 },
  "Physics Wallah": { size: [720, 257], crop: [0.003, 0, 0, 0], ink: 0.45 },
  Roche: { size: [800, 416], crop: [0, 0, 0, 0], ink: 0.23 },
  Symbiosis: { size: [600, 600], crop: [0.209, 0.094, 0.254, 0.089], ink: 0.23 },
  Thermax: { size: [3000, 2000], crop: [0.153, 0.312, 0.153, 0.312], ink: 0.61 },
  "Alfa Laval": { size: [2400, 1382], crop: [0.223, 0.079, 0.303, 0.079], ink: 0.14 },
  "Bal Raksha Bharat": { size: [1300, 800], crop: [0.03, 0.022, 0.03, 0.018], ink: 0.36 },
  CCPL: { size: [624, 601], crop: [0, 0, 0, 0], ink: 0.96 },
  Cenomi: { size: [1576, 791], crop: [0, 0, 0, 0], ink: 0.25 },
  "Cocoa Melts": { size: [1200, 628], crop: [0.336, 0, 0.338, 0], ink: 0.39 },
  "Deutsche Bank": { size: [320, 320], crop: [0.276, 0.032, 0.279, 0.032], ink: 0.21 },
  "HDFC Bank": { size: [600, 600], crop: [0.361, 0.032, 0.347, 0.049], ink: 0.61 },
  "JW Marriott": { size: [220, 110], crop: [0.118, 0.136, 0.118, 0.141], ink: 0.23 },
  Kawasaki: { size: [1200, 1088], crop: [0.347, 0, 0.336, 0], ink: 0.8 },
  SIDBI: { size: [500, 183], crop: [0, 0, 0, 0], ink: 0.27 },
  "Nippon India Mutual Fund": { size: [1220, 482], crop: [0, 0, 0, 0], ink: 0.23 },
  "Pune Metro": { size: [1200, 1200], crop: [0.134, 0.239, 0.134, 0.239], ink: 0.33 },
  "State Bank of India": { size: [1280, 800], crop: [0.209, 0.014, 0.209, 0.014], ink: 0.63 },
  Siemens: { size: [4096, 4096], crop: [0.422, 0.091, 0.422, 0.091], ink: 0.55 },
  "Tata AIG": { size: [720, 378], crop: [0.246, 0.356, 0.244, 0.36], ink: 0.6 },
  "Wendy's": { size: [668, 407], crop: [0.088, 0.251, 0.112, 0.299], ink: 0.43 },
};

/**
 * Display box (CSS px at desktop scale) for a logo's visible mark, sized for
 * equal *perceived* weight rather than equal height: every mark gets roughly
 * the same area, so wide wordmarks become wider (up to maxW) and square/tall
 * marks are held lower; dense solid marks get a little less area and thin
 * line-art a little more. Width/height always keep the mark's true ratio.
 */
export const LOGO_SIZING = { area: 3000, maxH: 36, squareMaxH: 35, maxW: 140 } as const;

export function logoBox(art: LogoArt): { width: number; height: number } {
  const [t, r, b, l] = art.crop;
  const ratio = (art.size[0] * (1 - l - r)) / (art.size[1] * (1 - t - b));
  const weight = Math.min(1.2, Math.max(0.8, (0.35 / art.ink) ** 0.5));
  const cap = ratio < 1.3 ? LOGO_SIZING.squareMaxH : LOGO_SIZING.maxH;
  let height = Math.min(cap, Math.sqrt((LOGO_SIZING.area * weight) / ratio));
  if (height * ratio > LOGO_SIZING.maxW) height = LOGO_SIZING.maxW / ratio;
  return { width: Math.round(height * ratio * 10) / 10, height: Math.round(height * 10) / 10 };
}

export type ClientLogo = { src: string; name: string; art?: LogoArt | undefined };

/** Every logo file in the folder, in file order (name is "" when unmatched). */
export const ALL_CLIENT_LOGOS: ClientLogo[] = Object.entries(logoModules).map(([path, mod]) => {
  const file = path.split("/").pop() ?? "";
  const key = Object.keys(CLIENT_LOGO_NAMES).find((k) => file.toLowerCase().includes(k.toLowerCase()));
  const name = key ? CLIENT_LOGO_NAMES[key]! : "";
  return { src: mod.default, name, art: CLIENT_LOGO_ART[name] };
});

/** Confirmed clients only: logos matched to a name. */
export const NAMED_CLIENT_LOGOS: ClientLogo[] = ALL_CLIENT_LOGOS.filter((logo) => logo.name !== "");
