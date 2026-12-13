export type Stroke =
  | "freestyle"
  | "backstroke"
  | "breaststroke"
  | "butterfly"
  | "medley";

export type ResultStatus = "time" | "disqualified";

export const strokes: ReadonlyArray<{ value: Stroke; label: string }> = [
  { value: "freestyle", label: "Dowolny" },
  { value: "backstroke", label: "Grzbietowy" },
  { value: "breaststroke", label: "Klasyczny" },
  { value: "butterfly", label: "Motylkowy" },
  { value: "medley", label: "Zmienny" },
];

export function parseSwimTime(value: string): number | null {
  const match = /^(?:(\d{1,3}):)?(\d{1,2}),(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const minutes = Number(match[1] ?? 0);
  const seconds = Number(match[2]);
  const hundredths = Number(match[3]);

  if (seconds > 59 || (minutes === 0 && seconds === 0 && hundredths === 0)) {
    return null;
  }

  return (minutes * 60 + seconds) * 100 + hundredths;
}

export function formatSwimTime(centiseconds: number): string {
  const wholeSeconds = Math.floor(centiseconds / 100);
  const minutes = Math.floor(wholeSeconds / 60);
  const seconds = wholeSeconds % 60;
  const hundredths = centiseconds % 100;
  const secondsText = String(seconds).padStart(minutes > 0 ? 2 : 1, "0");
  const time = `${secondsText},${String(hundredths).padStart(2, "0")}`;

  return minutes > 0 ? `${minutes}:${time}` : time;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) return error.message;
  if (typeof error === "string" && error.trim()) return error;
  return "Wystąpił nieznany błąd.";
}
