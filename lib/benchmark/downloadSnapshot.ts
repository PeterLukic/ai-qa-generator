import type { BenchmarkSnapshot } from "./types";

export function downloadBenchmarkSnapshot(snapshot: BenchmarkSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2) + "\n"], { type: "application/json" });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);

  try {
    link.href = url;
    link.download = `${snapshot.id}.json`;
    link.hidden = true;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
