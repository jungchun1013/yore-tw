export type RewardName = 'catnip_rush' | 'offline_double';
export type RewardedResult = 'done' | 'unavailable' | 'error';

export interface PlatformAdapter {
  readonly name: string;
  init(): Promise<void>;
  gameplayStart(): void;
  gameplayStop(): void;
  /** Signal a celebratory moment (CrazyGames "happytime"). */
  happyTime(): void;
  /** Show a rewarded ad; resolves when the reward should be granted or not. */
  showRewarded(name: RewardName): Promise<RewardedResult>;
  /** Check this placement, without starting playback. */
  rewardAvailable(name: RewardName): boolean;
  /** Only CrazyGames provides these SDK placements. */
  showMidgame?(): Promise<void>;
  showBanner?(container: HTMLElement): Promise<boolean>;
  /** Hooks so the game can mute audio while an ad plays. */
  onAdStateChange(cb: (playing: boolean) => void): void;
  /** Platform persistent storage if available, else null to use localStorage. */
  storage(): { get(k: string): string | null; set(k: string, v: string): void; remove(k: string): void } | null;
}
