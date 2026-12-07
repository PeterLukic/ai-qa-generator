"use client";

import { useState } from "react";
import { createBenchmarkSnapshot, type BenchmarkCapture } from "@/lib/benchmark/createSnapshot";
import { downloadBenchmarkSnapshot } from "@/lib/benchmark/downloadSnapshot";
import { benchmarkScenarios } from "@/lib/benchmark/scenarios";

export function BenchmarkSnapshotDownload(capture: BenchmarkCapture) {
  const [scenarioId, setScenarioId] = useState("");
  const [error, setError] = useState("");
  const scenarios = benchmarkScenarios.filter(({ workflow }) => workflow === capture.workflow);

  function download() {
    try {
      downloadBenchmarkSnapshot(createBenchmarkSnapshot(capture, scenarioId));
      setError("");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to download the benchmark snapshot.");
    }
  }

  return (
    <div className="mb-5">
      <div className="flex flex-wrap items-end justify-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-700">
          Benchmark scenario
          <select
            value={scenarioId}
            onChange={(event) => {
              setScenarioId(event.target.value);
              setError("");
            }}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          >
            <option value="">Select a scenario</option>
            {scenarios.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <button
          type="button"
          onClick={download}
          disabled={!scenarioId}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Download Benchmark Snapshot
        </button>
      </div>
      {error && <p role="alert" className="mt-2 text-right text-sm text-red-700">{error}</p>}
    </div>
  );
}
