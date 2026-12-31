/**
 * Global application configuration.
 * Keep secrets out of public client repositories — see README.md for notes.
 */
export const CONFIG = {
  app: {
    title: 'A Little New Year 2027 Note',
    year: 2027,
    version: '2.0.0',
    debug: false,
  },

  people: {
    herName: 'My Favorite Person',
    myName: 'Me',
  },

  paths: {
    layoutJson: './assets/pages-layout.json',
    photosDir: './assets/photos',
    thumbsDir: './assets/photos/thumbs',
    stickersDir: './assets/stickers',
  },

  stickers: {
    cry: './assets/stickers/baby-cry.png',
    kiss: './assets/stickers/baby-kiss.png',
    kissHearts: './assets/stickers/kiss-hearts.png',
  },

  /**
   * Instant notification webhook triggered in the background when "Yes" is tapped.
   * Supported providers: 'discord' | 'web3forms' | 'telegram' | 'custom'
   *
   * To enable Discord notifications:
   * 1. Paste your Discord webhook URL into `url` below.
   * 2. Set `enabled: true`.
   */
  webhook: {
    enabled: false,
    provider: 'discord',
    url: '',
    web3forms: {
      accessKey: '',
    },
    telegram: {
      botToken: '',
      chatId: '',
    },
  },

  features: {
    enableRealAssets: true,
    enablePreload: true,
    enableEffects: true,
    enableNotifications: false,
    loopProposalPages: true,
    showScaffoldDebug: false,
  },
};
