import type { PlatformAdapter } from './adapter';
import { MockPlatform } from './mock';
import { CrazyGamesPlatform } from './crazygames';
import { AdSensePlatform } from './adsense';

export function detectPlatform(): PlatformAdapter {
  const q = new URLSearchParams(location.search).get('platform');
  const host = location.hostname;
  // A link from CrazyGames, or a query string, must not activate its SDK on our site.
  if (host === 'yore-tw.com' || host === 'www.yore-tw.com') return new AdSensePlatform();
  // CrazyGames: their domains, their SDK already on the page, or the game framed by their site (review and QA previews)
  const framedByCg = (() => { try { return /crazygames\.com/.test(document.referrer) || (window.top !== window.self && /crazygames\.com/.test(document.location.ancestorOrigins?.[0] ?? '')); } catch { return false; } })();
  if (q === 'crazygames' || /crazygames\.com$/.test(host) || !!window.CrazyGames || framedByCg) return new CrazyGamesPlatform();
  // A query parameter must never enable simulated ad rewards on a public host.
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(host);
  if (local && !window.yoreAds && q !== 'adsense') return new MockPlatform();
  return new AdSensePlatform();
}
export type { PlatformAdapter };
