import { CONFIG } from './config.js';

/**
 * Visual effects layer:
 * - Subtle ambient golden New Year sparkles across the backdrop.
 * - Radial kiss/heart burst on tapping "Yes".
 * - Continuous nonstop full-screen celebration shower mixing kiss emojis
 *   (😘, 💋, ❤️, 🥰) and floating/spinning assets/stickers/kiss-hearts.png.
 */
let effectsRoot = null;
let showerTimer = null;
let sideTimer = null;
let ambientSpawned = false;

const DEFAULT_RAIN_ASSETS = [
  CONFIG.stickers.kissHearts,
  '😘',
  '💋',
  '❤️',
  '🥰',
];

const MAX_ACTIVE_SHOWER_NODES = 65;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

function randomRange(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function isImageAsset(entry) {
  return typeof entry === 'string' && (entry.includes('/') || /\.(png|jpe?g|gif|webp)$/i.test(entry));
}

function trimExcessNodes() {
  if (!effectsRoot) return;
  const showerNodes = effectsRoot.querySelectorAll('.js-shower-particle');
  if (showerNodes.length > MAX_ACTIVE_SHOWER_NODES) {
    const excess = showerNodes.length - MAX_ACTIVE_SHOWER_NODES;
    for (let i = 0; i < excess; i += 1) {
      showerNodes[i].remove();
    }
  }
}

/**
 * Bind the full-viewport overlay layer and spawn gentle ambient sparkles.
 * @param {HTMLElement | null} containerEl
 */
export function initEffects(containerEl) {
  effectsRoot = containerEl;
  if (!effectsRoot || ambientSpawned || !CONFIG.features.enableEffects || prefersReducedMotion()) {
    return;
  }

  ambientSpawned = true;
  const sparkleCount = 16;
  for (let i = 0; i < sparkleCount; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'effect-particle effect-particle--sparkle js-ambient-sparkle';
    const size = randomRange(3, 6).toFixed(1);
    dot.style.setProperty('--size', `${size}px`);
    dot.style.left = `${randomRange(4, 96).toFixed(1)}%`;
    dot.style.top = `${randomRange(4, 94).toFixed(1)}%`;
    dot.style.animation = `ambientTwinkle ${randomRange(2.8, 5.4).toFixed(2)}s ease-in-out ${randomRange(0, 4).toFixed(2)}s infinite`;
    effectsRoot.appendChild(dot);
  }
}

function createShowerNode(asset, extraClass = '') {
  const isSticker = isImageAsset(asset);
  const el = document.createElement(isSticker ? 'img' : 'span');
  el.className = `effect-particle ${isSticker ? 'effect-particle--sticker' : 'effect-particle--emoji'} js-shower-particle ${extraClass}`.trim();

  if (isSticker) {
    el.src = asset;
    el.alt = '';
    el.decoding = 'async';
    el.width = 48;
    const width = Math.round(randomRange(34, 58));
    el.style.width = `${width}px`;
    el.style.height = 'auto';
  } else {
    el.textContent = asset;
    el.style.fontSize = `${Math.round(randomRange(22, 36))}px`;
  }

  return el;
}

function spawnBottomRiser(assets) {
  if (!effectsRoot) return;
  trimExcessNodes();

  // Give kiss-hearts.png a nice ~28% chance so it feels lush alongside emojis
  const stickerAssets = assets.filter(isImageAsset);
  const emojiAssets = assets.filter((a) => !isImageAsset(a));
  const useSticker = stickerAssets.length > 0 && (emojiAssets.length === 0 || Math.random() < 0.28);
  const asset = useSticker ? pickRandom(stickerAssets) : pickRandom(emojiAssets);

  const el = createShowerNode(asset);
  const duration = randomRange(3.4, 5.8);
  const startScale = randomRange(0.65, 0.92);
  const endScale = randomRange(0.95, 1.28);
  const driftMid = randomRange(-48, 48);
  const driftEnd = driftMid + randomRange(-44, 44);
  const startRot = randomRange(-24, 24);
  const midRot = startRot + randomRange(-40, 40);
  const endRot = midRot + (useSticker ? randomRange(-160, 160) : randomRange(-60, 60));

  el.style.left = `${randomRange(2, 92).toFixed(1)}%`;
  el.style.bottom = '-56px';
  el.style.setProperty('--start-scale', startScale.toFixed(2));
  el.style.setProperty('--end-scale', endScale.toFixed(2));
  el.style.setProperty('--drift-mid', `${driftMid.toFixed(0)}px`);
  el.style.setProperty('--drift-end', `${driftEnd.toFixed(0)}px`);
  el.style.setProperty('--start-rot', `${startRot.toFixed(0)}deg`);
  el.style.setProperty('--mid-rot', `${midRot.toFixed(0)}deg`);
  el.style.setProperty('--end-rot', `${endRot.toFixed(0)}deg`);
  el.style.setProperty('--max-opacity', useSticker ? '0.96' : '0.94');
  el.style.animation = `showerRise ${duration.toFixed(2)}s cubic-bezier(0.22, 0.61, 0.36, 1) forwards`;

  el.addEventListener('animationend', () => el.remove(), { once: true });
  effectsRoot.appendChild(el);
}

function spawnSideSweeper(assets) {
  if (!effectsRoot) return;
  trimExcessNodes();

  const fromLeft = Math.random() < 0.5;
  const asset = pickRandom(assets);
  const el = createShowerNode(asset);
  const duration = randomRange(2.8, 4.4);
  const sweepX = (fromLeft ? 1 : -1) * randomRange(85, 210);
  const sweepY = -randomRange(160, 340);

  el.style.top = `${randomRange(26, 86).toFixed(1)}%`;
  if (fromLeft) {
    el.style.left = '-44px';
  } else {
    el.style.right = '-44px';
  }

  el.style.setProperty('--sweep-x', `${sweepX.toFixed(0)}px`);
  el.style.setProperty('--sweep-y', `${sweepY.toFixed(0)}px`);
  el.style.setProperty('--start-rot', `${randomRange(-25, 25).toFixed(0)}deg`);
  el.style.setProperty('--end-rot', `${randomRange(-140, 140).toFixed(0)}deg`);
  el.style.animation = `showerSideSweep ${duration.toFixed(2)}s ease-out forwards`;

  el.addEventListener('animationend', () => el.remove(), { once: true });
  effectsRoot.appendChild(el);
}

/**
 * Trigger an immediate radial kiss & heart burst from the "Yes" button.
 * @param {object} [options]
 * @param {HTMLElement | null} [options.origin]
 * @param {number} [options.count]
 * @param {string} [options.stickerSrc]
 */
export function triggerKissBurst({
  origin = null,
  count = 16,
  stickerSrc = CONFIG.stickers.kissHearts,
} = {}) {
  if (!CONFIG.features.enableEffects || !effectsRoot || prefersReducedMotion()) {
    return;
  }

  const rect = origin?.getBoundingClientRect();
  const originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
  const originY = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.65;
  const assets = [stickerSrc, '😘', '💋', '❤️', '🥰'];

  for (let i = 0; i < count; i += 1) {
    const useSticker = i % 4 === 0 && stickerSrc;
    const asset = useSticker ? stickerSrc : pickRandom(assets.slice(1));
    const el = createShowerNode(asset);

    const angle = (Math.PI * 2 * i) / count + randomRange(-0.22, 0.22);
    const dist = randomRange(75, 195);
    const bx = Math.cos(angle) * dist;
    const by = Math.sin(angle) * dist - randomRange(20, 75);

    el.style.left = `${originX}px`;
    el.style.top = `${originY}px`;
    el.style.marginLeft = '-16px';
    el.style.marginTop = '-16px';
    el.style.setProperty('--burst-x', `${bx.toFixed(0)}px`);
    el.style.setProperty('--burst-y', `${by.toFixed(0)}px`);
    el.style.setProperty('--end-rot', `${randomRange(-90, 90).toFixed(0)}deg`);
    el.style.animation = `radialBurst ${randomRange(0.95, 1.45).toFixed(2)}s cubic-bezier(0.22, 1, 0.36, 1) forwards`;

    el.addEventListener('animationend', () => el.remove(), { once: true });
    effectsRoot.appendChild(el);
  }
}

/**
 * Start the continuous full-screen celebration rain on the Celebration screen.
 * @param {object} [options]
 * @param {string[]} [options.assets]
 */
export function triggerCelebration({ assets = DEFAULT_RAIN_ASSETS } = {}) {
  if (!CONFIG.features.enableEffects || !effectsRoot || prefersReducedMotion()) {
    return;
  }

  stopCelebrationShower();

  const pool = Array.isArray(assets) && assets.length > 0 ? assets : DEFAULT_RAIN_ASSETS;

  // Immediate lush opening wave
  for (let i = 0; i < 14; i += 1) {
    window.setTimeout(() => {
      if (i % 3 === 0) {
        spawnSideSweeper(pool);
      } else {
        spawnBottomRiser(pool);
      }
    }, i * 75);
  }

  // Continuous nonstop rising rain from bottom
  showerTimer = window.setInterval(() => {
    spawnBottomRiser(pool);
  }, 290);

  // Periodic playful sweeps bursting from left/right edges
  sideTimer = window.setInterval(() => {
    spawnSideSweeper(pool);
  }, 720);
}

/**
 * Stop continuous shower timers without clearing ambient sparkles.
 */
export function stopCelebrationShower() {
  if (showerTimer !== null) {
    window.clearInterval(showerTimer);
    showerTimer = null;
  }
  if (sideTimer !== null) {
    window.clearInterval(sideTimer);
    sideTimer = null;
  }
}

/**
 * Apply a brief playful shake animation to an element (e.g., modal popup).
 * @param {HTMLElement | null} targetEl
 */
export function triggerPopupShake(targetEl) {
  if (!targetEl || prefersReducedMotion()) return;
  targetEl.classList.remove('anim-shake');
  void targetEl.offsetWidth;
  targetEl.classList.add('anim-shake');
}

/**
 * Stop shower timers and clear active celebration shower particles.
 */
export function clearEffects() {
  stopCelebrationShower();
  if (!effectsRoot) return;
  effectsRoot.querySelectorAll('.js-shower-particle').forEach((node) => node.remove());
}
