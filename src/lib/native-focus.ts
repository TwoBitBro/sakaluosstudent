import { registerPlugin } from "@capacitor/core";

export type LaunchableFocusApp = {
  packageName: string;
  label: string;
  iconDataUrl: string;
};

export type NativeFocusSession = {
  id: string;
  endAt: number;
  paused: boolean;
  remainingMillis: number;
  dndEnabled: boolean;
  blockingEnabled: boolean;
};

export type NativeFocusStatus = {
  exactAlarmAccess: boolean;
  dndAccess: boolean;
  dndEnabled: boolean;
  accessibilityConsent: boolean;
  accessibilityEnabled: boolean;
  blockingEnabled: boolean;
  selectedPackages: string[];
  dndRestorePending: boolean;
  activeSession: NativeFocusSession | null;
};

export type NativeFocusBackupPreferences = {
  dndEnabled: boolean;
  blockingEnabled: boolean;
  selectedPackages: string[];
  missingSelectedApps?: number;
};

type NativeFocusPlugin = {
  getStatus(): Promise<NativeFocusStatus>;
  listLaunchableApps(): Promise<{ apps: LaunchableFocusApp[] }>;
  setSelectedApps(options: { packages: string[] }): Promise<NativeFocusStatus>;
  setPreferences(options: { dndEnabled: boolean; blockingEnabled: boolean }): Promise<NativeFocusStatus>;
  acceptAccessibilityDisclosure(): Promise<NativeFocusStatus>;
  openAccessibilitySettings(): Promise<void>;
  openDndAccessSettings(): Promise<void>;
  openExactAlarmSettings(): Promise<void>;
  startFocusSession(options: {
    sessionId: string;
    durationMillis: number;
    restrictions: boolean;
  }): Promise<NativeFocusStatus>;
  pauseFocusSession(options: { sessionId: string; remainingMillis: number }): Promise<NativeFocusStatus>;
  stopFocusSession(options: { sessionId?: string }): Promise<NativeFocusStatus>;
  getBackupPreferences(): Promise<NativeFocusBackupPreferences>;
  restoreBackupPreferences(options: NativeFocusBackupPreferences): Promise<NativeFocusBackupPreferences>;
};

export const NativeFocus = registerPlugin<NativeFocusPlugin>("NativeFocus");
