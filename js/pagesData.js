import { CONFIG } from './config.js';

/**
 * Single source of truth for copy, media paths, focal points, polaroid corners,
 * rotations, and sticker overlays — loaded directly from assets/pages-layout.json.
 *
 * Strict Visual Rule:
 * - LANDING_CONTENT has NO photo of her.
 * - Every proposal page (1..8) and the Celebration screen display 4 photos of her.
 */
export const LANDING_CONTENT = {
  eyebrow: `New Year ${CONFIG.app.year}`,
  title: 'A Little New Year 2027 Note',
  subtitle: 'Someone has been meaning to ask you something special before midnight.',
  inputLabel: 'Your name',
  inputPlaceholder: 'Enter your name',
  ctaText: 'Continue',
  hint: 'Tap continue when you’re ready ✨',
  trapModal: {
    emoji: '😌❤️',
    message: 'Seriously! You think you have to enter your name? I made this for you ❤️',
    closeAriaLabel: 'Close popup',
    buttonText: 'Okay, fine 😄',
  },
};

/**
 * Supplementary editorial copy / orientation hints keyed by page number.
 * Hero images, object positions, corner thumbnails, rotations, captions,
 * stickers, and button labels come from assets/pages-layout.json.
 */
const PAGE_META = {
  1: {
    eyebrow: 'Since February ✨',
    title: 'My Favorite Beginning',
    orientation: 'portrait',
    heartfelt: true,
    message:
      'I’m so grateful you replied to my story back in February. Talking to you regularly since then has been the best part of my year. Will you end this year and begin every year together with me? ❤️',
    alt: 'Her holding a bouquet of pink and white roses',
  },
  2: {
    eyebrow: 'Pretty Please',
    title: 'Wait a second…',
    orientation: 'portrait',
    alt: 'Warm portrait of her smiling softly',
  },
  3: {
    eyebrow: 'One More Look',
    title: 'Don’t rush it',
    orientation: 'portrait',
    alt: 'Her in a red lehenga surrounded by festive lights',
  },
  4: {
    eyebrow: 'Think Again',
    title: 'Really? 🥹',
    orientation: 'portrait',
    alt: 'Her smiling under a white archway in a pink dress',
  },
  5: {
    eyebrow: 'Just Checking',
    title: 'Hold on 👀',
    orientation: 'portrait',
    runawayClicks: 3,
    alt: 'Mirror selfie of her in a white puffer jacket and glasses',
  },
  6: {
    eyebrow: 'Serious Offer',
    title: 'Think of the perks',
    orientation: 'portrait',
    alt: 'Her in warm evening lighting wearing a tie-dye dress',
  },
  7: {
    eyebrow: 'Low Battery Alert',
    title: 'Critical situation',
    orientation: 'landscape',
    runawayClicks: 4,
    alt: 'Close-up smiling portrait of her',
  },
  8: {
    eyebrow: 'Just One More',
    title: 'One last thing…',
    orientation: 'landscape',
    alt: 'Sunlit portrait of her in an embroidered outfit',
  },
};

const CELEBRATION_META = {
  eyebrow: `Happy New Year ${CONFIG.app.year} ✨`,
  title: 'Yay! Best Start Ever ❤️',
  message:
    'Thank you for being the best part of my year since that February story reply. Here’s to ending every year and beginning every new one together — Happy New Year 2027, my favorite person! 🥂💋',
  replayText: 'Replay from the start',
  alt: 'Evening portrait of her in a red dress',
  orientation: 'landscape',
};

/**
 * Normalize a relative asset path from JSON to ensure consistent `./` prefix.
 */
function normalizeAssetPath(src) {
  if (!src) return '';
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:') || src.startsWith('./')) {
    return src;
  }
  return `./${src.replace(/^\/+/, '')}`;
}

function hydratePage(raw) {
  const meta = PAGE_META[raw.page] ?? {};
  return {
    id: raw.page,
    vibe: raw.vibe ?? '',
    eyebrow: meta.eyebrow ?? `Page ${raw.page}`,
    title: meta.title ?? '',
    caption: raw.caption ?? meta.message ?? '',
    heartfelt: Boolean(meta.heartfelt),
    orientation: meta.orientation ?? 'portrait',
    alt: meta.alt ?? `Photo of her on page ${raw.page}`,
    hero: {
      src: normalizeAssetPath(raw.hero?.src),
      objectPosition: raw.hero?.objectPosition ?? '50% 22%',
    },
    corners: (raw.corners ?? []).map((corner, idx) => ({
      src: normalizeAssetPath(corner.src),
      position: corner.position ?? 'top-left',
      rotationDeg: typeof corner.rotationDeg === 'number' ? corner.rotationDeg : idx % 2 === 0 ? -7 : 7,
    })),
    stickerOverlay: raw.stickerOverlay
      ? {
          src: normalizeAssetPath(raw.stickerOverlay.src),
          position: raw.stickerOverlay.position ?? 'bottom-right',
          animation: raw.stickerOverlay.animation ?? 'gentle-bounce',
        }
      : null,
    yesText: raw.yesText ?? 'Yes ❤️',
    noText: raw.noText ?? 'No',
    runawayClicks: typeof raw.runawayClicks === 'number' ? raw.runawayClicks : meta.runawayClicks ?? 0,
  };
}

function hydrateCelebration(raw) {
  return {
    ...CELEBRATION_META,
    hero: {
      src: normalizeAssetPath(raw?.hero?.src ?? 'assets/photos/her-9.jpg'),
      objectPosition: raw?.hero?.objectPosition ?? '52% 38%',
    },
    corners: (raw?.corners ?? []).map((corner, idx) => ({
      src: normalizeAssetPath(corner.src),
      position: corner.position ?? 'top-left',
      rotationDeg: typeof corner.rotationDeg === 'number' ? corner.rotationDeg : idx % 2 === 0 ? -8 : 8,
    })),
    stickerOverlay: raw?.stickerOverlay
      ? {
          src: normalizeAssetPath(raw.stickerOverlay.src),
          position: raw.stickerOverlay.position ?? 'bottom-right-center',
          animation: raw.stickerOverlay.animation ?? 'happy-pop-bounce',
        }
      : {
          src: CONFIG.stickers.kiss,
          position: 'bottom-right-center',
          animation: 'happy-pop-bounce',
        },
    floatingRainAssets: (raw?.floatingRainAssets ?? [
      'assets/stickers/kiss-hearts.png',
      '😘',
      '💋',
      '❤️',
      '🥰',
    ]).map((item) => (item.includes('/') ? normalizeAssetPath(item) : item)),
  };
}

let loadedPages = [];
let loadedCelebration = hydrateCelebration(null);
let layoutPromise = null;

/**
 * Load assets/pages-layout.json once as the single source of truth.
 */
export async function loadPagesLayout() {
  if (layoutPromise) return layoutPromise;

  layoutPromise = (async () => {
    const response = await fetch(CONFIG.paths.layoutJson, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Failed to load ${CONFIG.paths.layoutJson}: HTTP ${response.status}`);
    }
    const json = await response.json();
    loadedPages = (json.proposalPages ?? []).map(hydratePage);
    loadedCelebration = hydrateCelebration(json.celebrationScreen);
    return {
      pages: loadedPages,
      celebration: loadedCelebration,
      designNotes: json.designNotes ?? {},
    };
  })();

  return layoutPromise;
}

export const TOTAL_PAGES = 8;

export function getProposalPages() {
  return loadedPages;
}

export function getCelebrationContent() {
  return loadedCelebration;
}

export function getPageById(id) {
  return loadedPages.find((page) => page.id === id) ?? loadedPages[0];
}
