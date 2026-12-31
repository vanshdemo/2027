import { CONFIG } from './config.js';
import {
  LANDING_CONTENT,
  TOTAL_PAGES,
  loadPagesLayout,
  getProposalPages,
  getCelebrationContent,
  getPageById,
} from './pagesData.js';
import { appState, VALID_VIEWS } from './state.js';
import {
  initEffects,
  triggerKissBurst,
  triggerCelebration,
  triggerPopupShake,
  clearEffects,
} from './effects.js';

const preloadedCache = new Map();
let activeRunawayBtn = null;

function cleanupRunawayBtn() {
  if (activeRunawayBtn) {
    activeRunawayBtn.remove();
    activeRunawayBtn = null;
  }
}

function rectsOverlap(a, b, pad = 0) {
  return !(
    a.right + pad <= b.left ||
    a.left - pad >= b.right ||
    a.bottom + pad <= b.top ||
    a.top - pad >= b.bottom
  );
}

function pickSafeRunawayPosition(btnWidth, btnHeight, yesRect, prevPos) {
  const shell = document.getElementById('app')?.getBoundingClientRect();
  const edgePad = 16;
  const yesPad = 18;

  const minX = Math.max(edgePad, shell ? shell.left + edgePad : edgePad);
  const maxX = Math.max(
    minX,
    Math.min(window.innerWidth - edgePad, shell ? shell.right - edgePad : window.innerWidth - edgePad) - btnWidth
  );
  const minY = Math.max(edgePad, shell ? shell.top + edgePad : edgePad);
  const maxY = Math.max(
    minY,
    Math.min(window.innerHeight - edgePad, shell ? shell.bottom - edgePad : window.innerHeight - edgePad) - btnHeight
  );

  let fallback = { x: minX, y: minY };
  for (let attempt = 0; attempt < 48; attempt += 1) {
    const x = minX + Math.random() * (maxX - minX);
    const y = minY + Math.random() * (maxY - minY);
    const candidate = { left: x, top: y, right: x + btnWidth, bottom: y + btnHeight };

    if (yesRect && rectsOverlap(candidate, yesRect, yesPad)) continue;
    fallback = { x, y };

    if (!prevPos) return { x, y };
    const dist = Math.hypot(x - prevPos.x, y - prevPos.y);
    if (dist >= 75) return { x, y };
  }

  return fallback;
}

const WASHI_COLORS = [
  'var(--color-washi-pink)',
  'var(--color-washi-gold)',
  'var(--color-washi-lavender)',
];

/**
 * Minimal DOM element helper (uses textContent to avoid HTML injection).
 */
function createEl(tag, { className, text, attrs, styles } = {}, children = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  if (attrs) {
    Object.entries(attrs).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        node.setAttribute(key, String(value));
      }
    });
  }
  if (styles) {
    Object.entries(styles).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (key.startsWith('--')) {
          node.style.setProperty(key, String(value));
        } else {
          node.style[key] = String(value);
        }
      }
    });
  }
  children.forEach((child) => {
    if (child) node.appendChild(child);
  });
  return node;
}

/**
 * Inline SVG fallback if an image ever fails to load.
 */
function createFallbackDataUri(label) {
  const safeLabel = String(label).replace(/[<>&"']/g, '');
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">
      <defs>
        <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#311b36"/>
          <stop offset="100%" stop-color="#1f1123"/>
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <text x="50%" y="48%" text-anchor="middle" fill="#f5cd82" font-family="sans-serif" font-size="18" font-weight="600">${safeLabel}</text>
      <text x="50%" y="56%" text-anchor="middle" fill="#e5cfd8" font-family="sans-serif" font-size="13">Loading photo…</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function createSafeImg(src, { alt, objectPosition, loading = 'eager', className } = {}) {
  const fallbackSrc = createFallbackDataUri(alt || 'Photo');
  const img = createEl('img', {
    className,
    attrs: {
      src: CONFIG.features.enableRealAssets && src ? src : fallbackSrc,
      alt: alt || '',
      loading,
      decoding: 'async',
    },
    styles: objectPosition ? { objectPosition } : undefined,
  });

  img.addEventListener(
    'error',
    () => {
      if (img.dataset.fallbackApplied === 'true') return;
      img.dataset.fallbackApplied = 'true';
      img.src = fallbackSrc;
    },
    { once: true }
  );

  return img;
}

/**
 * Background preloader for ALL images in assets/photos/, assets/photos/thumbs/,
 * and assets/stickers/. Prioritizes images actively referenced by pages-layout.json
 * so page flips are instantaneous with zero flicker.
 */
function preloadAssets() {
  if (!CONFIG.features.enablePreload || !CONFIG.features.enableRealAssets) {
    return;
  }

  const pages = getProposalPages();
  const celebration = getCelebrationContent();

  const priorityUrls = [
    ...pages.flatMap((page) => [
      page.hero.src,
      ...page.corners.map((c) => c.src),
      ...(page.stickerOverlay ? [page.stickerOverlay.src] : []),
    ]),
    celebration.hero.src,
    ...celebration.corners.map((c) => c.src),
    celebration.stickerOverlay.src,
    CONFIG.stickers.cry,
    CONFIG.stickers.kiss,
    CONFIG.stickers.kissHearts,
  ];

  const allLibraryUrls = [];
  for (let i = 1; i <= 20; i += 1) {
    allLibraryUrls.push(`${CONFIG.paths.photosDir}/her-${i}.jpg`);
    allLibraryUrls.push(`${CONFIG.paths.thumbsDir}/her-${i}.jpg`);
  }

  const queue = [...new Set([...priorityUrls, ...allLibraryUrls])];

  const enqueue = (url) => {
    if (!url || preloadedCache.has(url)) return;
    preloadedCache.set(url, 'loading');
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => preloadedCache.set(url, 'loaded');
    img.onerror = () => preloadedCache.set(url, 'missing');
    img.src = url;
  };

  // Load priority collage assets immediately, then warm the rest without blocking paint
  const priorityCount = new Set(priorityUrls).size;
  queue.slice(0, priorityCount).forEach(enqueue);

  const warmRemaining = () => queue.slice(priorityCount).forEach(enqueue);
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warmRemaining, { timeout: 1500 });
  } else {
    window.setTimeout(warmRemaining, 400);
  }
}

/**
 * Build the cohesive 4-photo Scrapbook / Polaroid Collage stage
 * shared by Proposal Pages 1–8 and the Celebration Screen.
 */
function buildCollageStage({
  hero,
  corners,
  alt,
  orientation = 'portrait',
  heartfelt = false,
  isCelebration = false,
  stickerOverlay = null,
}) {
  const stageClasses = [
    'collage-stage',
    `collage-stage--${orientation}`,
    heartfelt ? 'collage-stage--heartfelt' : '',
    isCelebration ? 'collage-stage--celebration' : '',
    stickerOverlay?.position === 'bottom-right' ? 'collage-stage--with-cry' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const heroFrame = createEl(
    'div',
    { className: 'hero-frame anim-hero-enter' },
    [
      createSafeImg(hero.src, {
        alt,
        objectPosition: hero.objectPosition,
      }),
    ]
  );

  const polaroidEls = corners.slice(0, 3).map((corner, index) => {
    const tapeColor = WASHI_COLORS[index % WASHI_COLORS.length];
    const tapeRot = index % 2 === 0 ? '-4deg' : '4deg';
    const staggerMs = 90 + index * 85;
    const floatDur = `${(3.8 + index * 0.45).toFixed(2)}s`;

    return createEl(
      'div',
      {
        className: `polaroid polaroid--${corner.position} anim-polaroid-enter`,
        styles: {
          '--polaroid-rot': `${corner.rotationDeg}deg`,
          '--stagger': `${staggerMs}ms`,
          '--float-dur': floatDur,
        },
      },
      [
        createEl('span', {
          className: 'polaroid__tape',
          styles: {
            '--tape-color': tapeColor,
            '--tape-rot': tapeRot,
          },
          attrs: { 'aria-hidden': 'true' },
        }),
        createEl('div', { className: 'polaroid__photo' }, [
          createSafeImg(corner.src, {
            alt: 'Sweet photo memory',
            objectPosition: 'center center',
          }),
        ]),
      ]
    );
  });

  const children = [heroFrame, ...polaroidEls];

  if (stickerOverlay?.src) {
    const animClass =
      stickerOverlay.animation === 'happy-pop-bounce'
        ? 'anim-happy-pop-bounce'
        : 'anim-gentle-bounce';

    const stickerEl = createEl(
      'div',
      {
        className: `sticker-overlay sticker-overlay--${stickerOverlay.position} ${animClass}`,
        attrs: { 'aria-hidden': 'true' },
      },
      [
        createSafeImg(stickerOverlay.src, {
          alt: '',
          loading: 'eager',
        }),
      ]
    );
    children.push(stickerEl);
  }

  return createEl('div', { className: stageClasses }, children);
}

/**
 * View 1: Landing Page (Name Trap)
 * STRICT RULE: Completely clean and mysterious — NO photos of her.
 */
function renderLanding(container) {
  const input = createEl('input', {
    className: 'trap-input',
    attrs: {
      id: 'name-trap-input',
      type: 'text',
      placeholder: LANDING_CONTENT.inputPlaceholder,
      readonly: 'readonly',
      inputmode: 'none',
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      'aria-label': LANDING_CONTENT.inputLabel,
    },
  });

  const triggerTrap = (event) => {
    event.preventDefault();
    input.blur();
    if (!appState.getState().popupOpen) {
      appState.openPopup();
    }
  };

  input.addEventListener('touchstart', triggerTrap, { passive: false });
  input.addEventListener('click', triggerTrap);
  input.addEventListener('focus', triggerTrap);
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') return;
    triggerTrap(event);
  });

  const continueBtn = createEl('button', {
    className: 'btn btn-primary anim-pulse',
    text: LANDING_CONTENT.ctaText,
    attrs: { type: 'button', id: 'landing-continue-btn' },
  });
  continueBtn.addEventListener('click', () => {
    appState.startProposal();
  });

  const form = createEl('div', { className: 'trap-form' }, [
    createEl('label', {
      className: 'trap-label',
      text: LANDING_CONTENT.inputLabel,
      attrs: { for: 'name-trap-input' },
    }),
    createEl('div', { className: 'trap-input-wrap' }, [
      input,
      createEl('span', {
        className: 'trap-input-icon',
        text: '💌',
        attrs: { 'aria-hidden': 'true' },
      }),
    ]),
    continueBtn,
  ]);

  const card = createEl('div', { className: 'card card--landing anim-view-enter' }, [
    createEl('div', {
      className: 'landing-emblem anim-float-slow',
      text: '✨',
      attrs: { 'aria-hidden': 'true' },
    }),
    createEl('p', { className: 'card-eyebrow', text: LANDING_CONTENT.eyebrow }),
    createEl('h1', {
      className: 'card-title card-title--gradient',
      text: LANDING_CONTENT.title,
    }),
    createEl('div', { className: 'card-divider', attrs: { 'aria-hidden': 'true' } }),
    createEl('p', { className: 'card-body', text: LANDING_CONTENT.subtitle }),
    form,
    createEl('p', { className: 'landing-hint', text: LANDING_CONTENT.hint }),
  ]);

  container.replaceChildren(card);
}

/**
 * View 2: 8-Page Proposal Loop (4 photos of her on every single page)
 */
function renderProposal(container, state) {
  cleanupRunawayBtn();
  const page = getPageById(state.currentPage);
  if (!page) return;

  const yesBtn = createEl('button', {
    className: 'btn btn-primary',
    text: page.yesText,
    attrs: { type: 'button', id: 'btn-yes' },
  });
  yesBtn.addEventListener('click', () => {
    cleanupRunawayBtn();
    const celebration = getCelebrationContent();

    triggerKissBurst({
      origin: yesBtn,
      stickerSrc: CONFIG.stickers.kissHearts,
    });

    appState.registerYesClick();

    triggerCelebration({
      assets: celebration.floatingRainAssets,
    });
  });

  const maxDodges = Number(page.runawayClicks) || 0;
  let dodgesUsed = 0;
  let lastPos = null;
  let detached = false;

  const noBtn = createEl('button', {
    className: 'btn btn-secondary',
    text: page.noText,
    attrs: { type: 'button', id: 'btn-no' },
  });

  noBtn.addEventListener('click', () => {
    if (dodgesUsed < maxDodges) {
      dodgesUsed += 1;

      if (!detached) {
        const startRect = noBtn.getBoundingClientRect();
        const spacer = createEl('div', {
          className: 'btn-slot-spacer',
          attrs: { 'aria-hidden': 'true' },
        });
        noBtn.replaceWith(spacer);

        noBtn.classList.add('btn-runaway');
        noBtn.style.left = `${Math.round(startRect.left)}px`;
        noBtn.style.top = `${Math.round(startRect.top)}px`;
        document.body.appendChild(noBtn);
        activeRunawayBtn = noBtn;
        detached = true;

        // Shrink-wrap measurement at natural compact width before jumping
        const compactRect = noBtn.getBoundingClientRect();
        const clampedStartX = Math.max(16, Math.min(window.innerWidth - compactRect.width - 16, startRect.left + (startRect.width - compactRect.width) / 2));
        noBtn.style.left = `${Math.round(clampedStartX)}px`;
        lastPos = { x: clampedStartX, y: startRect.top };
      }

      const btnRect = noBtn.getBoundingClientRect();
      const yesRect = yesBtn.getBoundingClientRect();
      const nextPos = pickSafeRunawayPosition(btnRect.width, btnRect.height, yesRect, lastPos);
      lastPos = nextPos;

      window.requestAnimationFrame(() => {
        noBtn.style.left = `${Math.round(nextPos.x)}px`;
        noBtn.style.top = `${Math.round(nextPos.y)}px`;
        noBtn.classList.remove('anim-dodge-pop');
        void noBtn.offsetWidth;
        noBtn.classList.add('anim-dodge-pop');
      });
      return;
    }

    cleanupRunawayBtn();
    appState.registerNoClick();
  });

  const header = createEl('div', { className: 'card-header' }, [
    createEl('p', {
      className: 'card-eyebrow',
      text: page.eyebrow,
    }),
  ]);

  const collage = buildCollageStage({
    hero: page.hero,
    corners: page.corners,
    alt: page.alt,
    orientation: page.orientation,
    heartfelt: page.heartfelt,
    stickerOverlay: page.stickerOverlay,
  });

  const copy = createEl('div', { className: 'card-copy' }, [
    page.title
      ? createEl('h2', {
          className: `card-title card-title--compact${page.heartfelt ? ' card-title--gradient' : ''}`,
          text: page.title,
        })
      : null,
    createEl('p', {
      className: page.heartfelt ? 'card-body card-body--heartfelt' : 'card-body card-body--caption',
      text: page.caption,
    }),
  ]);

  const card = createEl(
    'div',
    {
      className: 'card card--proposal anim-view-enter',
      attrs: { 'data-page': String(page.id) },
    },
    [header, collage, copy, createEl('div', { className: 'actions' }, [yesBtn, noBtn])]
  );

  container.replaceChildren(card);
}

/**
 * View 3: Celebration Screen (4 photos of her + kissing baby sticker + rain)
 */
function renderCelebration(container) {
  cleanupRunawayBtn();
  const celebration = getCelebrationContent();

  const replayBtn = createEl('button', {
    className: 'btn btn-ghost',
    text: celebration.replayText,
    attrs: { type: 'button', id: 'btn-replay' },
  });
  replayBtn.addEventListener('click', () => {
    clearEffects();
    appState.reset();
  });

  const collage = buildCollageStage({
    hero: celebration.hero,
    corners: celebration.corners,
    alt: celebration.alt,
    orientation: celebration.orientation,
    isCelebration: true,
    stickerOverlay: celebration.stickerOverlay,
  });

  const titleEl = createEl('h1', { className: 'card-title card-title--gradient' }, [
    document.createTextNode('Yay! Best Start Ever '),
    createEl('span', { className: 'emoji-natural', text: '❤️' }),
  ]);

  const card = createEl('div', { className: 'card card--celebration anim-view-enter' }, [
    createEl('div', { className: 'card-header' }, [
      createEl('p', { className: 'card-eyebrow', text: celebration.eyebrow }),
    ]),
    collage,
    createEl('div', { className: 'card-copy' }, [
      titleEl,
      createEl('p', {
        className: 'card-body card-body--heartfelt',
        text: celebration.message,
      }),
    ]),
    createEl('div', { className: 'actions' }, [replayBtn]),
  ]);

  container.replaceChildren(card);
}

/**
 * Name Trap Modal (shown immediately when she taps/focuses the landing input)
 */
function renderModal(modalRoot, state) {
  const shouldShow = state.currentView === 'landing' && state.popupOpen;

  modalRoot.hidden = !shouldShow;
  if (!shouldShow) {
    modalRoot.replaceChildren();
    return;
  }

  const dismiss = () => {
    appState.dismissPopup();
    const continueBtn = document.getElementById('landing-continue-btn');
    continueBtn?.focus({ preventScroll: true });
  };

  const backdrop = createEl('div', { className: 'modal-backdrop' });
  backdrop.addEventListener('click', dismiss);

  const closeBtn = createEl('button', {
    className: 'modal-close',
    text: '×',
    attrs: {
      type: 'button',
      id: 'modal-close-btn',
      'aria-label': LANDING_CONTENT.trapModal.closeAriaLabel,
    },
  });
  closeBtn.addEventListener('click', dismiss);

  const okBtn = createEl('button', {
    className: 'btn btn-primary',
    text: LANDING_CONTENT.trapModal.buttonText,
    attrs: { type: 'button' },
  });
  okBtn.addEventListener('click', dismiss);

  const shell = createEl('div', { className: 'modal-shell anim-burst-pop' }, [
    closeBtn,
    createEl('div', {
      className: 'modal-emoji',
      text: LANDING_CONTENT.trapModal.emoji,
      attrs: { 'aria-hidden': 'true' },
    }),
    createEl('p', {
      className: 'modal-message',
      text: LANDING_CONTENT.trapModal.message,
    }),
    okBtn,
  ]);

  modalRoot.replaceChildren(backdrop, shell);
  triggerPopupShake(shell);
  closeBtn.focus({ preventScroll: true });
}

function renderScaffoldBar(barEl, state) {
  if (!CONFIG.features.showScaffoldDebug) {
    barEl.hidden = true;
    return;
  }

  barEl.hidden = false;
  const meta = createEl('div', { className: 'scaffold-meta' }, [
    createEl('span', { className: 'scaffold-pill', text: `view: ${state.currentView}` }),
    createEl('span', {
      className: 'scaffold-pill',
      text: `page: ${state.currentPage}/${TOTAL_PAGES}`,
    }),
    createEl('span', { className: 'scaffold-pill', text: `no: ${state.noClickCount}` }),
  ]);

  const resetBtn = createEl('button', {
    className: 'btn btn-ghost btn-sm',
    text: 'Reset',
    attrs: { type: 'button' },
  });
  resetBtn.addEventListener('click', () => {
    clearEffects();
    appState.reset();
  });

  barEl.replaceChildren(meta, resetBtn);
}

function createViewElements() {
  return {
    landing: document.getElementById('view-landing'),
    proposal: document.getElementById('view-proposal'),
    celebration: document.getElementById('view-celebration'),
    modalRoot: document.getElementById('modal-root'),
    effectsLayer: document.getElementById('effects-layer'),
    scaffoldBar: document.getElementById('scaffold-bar'),
  };
}

async function initApp() {
  const views = createViewElements();
  initEffects(views.effectsLayer);

  try {
    await loadPagesLayout();
  } catch (err) {
    console.error('[app] Failed to load assets/pages-layout.json:', err);
  }

  // Allow Escape key to dismiss the Name Trap modal
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && appState.getState().popupOpen) {
      appState.dismissPopup();
    }
  });

  let lastRenderedView = null;
  let lastRenderedPage = null;

  const render = (state) => {
    VALID_VIEWS.forEach((viewName) => {
      const mount = views[viewName];
      if (!mount) return;
      mount.hidden = state.currentView !== viewName;
    });

    const viewChanged = state.currentView !== lastRenderedView;
    const pageChanged = state.currentPage !== lastRenderedPage;

    if (state.currentView === 'landing' && views.landing && (viewChanged || !views.landing.hasChildNodes())) {
      renderLanding(views.landing);
    } else if (state.currentView === 'proposal' && views.proposal && (viewChanged || pageChanged)) {
      renderProposal(views.proposal, state);
    } else if (state.currentView === 'celebration' && views.celebration && viewChanged) {
      renderCelebration(views.celebration, state);
    }

    lastRenderedView = state.currentView;
    lastRenderedPage = state.currentPage;

    if (views.modalRoot) renderModal(views.modalRoot, state);
    if (views.scaffoldBar) renderScaffoldBar(views.scaffoldBar, state);
  };

  appState.subscribe(render);
  render(appState.getState());
  preloadAssets();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp, { once: true });
} else {
  initApp();
}
