import { registerPlugin } from "@capacitor/core";

export type NativeFocusSession = {
  id: string;
  endAt: number;
  paused: boolean;
  remainingMillis: number;
  dndEnabled: boolean;
};

export type NativeFocusStatus = {
  exactAlarmAccess: boolean;
  dndAccess: boolean;
  dndEnabled: boolean;
  dndRestorePending: boolean;
  activeSession: NativeFocusSession | null;
};

export type NativeFocusBackupPreferences = {
  dndEnabled: boolean;
};

type NativeFocusPlugin = {
  getStatus(): Promise<NativeFocusStatus>;
  setPreferences(options: { dndEnabled: boolean }): Promise<NativeFocusStatus>;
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
  restoreBackupPreferences(options: NativeFocusBackupPreferences): Promise<void>;
};

export const NativeFocus = registerPlugin<NativeFocusPlugin>("NativeFocus");
