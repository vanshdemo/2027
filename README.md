# A Little New Year 2027 Note

Lightweight, mobile-first interactive New Year 2027 proposal website built with Vanilla HTML, CSS, and modular ES6 JavaScript — zero build tools, instant mobile loading, and one-click static hosting on Netlify, Vercel, or GitHub Pages.

## Features Implemented

1. **Landing Page (Name Trap):** Clean, mysterious festive card (no photo) with a read-only `"Enter your name"` field that intercepts focus/click/touch so the mobile keyboard never opens, triggering a playful modal popup with a close (`×`) button.
2. **8-Page Proposal Loop:** Smooth transitions across `her-1.jpg` through `her-8.jpg` (aspect-aware portrait/landscape framing with tuned `object-position` so her face is centered), preloaded for zero mobile lag, floating bouncing `baby-cry.png` sticker on Page 2, custom `"No thanks! I want Punjabi"` button on Page 4, and seamless `8 -> 1` looping until she taps `"Yes"`.
3. **Instant "Yes" Notification (`js/notify.js`):** Sends a non-blocking background `POST` (Discord webhook format by default) with the exact page number, total `"No"` taps, and local timestamp. Safely skips when not yet configured.
4. **Celebration Screen & Nonstop Kiss Rain (`js/effects.js`):** Features `her-celebration.jpg`, animated cheek-kissing `baby-kiss.png` sticker, and continuous rising/spinning rain combining kiss emojis (`😘`, `💋`, `❤️`, `🥰`) and `kiss-hearts.png` stickers across the full viewport.

## Assets Included

- `assets/photo-manifest.json` — Photo inventory and dimensions
- `assets/photos/her-1.jpg` … `her-8.jpg` — Proposal pages 1–8
- `assets/photos/her-celebration.jpg` — Celebration screen portrait
- `assets/photos/extras/` — Extra backup photos (`her-9.jpg` … `her-19.jpg`)
- `assets/stickers/baby-cry.png` — Transparent sticker badge for Page 2
- `assets/stickers/baby-kiss.png` — Transparent cheek-kissing baby sticker for Celebration
- `assets/stickers/kiss-hearts.png` — Transparent kiss & hearts sticker for celebration rain

## Quick Configuration

### 1. Customize Copy, Photos, or Framing
Edit `js/pagesData.js` to adjust captions, button labels, photo paths, `orientation`, or `objectPosition`.

### 2. Enable Instant Discord Notification
Open `js/config.js` and update `CONFIG.webhook`:
```js
webhook: {
  enabled: true,
  provider: 'discord',
  url: 'https://discord.com/api/webhooks/YOUR_ID/YOUR_TOKEN',
}
```
Also supports `'web3forms'`, `'telegram'`, and `'custom'`.
> *Security note:* Avoid committing private Telegram bot tokens to a public frontend repo; prefer Discord webhooks or a serverless proxy.

### 3. Run Locally
ES6 modules require a local HTTP server (not `file://`):
```bash
python -m http.server 8000 --bind 127.0.0.1
```
Then open `http://127.0.0.1:8000`.

### 4. Deploy (Zero Build Step)
- **Netlify:** Drag and drop `new-year-2027/` into Netlify Drop (no build command, publish directory `.`).
- **Vercel:** Import repo/folder with Framework Preset **Other**, no build command, output directory `.`.
- **GitHub Pages:** Push to GitHub and deploy from `main` branch root (`/`).
