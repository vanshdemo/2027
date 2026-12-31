import { CONFIG } from './config.js';

/**
 * Build the request URL and body for the configured webhook provider.
 * Defaults to Discord Webhook format.
 * @param {object} payload
 */
function buildRequest(payload) {
  const { provider, url, web3forms, telegram } = CONFIG.webhook;
  const summary = [
    `She said YES to New Year ${CONFIG.app.year}!`,
    `Accepted on Page: #${payload.pageNumber} of 8`,
    `Total "No" taps before Yes: ${payload.noClickCount}`,
    `Local Time: ${payload.localTime}`,
  ].join('\n');

  switch (provider) {
    case 'discord':
      if (!url) return null;
      return {
        endpoint: url,
        body: {
          content: `New Year ${CONFIG.app.year} Proposal Alert!`,
          embeds: [
            {
              title: `She said YES!`,
              description: `Tapped Yes on **Page #${payload.pageNumber}** after **${payload.noClickCount}** "No" tap(s).`,
              color: 0xf26d8d,
              fields: [
                { name: 'Page Number', value: `#${payload.pageNumber}`, inline: true },
                { name: 'No Taps', value: String(payload.noClickCount), inline: true },
                { name: 'Local Timestamp', value: payload.localTime, inline: false },
              ],
              timestamp: payload.timestamp,
            },
          ],
        },
      };

    case 'web3forms':
      if (!web3forms?.accessKey) return null;
      return {
        endpoint: 'https://api.web3forms.com/submit',
        body: {
          access_key: web3forms.accessKey,
          subject: `New Year ${CONFIG.app.year} Proposal Accepted!`,
          from_name: CONFIG.people.herName,
          message: summary,
          ...payload,
        },
      };

    case 'telegram':
      if (!telegram?.botToken || !telegram?.chatId) return null;
      return {
        endpoint: `https://api.telegram.org/bot${telegram.botToken}/sendMessage`,
        body: {
          chat_id: telegram.chatId,
          text: summary,
        },
      };

    case 'custom':
      if (!url) return null;
      return {
        endpoint: url,
        body: payload,
      };

    default:
      return null;
  }
}

/**
 * Fire-and-forget background notification when "Yes" is tapped.
 * Never delays, throws, or blocks the celebration screen if unconfigured.
 *
 * @param {object} details
 * @param {number} details.pageNumber
 * @param {number} details.noClickCount
 * @param {string} [details.timestamp] ISO timestamp string
 * @returns {Promise<{ ok: boolean, skipped?: boolean, reason?: string, status?: number }>}
 */
export async function sendYesNotification({
  pageNumber,
  noClickCount,
  timestamp = new Date().toISOString(),
}) {
  if (!CONFIG.features.enableNotifications || !CONFIG.webhook.enabled) {
    return { ok: false, skipped: true, reason: 'notifications-disabled' };
  }

  const payload = {
    event: 'proposal_accepted',
    year: CONFIG.app.year,
    pageNumber,
    noClickCount,
    timestamp,
    localTime: new Date(timestamp).toLocaleString(),
  };

  const request = buildRequest(payload);
  if (!request) {
    return { ok: false, skipped: true, reason: 'webhook-not-configured' };
  }

  try {
    const response = await fetch(request.endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request.body),
      keepalive: true,
    });

    if (CONFIG.app.debug) {
      console.info('[notify] status:', response.status);
    }

    return { ok: response.ok, status: response.status };
  } catch (error) {
    if (CONFIG.app.debug) {
      console.warn('[notify] failed:', error);
    }
    return { ok: false, reason: 'network-error' };
  }
}
