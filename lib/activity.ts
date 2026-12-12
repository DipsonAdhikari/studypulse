import AsyncStorage from '@react-native-async-storage/async-storage';
import { PermissionsAndroid, Platform } from 'react-native';

import { UsageStats } from '@/modules/usage-stats';

/**
 * Start/stop tracking for jogs and sleep. Starting only stores a timestamp (and, for jogs, one
 * step-counter reading); nothing runs in between, so it costs no battery. Stopping reads again.
 */

export type ActiveJog = { startSteps: number | null; startedAt: string };
export type ActiveSleep = { bedAt: string };

const JOG_KEY = 'routinely.activeJog';
const SLEEP_KEY = 'routinely.activeSleep';

/** Average jogging stride, used to estimate distance from steps. */
const STRIDE_KM = 0.0009;

async function read<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export const getActiveJog = () => read<ActiveJog>(JOG_KEY);
export const getActiveSleep = () => read<ActiveSleep>(SLEEP_KEY);

export function canCountSteps() {
  try {
    return Platform.OS === 'android' && !!UsageStats?.hasStepCounter();
  } catch {
    return false;
  }
}

/** Asks for "Physical activity" once; returns whether steps can be read. */
async function ensureStepPermission() {
  if (!canCountSteps()) return false;
  if (Number(Platform.Version) < 29) return true;
  const permission = PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION;
  if (await PermissionsAndroid.check(permission)) return true;
  return (await PermissionsAndroid.request(permission)) === PermissionsAndroid.RESULTS.GRANTED;
}

async function readSteps(): Promise<number | null> {
  try {
    const value = (await UsageStats?.readStepCounterAsync()) ?? -1;
    return value >= 0 ? value : null;
  } catch {
    return null;
  }
}

export async function startJog(): Promise<ActiveJog> {
  const startSteps = (await ensureStepPermission()) ? await readSteps() : null;
  const jog: ActiveJog = { startSteps, startedAt: new Date().toISOString() };
  await AsyncStorage.setItem(JOG_KEY, JSON.stringify(jog));
  return jog;
}

export type FinishedJog = {
  distanceKm: number | null;
  durationMin: number;
  endedAt: string;
  startedAt: string;
  steps: number | null;
};

/** Reads the end values and clears the active jog. The caller saves it. */
export async function finishJog(jog: ActiveJog): Promise<FinishedJog> {
  const endSteps = jog.startSteps !== null ? await readSteps() : null;
  const ended = new Date();
  // The counter resets when the phone restarts; ignore impossible readings.
  const steps = endSteps !== null && jog.startSteps !== null && endSteps >= jog.startSteps ? endSteps - jog.startSteps : null;
  const durationMin = Math.max(0.1, (ended.getTime() - new Date(jog.startedAt).getTime()) / 60_000);
  await AsyncStorage.removeItem(JOG_KEY);
  return {
    distanceKm: steps !== null ? Math.round(steps * STRIDE_KM * 100) / 100 : null,
    durationMin: Math.round(durationMin * 10) / 10,
    endedAt: ended.toISOString(),
    startedAt: jog.startedAt,
    steps,
  };
}

export const cancelJog = () => AsyncStorage.removeItem(JOG_KEY);

export async function startSleep(): Promise<ActiveSleep> {
  const sleep: ActiveSleep = { bedAt: new Date().toISOString() };
  await AsyncStorage.setItem(SLEEP_KEY, JSON.stringify(sleep));
  return sleep;
}

export const clearSleep = () => AsyncStorage.removeItem(SLEEP_KEY);
