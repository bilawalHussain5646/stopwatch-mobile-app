import { useState, useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';

// Safe wrappers to prevent "Wake lock has not activated yet" errors in Expo SDK
const safeActivateKeepAwake = async () => {
  try {
    await activateKeepAwakeAsync();
  } catch (error) {
    console.warn('Keep-awake activation skipped:', error);
  }
};

const safeDeactivateKeepAwake = () => {
  try {
    deactivateKeepAwake().catch(() => {
      // Gracefully catch if lock has not activated yet
    });
  } catch {
    // Gracefully catch if lock has not activated yet
  }
};

export interface Lap {
  id: string;
  lapNumber: number;
  lapTime: number; // Duration of this specific lap in ms
  overallTime: number; // Split time at this lap in ms
}

export interface StopwatchSession {
  id: string;
  title: string;
  date: string;
  totalTime: number;
  laps: Lap[];
}

const STORAGE_KEYS = {
  STATE: '@stopwatch_current_state_v1',
  SESSIONS: '@stopwatch_saved_sessions_v1',
  KEEP_AWAKE: '@stopwatch_keep_awake_v1',
};

export function useStopwatch() {
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [laps, setLaps] = useState<Lap[]>([]);
  const [savedSessions, setSavedSessions] = useState<StopwatchSession[]>([]);
  const [keepAwakeEnabled, setKeepAwakeEnabled] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Use refs to avoid closure stale values in intervals and AppState listeners
  const isRunningRef = useRef(isRunning);
  const startTimeRef = useRef<number | null>(null);
  const accumulatedTimeRef = useRef(0);
  const lapsRef = useRef<Lap[]>(laps);
  const intervalIdRef = useRef<NodeJS.Timeout | null>(null);
  const appStateRef = useRef(AppState.currentState);

  // Sync refs with state
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    lapsRef.current = laps;
  }, [laps]);

  // Load persisted state on mount
  useEffect(() => {
    const loadState = async () => {
      try {
        // 1. Load Saved Sessions
        const storedSessions = await AsyncStorage.getItem(STORAGE_KEYS.SESSIONS);
        if (storedSessions) {
          setSavedSessions(JSON.parse(storedSessions));
        }

        // 2. Load Keep Awake preference
        const storedKeepAwake = await AsyncStorage.getItem(STORAGE_KEYS.KEEP_AWAKE);
        if (storedKeepAwake !== null) {
          const enabled = JSON.parse(storedKeepAwake);
          setKeepAwakeEnabled(enabled);
          if (enabled && isRunningRef.current) {
            safeActivateKeepAwake();
          }
        }

        // 3. Load active stopwatch state
        const storedState = await AsyncStorage.getItem(STORAGE_KEYS.STATE);
        if (storedState) {
          const parsed = JSON.parse(storedState);
          const savedIsRunning = parsed.isRunning;
          const savedLaps = parsed.laps || [];
          const savedAccumulated = parsed.accumulatedTime || 0;
          const savedStartTime = parsed.startTime;

          setLaps(savedLaps);
          accumulatedTimeRef.current = savedAccumulated;

          if (savedIsRunning && savedStartTime) {
            // Re-calculate elapsed time since start
            const elapsed = savedAccumulated + (Date.now() - savedStartTime);
            setTime(elapsed);
            startTimeRef.current = savedStartTime;
            setIsRunning(true);
            startTicker();
          } else {
            setTime(savedAccumulated);
            setIsRunning(false);
          }
        }
      } catch (error) {
        console.error('Failed to load stopwatch state:', error);
      } finally {
        setIsLoaded(true);
      }
    };

    loadState();

    return () => {
      stopTicker();
      safeDeactivateKeepAwake();
    };
  }, []);

  // Save current active state to AsyncStorage
  const saveActiveState = async (running: boolean, start: number | null, acc: number, currentLaps: Lap[]) => {
    try {
      const stateToSave = {
        isRunning: running,
        startTime: start,
        accumulatedTime: acc,
        laps: currentLaps,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(STORAGE_KEYS.STATE, JSON.stringify(stateToSave));
    } catch (error) {
      console.error('Failed to save active stopwatch state:', error);
    }
  };

  // Start the ticking interval
  const startTicker = () => {
    stopTicker();
    
    // We update every ~33ms (approx 30 frames per second) for visual smoothness
    // while maintaining high accuracy by calculating actual delta from start time
    intervalIdRef.current = setInterval(() => {
      if (startTimeRef.current !== null) {
        const elapsed = accumulatedTimeRef.current + (Date.now() - startTimeRef.current);
        setTime(elapsed);
      }
    }, 33);
  };

  // Stop the ticking interval
  const stopTicker = () => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  };

  // Handle AppState changes (minimize, resume)
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      const prevAppState = appStateRef.current;
      appStateRef.current = nextAppState;

      if (!isLoaded) return;

      // App goes to background
      if (prevAppState === 'active' && (nextAppState === 'background' || nextAppState === 'inactive')) {
        // Save current state so we can restore it exactly
        await saveActiveState(
          isRunningRef.current,
          startTimeRef.current,
          accumulatedTimeRef.current,
          lapsRef.current
        );
      }

      // App comes back to foreground
      if ((prevAppState === 'background' || prevAppState === 'inactive') && nextAppState === 'active') {
        // If it was running, recalculate time delta and resume ticker
        if (isRunningRef.current && startTimeRef.current !== null) {
          const elapsed = accumulatedTimeRef.current + (Date.now() - startTimeRef.current);
          setTime(elapsed);
          startTicker();
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [isLoaded]);

  // Controls: Start
  const start = async () => {
    if (isRunning) return;
    
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    const now = Date.now();
    startTimeRef.current = now;
    setIsRunning(true);
    startTicker();

    if (keepAwakeEnabled) {
      safeActivateKeepAwake();
    }

    await saveActiveState(true, now, accumulatedTimeRef.current, laps);
  };

  // Controls: Pause
  const pause = async () => {
    if (!isRunning) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    stopTicker();
    
    const now = Date.now();
    let finalAccumulated = accumulatedTimeRef.current;
    if (startTimeRef.current !== null) {
      finalAccumulated += (now - startTimeRef.current);
    }
    
    accumulatedTimeRef.current = finalAccumulated;
    setTime(finalAccumulated);
    startTimeRef.current = null;
    setIsRunning(false);

    safeDeactivateKeepAwake();

    await saveActiveState(false, null, finalAccumulated, laps);
  };

  // Controls: Reset
  const reset = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    
    stopTicker();
    startTimeRef.current = null;
    accumulatedTimeRef.current = 0;
    setTime(0);
    setIsRunning(false);
    setLaps([]);
    
    safeDeactivateKeepAwake();

    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.STATE);
    } catch (e) {
      console.error(e);
    }
  };

  // Controls: Lap
  const lap = async () => {
    if (!isRunning) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const currentTime = time;
    const currentLaps = [...lapsRef.current];
    const lastLapSplit = currentLaps.length > 0 ? currentLaps[0].overallTime : 0;
    const lapTime = currentTime - lastLapSplit;

    const newLap: Lap = {
      id: Math.random().toString(36).substring(7),
      lapNumber: currentLaps.length + 1,
      lapTime,
      overallTime: currentTime,
    };

    // Prepend the new lap so latest is at the top (feels great for user visibility)
    const updatedLaps = [newLap, ...currentLaps];
    setLaps(updatedLaps);

    await saveActiveState(
      isRunningRef.current,
      startTimeRef.current,
      accumulatedTimeRef.current,
      updatedLaps
    );
  };

  // Toggle Keep Awake
  const toggleKeepAwake = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const newVal = !keepAwakeEnabled;
    setKeepAwakeEnabled(newVal);
    
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.KEEP_AWAKE, JSON.stringify(newVal));
      if (newVal) {
        if (isRunningRef.current) safeActivateKeepAwake();
      } else {
        safeDeactivateKeepAwake();
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Save Session to History
  const saveSession = async (title: string) => {
    if (time === 0) return;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const formattedDate = new Date().toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const newSession: StopwatchSession = {
      id: Math.random().toString(36).substring(7),
      title: title.trim() || `Session ${savedSessions.length + 1}`,
      date: formattedDate,
      totalTime: time,
      laps: [...laps],
    };

    const updatedSessions = [newSession, ...savedSessions];
    setSavedSessions(updatedSessions);

    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(updatedSessions));
      // Reset stopwatch after saving
      await reset();
    } catch (error) {
      console.error('Failed to save session:', error);
    }
  };

  // Delete Session from History
  const deleteSession = async (id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const updatedSessions = savedSessions.filter((s) => s.id !== id);
    setSavedSessions(updatedSessions);

    try {
      await AsyncStorage.setItem(STORAGE_KEYS.SESSIONS, JSON.stringify(updatedSessions));
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  };

  // Analytics helper: Identify fastest/slowest laps
  const getLapPerformance = () => {
    if (laps.length < 2) return { fastestId: null, slowestId: null };

    let fastest = laps[0];
    let slowest = laps[0];

    for (let i = 1; i < laps.length; i++) {
      if (laps[i].lapTime < fastest.lapTime) {
        fastest = laps[i];
      }
      if (laps[i].lapTime > slowest.lapTime) {
        slowest = laps[i];
      }
    }

    return {
      fastestId: fastest.id,
      slowestId: slowest.id,
    };
  };

  return {
    time,
    isRunning,
    laps,
    savedSessions,
    keepAwakeEnabled,
    isLoaded,
    start,
    pause,
    reset,
    lap,
    toggleKeepAwake,
    saveSession,
    deleteSession,
    performance: getLapPerformance(),
  };
}
