/** Formats elapsed time using translations from the ui namespace. */
export function formatElapsed(
  ms: number,
  tUi: (key: string, values: Record<string, number>) => string,
): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));

  if (totalSeconds < 60) {
    return tUi("elapsed.seconds", { seconds: totalSeconds });
  }

  const totalMinutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  if (totalMinutes < 60) {
    return tUi(seconds > 0 ? "elapsed.minutesSeconds" : "elapsed.minutes", {
      minutes: totalMinutes,
      seconds,
    });
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return tUi(minutes > 0 ? "elapsed.hoursMinutes" : "elapsed.hours", {
    hours,
    minutes,
  });
}
