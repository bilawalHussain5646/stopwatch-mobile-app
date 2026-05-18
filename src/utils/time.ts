/**
 * Formats milliseconds into hours, minutes, seconds, and centiseconds (hundredths of a second)
 * Suitable for a high-precision stopwatch.
 */
export function formatStopwatchTime(totalMs: number) {
  if (totalMs < 0) totalMs = 0;

  const centiseconds = Math.floor((totalMs % 1000) / 10);
  const totalSeconds = Math.floor(totalMs / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  const pad = (num: number) => num.toString().padStart(2, '0');

  return {
    hours: hours > 0 ? pad(hours) : null,
    minutes: pad(minutes),
    seconds: pad(seconds),
    centiseconds: pad(centiseconds),
    // Returns HH:MM:SS.cc or MM:SS.cc depending on magnitude
    formatted: hours > 0 
      ? `${pad(hours)}:${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`
      : `${pad(minutes)}:${pad(seconds)}.${pad(centiseconds)}`,
  };
}

/**
 * Formats milliseconds into standard clock format MM:SS for countdown timer
 */
export function formatTimerTime(totalMs: number) {
  if (totalMs < 0) totalMs = 0;

  const totalSeconds = Math.floor(totalMs / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);

  const pad = (num: number) => num.toString().padStart(2, '0');

  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}
