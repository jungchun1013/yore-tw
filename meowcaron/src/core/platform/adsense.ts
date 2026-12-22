import type { PlatformAdapter, RewardedResult, RewardName } from './adapter';

/** The host supplies the consent-aware H5 bridge. Standalone public builds stay ad-free. */
declare global {
  interface Window {
    yoreAds?: {
      readonly supportUrl?: string;
      readonly privacyZh?: string;
      readonly privacyEn?: string;
      status?(): 'ask' | 'off' | 'loading' | 'unavailable' | 'ready';
      choose?(value: 'yes' | 'no'): boolean;
      available(): boolean;
      offerReward?(name: RewardName): boolean;
      lastBreakStatus?(): string;
      unavailableReason?(): 'region' | 'regionCheck' | 'sdkLoad' | 'sdkTimeout' | '';
      reward(name: RewardName, hooks: { pause(): void; resume(): void }): Promise<boolean>;
    };
  }
}

export class AdSensePlatform implements PlatformAdapter {
  readonly name = 'adsense';
  private adCb: ((playing: boolean) => void) | null = null;

  async init(): Promise<void> { /* The game never waits for the ad library. */ }
  gameplayStart(): void {}
  gameplayStop(): void {}
  happyTime(): void {}
  onAdStateChange(cb: (playing: boolean) => void): void { this.adCb = cb; }
  storage() { return null; }
  rewardAvailable(name: RewardName): boolean {
    const ads = window.yoreAds;
    return ads?.offerReward ? ads.offerReward(name) : ads?.available() === true;
  }

  async showRewarded(name: RewardName): Promise<RewardedResult> {
    const ads = window.yoreAds;
    if (!ads?.available()) return 'unavailable';
    const viewed = await ads.reward(name, {
      pause: () => this.adCb?.(true),
      resume: () => this.adCb?.(false),
    });
    return viewed ? 'done' : 'unavailable';
  }
}
