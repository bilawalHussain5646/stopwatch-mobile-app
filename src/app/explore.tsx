import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  ScrollView,
  Dimensions,
  AppState,
  AppStateStatus,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  cancelAnimation,
} from 'react-native-reanimated';

import { useTheme } from '@/hooks/use-theme';
import { formatTimerTime } from '@/utils/time';
import { BottomTabInset, Spacing } from '@/constants/theme';

const { width } = Dimensions.get('window');
const TIMER_SIZE = Math.min(width * 0.72, 280);

const STORAGE_KEYS = {
  TIMER_STATE: '@timer_current_state_v1',
};

const PRESETS = [
  { label: '1 min', value: 60 * 1000 },
  { label: '3 min', value: 3 * 60 * 1000 },
  { label: '5 min', value: 5 * 60 * 1000 },
  { label: '10 min', value: 10 * 60 * 1000 },
  { label: '15 min', value: 15 * 60 * 1000 },
  { label: '30 min', value: 30 * 60 * 1000 },
];

export default function TimerScreen() {
  const theme = useTheme();

  // Configuration State (Hours, Minutes, Seconds)
  const [hours, setHours] = useState(0);
  const [minutes, setMinutes] = useState(5); // Default to 5 minutes
  const [seconds, setSeconds] = useState(0);

  // Active Timer State
  const [isConfiguring, setIsConfiguring] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [totalDuration, setTotalDuration] = useState(0);
  const [remainingTime, setRemainingTime] = useState(0);
  const [showAlarm, setShowAlarm] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  // Refs for tracking
  const isRunningRef = useRef(isRunning);
  const endTimeRef = useRef<number | null>(null);
  const remainingRef = useRef(remainingTime);
  const intervalIdRef = useRef<NodeJS.Timeout | null>(null);
  const alarmIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const appStateRef = useRef(AppState.currentState);

  // Reanimated shared values for progress ring & alarm pulse
  const progressPercent = useSharedValue(1); // 1 to 0
  const alarmPulse = useSharedValue(1);

  // Sync refs with states
  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    remainingRef.current = remainingTime;
  }, [remainingTime]);

  // Load timer state on mount
  useEffect(() => {
    const loadState = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEYS.TIMER_STATE);
        if (stored) {
          const parsed = JSON.parse(stored);
          const savedIsRunning = parsed.isRunning;
          const savedEndTime = parsed.endTime;
          const savedRemaining = parsed.remainingTime;
          const savedDuration = parsed.totalDuration;

          setTotalDuration(savedDuration);

          if (savedIsRunning && savedEndTime) {
            const delta = savedEndTime - Date.now();
            if (delta <= 0) {
              // Timer completed while app was closed
              setRemainingTime(0);
              setIsRunning(false);
              setIsConfiguring(false);
              triggerAlarm();
            } else {
              setRemainingTime(delta);
              endTimeRef.current = savedEndTime;
              setIsRunning(true);
              setIsConfiguring(false);
              startTicker();
            }
          } else {
            if (savedRemaining > 0) {
              setRemainingTime(savedRemaining);
              setIsRunning(false);
              setIsConfiguring(false);
            }
          }
        }
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoaded(true);
      }
    };

    loadState();

    return () => {
      stopTicker();
      stopAlarm();
    };
  }, []);

  // Save current active timer state
  const saveTimerState = async (running: boolean, end: number | null, rem: number, dur: number) => {
    try {
      const stateToSave = {
        isRunning: running,
        endTime: end,
        remainingTime: rem,
        totalDuration: dur,
        timestamp: Date.now(),
      };
      await AsyncStorage.setItem(STORAGE_KEYS.TIMER_STATE, JSON.stringify(stateToSave));
    } catch (e) {
      console.error(e);
    }
  };

  // Clear timer state
  const clearTimerState = async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.TIMER_STATE);
    } catch (e) {
      console.error(e);
    }
  };

  // Pulse Alarm Animation
  useEffect(() => {
    if (showAlarm) {
      alarmPulse.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 600 }),
          withTiming(1.0, { duration: 600 })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(alarmPulse);
      alarmPulse.value = 1;
    }
  }, [showAlarm]);

  // Handle AppState changes (minimize, resume)
  useEffect(() => {
    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      const prevAppState = appStateRef.current;
      appStateRef.current = nextAppState;

      if (!isLoaded) return;

      // App goes to background
      if (prevAppState === 'active' && (nextAppState === 'background' || nextAppState === 'inactive')) {
        await saveTimerState(
          isRunningRef.current,
          endTimeRef.current,
          remainingRef.current,
          totalDuration
        );
      }

      // App returns to foreground
      if ((prevAppState === 'background' || prevAppState === 'inactive') && nextAppState === 'active') {
        if (isRunningRef.current && endTimeRef.current !== null) {
          const delta = endTimeRef.current - Date.now();
          if (delta <= 0) {
            // Finished in background
            stopTicker();
            setRemainingTime(0);
            setIsRunning(false);
            triggerAlarm();
          } else {
            // Resume ticking with updated delta
            setRemainingTime(delta);
            startTicker();
          }
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription.remove();
    };
  }, [isLoaded, totalDuration]);

  // Start active countdown ticker
  const startTicker = () => {
    stopTicker();

    intervalIdRef.current = setInterval(() => {
      if (endTimeRef.current !== null) {
        const delta = endTimeRef.current - Date.now();
        if (delta <= 0) {
          stopTicker();
          setRemainingTime(0);
          setIsRunning(false);
          triggerAlarm();
        } else {
          setRemainingTime(delta);
          // Set ring progress
          if (totalDuration > 0) {
            progressPercent.value = withTiming(delta / totalDuration, { duration: 100 });
          }
        }
      }
    }, 100);
  };

  const stopTicker = () => {
    if (intervalIdRef.current) {
      clearInterval(intervalIdRef.current);
      intervalIdRef.current = null;
    }
  };

  // Trigger Alarm Complete State
  const triggerAlarm = () => {
    setShowAlarm(true);
    clearTimerState();

    // Loop alarm haptics
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    alarmIntervalRef.current = setInterval(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    }, 1500);
  };

  const stopAlarm = () => {
    setShowAlarm(false);
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
  };

  // Adjust config values
  const adjustUnit = (unit: 'h' | 'm' | 's', amount: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    if (unit === 'h') {
      setHours((prev) => Math.max(0, Math.min(23, prev + amount)));
    } else if (unit === 'm') {
      setMinutes((prev) => Math.max(0, Math.min(59, prev + amount)));
    } else {
      setSeconds((prev) => Math.max(0, Math.min(59, prev + amount)));
    }
  };

  // Launch preset timer
  const launchPreset = async (durationMs: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    stopAlarm();
    setTotalDuration(durationMs);
    setRemainingTime(durationMs);
    setIsConfiguring(false);
    setIsRunning(true);
    progressPercent.value = 1;

    const now = Date.now();
    const end = now + durationMs;
    endTimeRef.current = end;

    startTicker();
    await saveTimerState(true, end, durationMs, durationMs);
  };

  // Control Actions
  const handleStartTimer = async () => {
    const totalMs = (hours * 3600 + minutes * 60 + seconds) * 1000;
    if (totalMs === 0) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    setTotalDuration(totalMs);
    setRemainingTime(totalMs);
    setIsConfiguring(false);
    setIsRunning(true);
    progressPercent.value = 1;

    const now = Date.now();
    const end = now + totalMs;
    endTimeRef.current = end;

    startTicker();
    await saveTimerState(true, end, totalMs, totalMs);
  };

  const handlePauseTimer = async () => {
    if (!isRunning) return;

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    stopTicker();

    setIsRunning(false);
    const rem = remainingTime;
    endTimeRef.current = null;

    await saveTimerState(false, null, rem, totalDuration);
  };

  const handleResumeTimer = async () => {
    if (isRunning) return;

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    setIsRunning(true);
    const end = Date.now() + remainingTime;
    endTimeRef.current = end;

    startTicker();
    await saveTimerState(true, end, remainingTime, totalDuration);
  };

  const handleCancelTimer = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    stopTicker();
    stopAlarm();

    setIsRunning(false);
    setIsConfiguring(true);
    setRemainingTime(0);
    endTimeRef.current = null;

    progressPercent.value = 1;

    await clearTimerState();
  };

  const animatedAlarmStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: alarmPulse.value }],
    };
  });

  const animatedProgressRingStyle = useAnimatedStyle(() => {
    return {
      opacity: progressPercent.value,
    };
  });

  if (!isLoaded) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Loading Timer...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'left', 'right']}>
      {/* Header Bar */}
      <View style={styles.header}>
        <View style={styles.brandContainer}>
          <Text style={[styles.logoText, { color: theme.text }]}>
            Chrono<Text style={{ color: theme.accent }}>Timer</Text>
          </Text>
          <View style={[styles.pulseDot, isRunning ? styles.pulseDotActive : { backgroundColor: theme.textSecondary }]} />
        </View>

        {!isConfiguring && (
          <Pressable
            onPress={handleCancelTimer}
            style={({ pressed }) => [
              styles.headerButton,
              { backgroundColor: theme.cardBackground },
              pressed && { opacity: 0.8 },
            ]}
          >
            <Feather name="x" size={16} color={theme.rose} />
            <Text style={[styles.headerButtonText, { color: theme.rose }]}>Cancel</Text>
          </Pressable>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Background Status Indicator */}
        <View style={[styles.bgStatusContainer, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
          <Feather name="shield" size={14} color={isRunning ? theme.accent : theme.textSecondary} />
          <Text style={[styles.bgStatusText, { color: theme.textSecondary }]}>
            {isRunning ? 'Timer ticking. Alerts fire reliably in background.' : 'Timer standby active.'}
          </Text>
        </View>

        {isConfiguring ? (
          /* CONFIGURATION VIEW */
          <View style={styles.configContainer}>
            <Text style={[styles.configTitle, { color: theme.text }]}>Set Duration</Text>

            {/* Adjustment Selector Grid */}
            <View style={styles.gridContainer}>
              {/* HOURS */}
              <View style={[styles.unitCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
                <Text style={[styles.unitLabel, { color: theme.textSecondary }]}>HOURS</Text>
                <Pressable onPress={() => adjustUnit('h', 1)} style={styles.adjustBtn}>
                  <Feather name="chevron-up" size={24} color={theme.text} />
                </Pressable>
                <Text style={[styles.unitValue, { color: theme.text }]}>
                  {hours.toString().padStart(2, '0')}
                </Text>
                <Pressable onPress={() => adjustUnit('h', -1)} style={styles.adjustBtn}>
                  <Feather name="chevron-down" size={24} color={theme.text} />
                </Pressable>
              </View>

              {/* MINUTES */}
              <View style={[styles.unitCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
                <Text style={[styles.unitLabel, { color: theme.textSecondary }]}>MINUTES</Text>
                <Pressable onPress={() => adjustUnit('m', 1)} style={styles.adjustBtn}>
                  <Feather name="chevron-up" size={24} color={theme.text} />
                </Pressable>
                <Text style={[styles.unitValue, { color: theme.text }]}>
                  {minutes.toString().padStart(2, '0')}
                </Text>
                <Pressable onPress={() => adjustUnit('m', -1)} style={styles.adjustBtn}>
                  <Feather name="chevron-down" size={24} color={theme.text} />
                </Pressable>
              </View>

              {/* SECONDS */}
              <View style={[styles.unitCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
                <Text style={[styles.unitLabel, { color: theme.textSecondary }]}>SECONDS</Text>
                <Pressable onPress={() => adjustUnit('s', 1)} style={styles.adjustBtn}>
                  <Feather name="chevron-up" size={24} color={theme.text} />
                </Pressable>
                <Text style={[styles.unitValue, { color: theme.text }]}>
                  {seconds.toString().padStart(2, '0')}
                </Text>
                <Pressable onPress={() => adjustUnit('s', -1)} style={styles.adjustBtn}>
                  <Feather name="chevron-down" size={24} color={theme.text} />
                </Pressable>
              </View>
            </View>

            {/* Launch Action */}
            <Pressable
              onPress={handleStartTimer}
              style={({ pressed }) => [
                styles.largeStartBtn,
                { backgroundColor: theme.accent },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Feather name="play" size={20} color="#FFFFFF" />
              <Text style={styles.largeStartBtnText}>Start Timer</Text>
            </Pressable>

            {/* Presets Grid */}
            <View style={styles.presetsSection}>
              <Text style={[styles.presetsTitle, { color: theme.text }]}>Quick Presets</Text>
              <View style={styles.presetsGrid}>
                {PRESETS.map((preset, idx) => (
                  <Pressable
                    key={idx}
                    onPress={() => launchPreset(preset.value)}
                    style={({ pressed }) => [
                      styles.presetItem,
                      { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder },
                      pressed && { opacity: 0.75 },
                    ]}
                  >
                    <Feather name="clock" size={14} color={theme.accent} />
                    <Text style={[styles.presetText, { color: theme.text }]}>{preset.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        ) : (
          /* ACTIVE RUNNING COUNTDOWN VIEW */
          <View style={styles.runningContainer}>
            <View style={styles.dialWrapper}>
              {/* Glowing Outline */}
              <Animated.View
                style={[
                  styles.pulseRing,
                  { borderColor: theme.accent, borderStyle: isRunning ? 'solid' : 'dashed' },
                  animatedProgressRingStyle,
                ]}
              />

              {/* Central Display */}
              <View
                style={[
                  styles.dialInner,
                  {
                    backgroundColor: theme.cardBackground,
                    borderColor: theme.cardBorder,
                    shadowColor: theme.glowColor,
                  },
                ]}
              >
                <Text style={[styles.digitalTimeOnly, { color: theme.text }]}>
                  {formatTimerTime(remainingTime)}
                </Text>

                <Text style={[styles.dialSubtitle, { color: theme.textSecondary }]}>
                  {isRunning ? 'Ticking Down' : 'Paused'}
                </Text>
              </View>
            </View>

            {/* Active Controls */}
            <View style={styles.controlsRow}>
              {/* Cancel Button */}
              <Pressable
                onPress={handleCancelTimer}
                style={({ pressed }) => [
                  styles.controlButton,
                  styles.secondaryButton,
                  { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Feather name="x" size={20} color={theme.text} />
                <Text style={[styles.controlButtonText, { color: theme.text }]}>Cancel</Text>
              </Pressable>

              {/* Pause or Resume Button */}
              <Pressable
                onPress={isRunning ? handlePauseTimer : handleResumeTimer}
                style={({ pressed }) => [
                  styles.controlButton,
                  { backgroundColor: isRunning ? theme.rose : theme.accent },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Feather name={isRunning ? 'pause' : 'play'} size={20} color="#FFFFFF" />
                <Text style={[styles.controlButtonText, { color: '#FFFFFF', fontWeight: '700' }]}>
                  {isRunning ? 'Pause' : 'Resume'}
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>

      {/* FULL SCREEN ALARM MODAL */}
      <Modal visible={showAlarm} animationType="slide" transparent={true}>
        <View style={[styles.alarmOverlay, { backgroundColor: theme.background }]}>
          <Animated.View style={[styles.alarmContent, animatedAlarmStyle]}>
            <View style={[styles.alarmIconOuter, { backgroundColor: `${theme.rose}20` }]}>
              <Feather name="bell" size={64} color={theme.rose} style={styles.alarmBell} />
            </View>

            <Text style={[styles.alarmTitle, { color: theme.text }]}>{"Time's Up!"}</Text>
            <Text style={[styles.alarmDescription, { color: theme.textSecondary }]}>
              Your countdown completed successfully.
            </Text>

            <Pressable
              onPress={handleCancelTimer}
              style={({ pressed }) => [
                styles.alarmStopBtn,
                { backgroundColor: theme.rose },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Feather name="slash" size={20} color="#FFFFFF" />
              <Text style={styles.alarmStopText}>Dismiss Alarm</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '500',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  brandContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  logoText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pulseDotActive: {
    backgroundColor: '#06B6D4',
    shadowColor: '#06B6D4',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 16,
  },
  headerButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.four,
    paddingBottom: BottomTabInset + Spacing.five,
  },
  bgStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: Spacing.four,
  },
  bgStatusText: {
    fontSize: 11,
    fontWeight: '500',
    flex: 1,
  },
  configContainer: {
    marginTop: Spacing.two,
  },
  configTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: Spacing.three,
    paddingHorizontal: Spacing.one,
  },
  gridContainer: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginBottom: Spacing.five,
  },
  unitCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: Spacing.three,
    alignItems: 'center',
  },
  unitLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: Spacing.one,
  },
  unitValue: {
    fontSize: 32,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginVertical: Spacing.one,
  },
  adjustBtn: {
    padding: Spacing.two,
  },
  largeStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    height: 54,
    borderRadius: 27,
    marginBottom: Spacing.five,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  largeStartBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  presetsSection: {
    marginTop: Spacing.two,
  },
  presetsTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: Spacing.three,
  },
  presetsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  presetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    width: (width - Spacing.four * 2 - Spacing.two * 2) / 3, // Perfect 3 columns layout
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 13,
    fontWeight: '600',
  },
  runningContainer: {
    alignItems: 'center',
    marginTop: Spacing.four,
  },
  dialWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.four,
    height: TIMER_SIZE + 40,
  },
  pulseRing: {
    position: 'absolute',
    width: TIMER_SIZE + 24,
    height: TIMER_SIZE + 24,
    borderRadius: (TIMER_SIZE + 24) / 2,
    borderWidth: 1.5,
  },
  dialInner: {
    width: TIMER_SIZE,
    height: TIMER_SIZE,
    borderRadius: TIMER_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  digitalTimeOnly: {
    fontSize: 54,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  dialSubtitle: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginTop: Spacing.two,
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
    marginTop: Spacing.four,
    width: '100%',
    paddingHorizontal: Spacing.three,
  },
  controlButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    height: 52,
    borderRadius: 26,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  secondaryButton: {
    borderWidth: 1,
  },
  controlButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  alarmOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alarmContent: {
    alignItems: 'center',
    padding: Spacing.six,
    width: '100%',
  },
  alarmIconOuter: {
    width: 140,
    height: 140,
    borderRadius: 70,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.four,
  },
  alarmBell: {
    transform: [{ rotate: '0deg' }], // can animate ring if needed
  },
  alarmTitle: {
    fontSize: 32,
    fontWeight: '800',
    marginBottom: Spacing.two,
  },
  alarmDescription: {
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    marginBottom: Spacing.six,
  },
  alarmStopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
    height: 56,
    borderRadius: 28,
    paddingHorizontal: Spacing.six,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 5,
  },
  alarmStopText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});

