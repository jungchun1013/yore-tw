import type { PlatformAdapter, RewardedResult } from './adapter';

/** Development adapter: rewarded ads show a 1.5s placeholder overlay, everything else is a no-op. */
export class MockPlatform implements PlatformAdapter {
  readonly name = 'mock';
  private adCb: ((p: boolean) => void) | null = null;
  async init(): Promise<void> { /* nothing */ }
  gameplayStart(): void { /* nothing */ }
  gameplayStop(): void { /* nothing */ }
  happyTime(): void { /* nothing */ }
  onAdStateChange(cb: (p: boolean) => void): void { this.adCb = cb; }
  storage() { return null; }
  showRewarded(): Promise<RewardedResult> {
    return new Promise((resolve) => {
      const el = document.createElement('div');
      el.className = 'mock-ad';
      el.innerHTML = '<div>Rewarded ad placeholder<br><small>(replaced by the platform SDK in production)</small></div>';
      document.body.appendChild(el);
      this.adCb?.(true);
      setTimeout(() => { el.remove(); this.adCb?.(false); resolve('done'); }, 1500);
    });
  }
  rewardAvailable(): boolean { return true; }
}
