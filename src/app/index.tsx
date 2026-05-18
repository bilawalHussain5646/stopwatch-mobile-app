import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  cancelAnimation,
} from 'react-native-reanimated';

import { useStopwatch } from '@/hooks/use-stopwatch';
import { formatStopwatchTime } from '@/utils/time';
import { useTheme } from '@/hooks/use-theme';
import { BottomTabInset, Spacing } from '@/constants/theme';

const { width } = Dimensions.get('window');
const DIAL_SIZE = Math.min(width * 0.72, 280);

export default function StopwatchScreen() {
  const theme = useTheme();
  const {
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
    performance,
  } = useStopwatch();

  const [saveModalVisible, setSaveModalVisible] = useState(false);
  const [sessionTitle, setSessionTitle] = useState('');
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);

  // Animated pulse ring scale & opacity
  const pulseScale = useSharedValue(1);
  const pulseOpacity = useSharedValue(0.6);

  useEffect(() => {
    if (isRunning) {
      pulseScale.value = withRepeat(
        withTiming(1.15, { duration: 1500 }),
        -1, // infinite
        false // do not reverse, loop from start
      );
      pulseOpacity.value = withRepeat(
        withSequence(
          withTiming(0.1, { duration: 1500 }),
          withTiming(0.6, { duration: 0 })
        ),
        -1,
        false
      );
    } else {
      cancelAnimation(pulseScale);
      cancelAnimation(pulseOpacity);
      pulseScale.value = 1;
      pulseOpacity.value = 0.6;
    }
  }, [isRunning]);

  const timeParts = formatStopwatchTime(time);

  // Calculate live stats
  const totalLapsCount = laps.length;
  const fastestLap = laps.find((l) => l.id === performance.fastestId);

  const averageLapTime =
    totalLapsCount > 0
      ? laps.reduce((acc, curr) => acc + curr.lapTime, 0) / totalLapsCount
      : 0;

  const animatedPulseStyle = useAnimatedStyle(() => {
    return {
      transform: [{ scale: pulseScale.value }],
      opacity: pulseOpacity.value,
    };
  });

  const handleOpenSaveModal = () => {
    const timeFormatted = new Date().toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    setSessionTitle(`Session at ${timeFormatted}`);
    setSaveModalVisible(true);
  };

  const handleConfirmSave = () => {
    saveSession(sessionTitle);
    setSaveModalVisible(false);
    setSessionTitle('');
  };

  const toggleExpandSession = (sessionId: string) => {
    setExpandedSessionId(expandedSessionId === sessionId ? null : sessionId);
  };

  if (!isLoaded) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.loadingText, { color: theme.textSecondary }]}>Loading ChronoFlow...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top', 'left', 'right']}>
      {/* Header Bar */}
      <View style={styles.header}>
        <View style={styles.brandContainer}>
          <Text style={[styles.logoText, { color: theme.text }]}>
            Chrono<Text style={{ color: theme.primary }}>Flow</Text>
          </Text>
          <View style={[styles.pulseDot, isRunning ? styles.pulseDotActive : { backgroundColor: theme.textSecondary }]} />
        </View>

        <Pressable
          onPress={toggleKeepAwake}
          style={({ pressed }) => [
            styles.headerButton,
            { backgroundColor: keepAwakeEnabled ? theme.primary : theme.cardBackground },
            pressed && { opacity: 0.8 },
          ]}
        >
          <Feather
            name={keepAwakeEnabled ? 'zap' : 'zap-off'}
            size={16}
            color={keepAwakeEnabled ? '#FFFFFF' : theme.text}
          />
          <Text style={[styles.headerButtonText, { color: keepAwakeEnabled ? '#FFFFFF' : theme.text }]}>
            {keepAwakeEnabled ? 'Awake On' : 'Awake Off'}
          </Text>
        </Pressable>
      </View>

      {/* Main Scrollable Content */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Background Status Indicator */}
        <View style={[styles.bgStatusContainer, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
          <Feather name="shield" size={14} color={isRunning ? theme.emerald : theme.textSecondary} />
          <Text style={[styles.bgStatusText, { color: theme.textSecondary }]}>
            {isRunning ? 'Stopwatch active. Runs perfectly if minimized.' : 'Background standby active.'}
          </Text>
        </View>

        {/* Circular Display Dial */}
        <View style={styles.dialWrapper}>
          {/* Animated Glowing Ring */}
          <Animated.View
            style={[
              styles.pulseRing,
              { borderColor: isRunning ? theme.primary : 'transparent' },
              animatedPulseStyle,
            ]}
          />

          {/* Central Dial Structure */}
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
            {/* Hours display (optional) */}
            {timeParts.hours && (
              <Text style={[styles.hoursText, { color: theme.textSecondary }]}>
                {timeParts.hours}:
              </Text>
            )}

            {/* Minutes : Seconds display */}
            <View style={styles.digitalRow}>
              <Text style={[styles.digitalTime, { color: theme.text }]}>
                {timeParts.minutes}:{timeParts.seconds}
              </Text>
              <Text style={[styles.digitalCenti, { color: theme.primary }]}>
                .{timeParts.centiseconds}
              </Text>
            </View>

            {/* Small live info caption */}
            <Text style={[styles.dialSubtitle, { color: theme.textSecondary }]}>
              {isRunning
                ? `Lap ${laps.length + 1} ongoing`
                : laps.length > 0
                ? `${laps.length} Laps Completed`
                : 'Ready'}
            </Text>
          </View>
        </View>

        {/* Live stats row */}
        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>LAPS</Text>
            <Text style={[styles.statValue, { color: theme.text }]}>{totalLapsCount}</Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>FASTEST LAP</Text>
            <Text
              style={[
                styles.statValue,
                { color: fastestLap ? theme.emerald : theme.text, fontSize: 15 },
              ]}
            >
              {fastestLap ? formatStopwatchTime(fastestLap.lapTime).formatted : '--:--.--'}
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>AVG LAP</Text>
            <Text style={[styles.statValue, { color: theme.text, fontSize: 15 }]}>
              {averageLapTime > 0 ? formatStopwatchTime(averageLapTime).formatted : '--:--.--'}
            </Text>
          </View>
        </View>

        {/* Primary Controls Row */}
        <View style={styles.controlsRow}>
          {/* LAP or RESET Button */}
          <Pressable
            disabled={time === 0}
            onPress={isRunning ? lap : reset}
            style={({ pressed }) => [
              styles.controlButton,
              styles.secondaryButton,
              { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder },
              time === 0 && { opacity: 0.35 },
              pressed && time > 0 && { opacity: 0.7 },
            ]}
          >
            <Feather
              name={isRunning ? 'plus-circle' : 'rotate-ccw'}
              size={20}
              color={theme.text}
            />
            <Text style={[styles.controlButtonText, { color: theme.text }]}>
              {isRunning ? 'Lap' : 'Reset'}
            </Text>
          </Pressable>

          {/* START or PAUSE Button */}
          <Pressable
            onPress={isRunning ? pause : start}
            style={({ pressed }) => [
              styles.controlButton,
              { backgroundColor: isRunning ? theme.rose : theme.emerald },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Feather
              name={isRunning ? 'pause' : 'play'}
              size={22}
              color="#FFFFFF"
            />
            <Text style={[styles.controlButtonText, { color: '#FFFFFF', fontWeight: '700' }]}>
              {isRunning ? 'Pause' : 'Start'}
            </Text>
          </Pressable>

          {/* SAVE BUTTON (Visible only when paused and time > 0) */}
          {!isRunning && time > 0 && (
            <Pressable
              onPress={handleOpenSaveModal}
              style={({ pressed }) => [
                styles.controlButton,
                { backgroundColor: theme.primary },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Feather name="save" size={20} color="#FFFFFF" />
              <Text style={[styles.controlButtonText, { color: '#FFFFFF' }]}>Save</Text>
            </Pressable>
          )}
        </View>

        {/* Laps List Section */}
        {laps.length > 0 && (
          <View style={styles.sectionContainer}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>Lap Splits</Text>
              <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
                Scroll to view
              </Text>
            </View>

            <View style={[styles.lapsListCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
              {/* Lap Table Header */}
              <View style={[styles.lapRow, styles.lapTableHeader, { borderBottomColor: theme.cardBorder }]}>
                <Text style={[styles.lapHeaderCell, { color: theme.textSecondary }]}>LAP</Text>
                <Text style={[styles.lapHeaderCell, { color: theme.textSecondary, textAlign: 'right' }]}>LAP TIME</Text>
                <Text style={[styles.lapHeaderCell, { color: theme.textSecondary, textAlign: 'right' }]}>TOTAL TIME</Text>
              </View>

              <View style={styles.lapListWrapper}>
                {laps.map((item) => {
                  const isFastest = item.id === performance.fastestId;
                  const isSlowest = item.id === performance.slowestId;
                  const performanceColor = isFastest
                    ? theme.emerald
                    : isSlowest
                    ? theme.rose
                    : theme.text;

                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.lapRow,
                        { borderBottomColor: theme.cardBorder },
                        isFastest && { backgroundColor: `${theme.emerald}0A` },
                        isSlowest && { backgroundColor: `${theme.rose}0A` },
                      ]}
                    >
                      <View style={styles.lapNumberCol}>
                        <Text style={[styles.lapCell, { color: theme.textSecondary }]}>
                          #{item.lapNumber.toString().padStart(2, '0')}
                        </Text>
                        {isFastest && (
                          <View style={[styles.tag, { backgroundColor: theme.emerald }]}>
                            <Text style={styles.tagText}>Fast</Text>
                          </View>
                        )}
                        {isSlowest && (
                          <View style={[styles.tag, { backgroundColor: theme.rose }]}>
                            <Text style={styles.tagText}>Slow</Text>
                          </View>
                        )}
                      </View>
                      <Text style={[styles.lapCell, { color: performanceColor, textAlign: 'right', fontWeight: isFastest || isSlowest ? '600' : '400' }]}>
                        {formatStopwatchTime(item.lapTime).formatted}
                      </Text>
                      <Text style={[styles.lapCell, { color: theme.textSecondary, textAlign: 'right' }]}>
                        {formatStopwatchTime(item.overallTime).formatted}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        )}

        {/* Collapsible History Section */}
        <View style={styles.sectionContainer}>
          <Pressable
            onPress={() => setHistoryExpanded(!historyExpanded)}
            style={({ pressed }) => [
              styles.historyAccordionHeader,
              { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder },
              pressed && { opacity: 0.9 },
            ]}
          >
            <View style={styles.historyAccordionLeft}>
              <Feather name="clock" size={18} color={theme.primary} />
              <Text style={[styles.historyAccordionTitle, { color: theme.text }]}>
                Workout History
              </Text>
              <View style={[styles.historyBadge, { backgroundColor: theme.primary }]}>
                <Text style={styles.historyBadgeText}>{savedSessions.length}</Text>
              </View>
            </View>
            <Feather
              name={historyExpanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={theme.textSecondary}
            />
          </Pressable>

          {historyExpanded && (
            <View style={styles.historyListContainer}>
              {savedSessions.length === 0 ? (
                <View style={[styles.emptyHistoryCard, { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder }]}>
                  <Feather name="folder" size={28} color={theme.textSecondary} style={{ marginBottom: Spacing.one }} />
                  <Text style={[styles.emptyHistoryText, { color: theme.textSecondary }]}>
                    No saved workouts yet.
                  </Text>
                  <Text style={[styles.emptyHistorySub, { color: theme.textSecondary }]}>
                    Record some laps and click Save!
                  </Text>
                </View>
              ) : (
                savedSessions.map((session) => {
                  const isExpanded = expandedSessionId === session.id;
                  return (
                    <View
                      key={session.id}
                      style={[
                        styles.sessionItem,
                        { backgroundColor: theme.cardBackground, borderColor: theme.cardBorder },
                      ]}
                    >
                      {/* Session Header */}
                      <Pressable
                        onPress={() => toggleExpandSession(session.id)}
                        style={styles.sessionHeaderRow}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.sessionTitleText, { color: theme.text }]}>
                            {session.title}
                          </Text>
                          <Text style={[styles.sessionDateText, { color: theme.textSecondary }]}>
                            {session.date}
                          </Text>
                        </View>

                        <View style={styles.sessionRightContainer}>
                          <Text style={[styles.sessionDuration, { color: theme.primary }]}>
                            {formatStopwatchTime(session.totalTime).formatted}
                          </Text>

                          <Pressable
                            onPress={() => deleteSession(session.id)}
                            style={({ pressed }) => [
                              styles.sessionDeleteBtn,
                              pressed && { opacity: 0.6 },
                            ]}
                          >
                            <Feather name="trash-2" size={16} color={theme.rose} />
                          </Pressable>

                          <Feather
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={18}
                            color={theme.textSecondary}
                          />
                        </View>
                      </Pressable>

                      {/* Expanded Lap Breakdown */}
                      {isExpanded && (
                        <View style={[styles.sessionDetails, { borderTopColor: theme.cardBorder }]}>
                          <Text style={[styles.sessionDetailsTitle, { color: theme.textSecondary }]}>
                            Lap Details ({session.laps.length})
                          </Text>
                          {session.laps.map((lapItem, index) => (
                            <View key={lapItem.id} style={styles.sessionLapRow}>
                              <Text style={[styles.sessionLapLabel, { color: theme.textSecondary }]}>
                                Lap {lapItem.lapNumber}
                              </Text>
                              <Text style={[styles.sessionLapValue, { color: theme.text }]}>
                                {formatStopwatchTime(lapItem.lapTime).formatted}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}
        </View>
      </ScrollView>

      {/* Save Session Dialog Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={saveModalVisible}
        onRequestClose={() => setSaveModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={[styles.modalCard, { backgroundColor: theme.backgroundElement, borderColor: theme.cardBorder }]}>
            <View style={styles.modalHeader}>
              <Feather name="bookmark" size={24} color={theme.primary} />
              <Text style={[styles.modalTitle, { color: theme.text }]}>Save Workout</Text>
            </View>

            <Text style={[styles.modalDescription, { color: theme.textSecondary }]}>
              Enter a name to easily identify this workout in your history logs.
            </Text>

            <TextInput
              value={sessionTitle}
              onChangeText={setSessionTitle}
              placeholder="e.g., Morning Sprint, Core Hold"
              placeholderTextColor={theme.textSecondary}
              style={[
                styles.modalInput,
                { color: theme.text, borderColor: theme.cardBorder, backgroundColor: theme.background },
              ]}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <Pressable
                onPress={() => setSaveModalVisible(false)}
                style={({ pressed }) => [
                  styles.modalBtn,
                  styles.modalCancelBtn,
                  { borderColor: theme.cardBorder },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text style={[styles.modalCancelText, { color: theme.textSecondary }]}>Cancel</Text>
              </Pressable>

              <Pressable
                onPress={handleConfirmSave}
                style={({ pressed }) => [
                  styles.modalBtn,
                  styles.modalSaveBtn,
                  { backgroundColor: theme.primary },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Text style={styles.modalSaveText}>Save Session</Text>
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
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
    backgroundColor: '#10B981',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
    elevation: 4,
  },
  headerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  headerButtonText: {
    fontSize: 12,
    fontWeight: '600',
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
  dialWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: Spacing.four,
    height: DIAL_SIZE + 40,
  },
  pulseRing: {
    position: 'absolute',
    width: DIAL_SIZE + 24,
    height: DIAL_SIZE + 24,
    borderRadius: (DIAL_SIZE + 24) / 2,
    borderWidth: 1.5,
  },
  dialInner: {
    width: DIAL_SIZE,
    height: DIAL_SIZE,
    borderRadius: DIAL_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  hoursText: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 2,
    fontVariant: ['tabular-nums'],
    marginBottom: -4,
  },
  digitalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  digitalTime: {
    fontSize: 48,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  digitalCenti: {
    fontSize: 26,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dialSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
    marginTop: Spacing.two,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginBottom: Spacing.five,
  },
  statCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.two,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: Spacing.one,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.five,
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
  sectionContainer: {
    marginBottom: Spacing.four,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.two,
    paddingHorizontal: Spacing.one,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 11,
    fontWeight: '500',
  },
  lapsListCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  lapTableHeader: {
    borderBottomWidth: 1,
    paddingVertical: Spacing.two,
  },
  lapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.three,
    borderBottomWidth: 1,
  },
  lapHeaderCell: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    flex: 1,
  },
  lapCell: {
    fontSize: 14,
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  lapNumberCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    flex: 1,
  },
  lapListWrapper: {
    maxHeight: 240,
  },
  tag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
    textTransform: 'uppercase',
  },
  historyAccordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    borderRadius: 16,
    borderWidth: 1,
  },
  historyAccordionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  historyAccordionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  historyBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  historyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  historyListContainer: {
    marginTop: Spacing.two,
    gap: Spacing.two,
  },
  emptyHistoryCard: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: Spacing.five,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyHistoryText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyHistorySub: {
    fontSize: 11,
    marginTop: 2,
  },
  sessionItem: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  sessionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
  },
  sessionTitleText: {
    fontSize: 14,
    fontWeight: '700',
  },
  sessionDateText: {
    fontSize: 11,
    marginTop: 2,
  },
  sessionRightContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  sessionDuration: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  sessionDeleteBtn: {
    padding: 6,
  },
  sessionDetails: {
    borderTopWidth: 1,
    paddingVertical: Spacing.three,
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  sessionDetailsTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: Spacing.one,
  },
  sessionLapRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sessionLapLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  sessionLapValue: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
  },
  modalCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    borderWidth: 1,
    padding: Spacing.four,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 15,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    marginBottom: Spacing.two,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  modalDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: Spacing.three,
  },
  modalInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: Spacing.four,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  modalBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtn: {
    borderWidth: 1,
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '600',
  },
  modalSaveBtn: {
    // Background colored in theme.primary
  },
  modalSaveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});

