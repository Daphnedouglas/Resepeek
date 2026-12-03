type TimedStep = {
  spokenDuration?: string | null;
};

function minutesFromSpokenDuration(raw: string | null | undefined): number {
  if (!raw) return 0;
  const text = raw.trim();
  if (!text || /^null$/i.test(text)) return 0;

  const hours = text.match(/(\d+(?:[.,]\d+)?)\s*(?:jam|hours?|hrs?)\b/i);
  const mins = text.match(/(\d+(?:[.,]\d+)?)\s*(?:minit|menit|minutes?|mins?|min)\b/i);

  let total = 0;
  if (hours) total += Number(hours[1].replace(",", ".")) * 60;
  if (mins) total += Number(mins[1].replace(",", "."));
  if (total > 0) return total;

  const first = text.match(/(\d+(?:[.,]\d+)?)/);
  return first ? Number(first[1].replace(",", ".")) : 0;
}

export function getEstimatedMinutes(steps: TimedStep[] | undefined): number {
  if (!steps?.length) return 0;
  return steps.reduce((sum, step) => sum + minutesFromSpokenDuration(step.spokenDuration), 0);
}

/** Sum spokenDuration minutes from steps. Never uses clip timestamps. */
export function getEstimatedTotalTime(steps: TimedStep[] | undefined): string {
  const total = getEstimatedMinutes(steps);
  if (!(total > 0)) return "Masa tidak dinyatakan";
  return `~${Math.round(total)}+ minit`;
}
