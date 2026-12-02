import {useEffect, useRef, useState} from "react";
import type {Job, JobFilterRequest, JobFilterResponse} from "@/types";
import {filterAndSortJobs} from "@/workers/job-filter.shared";

const EMPTY_JOBS: Job[] = [];

/** Offloads job filtering + sorting to a typed Web Worker, with a safe fallback. */
export function useJobFilterWorker(jobs: Job[], query: string): Job[] {
  const [filtered, setFiltered] = useState<Job[]>(() => filterAndSortJobs(jobs, query));
  const workerRef = useRef<Worker | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    try {
      const worker = new Worker(new URL("../workers/job-filter.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = (event: MessageEvent<JobFilterResponse>) => {
        if (event.data.id === requestId.current) setFiltered(event.data.jobs);
      };
      worker.onerror = () => {
        workerRef.current = null;
      };
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
      };
    } catch {
      workerRef.current = null;
      return undefined;
    }
  }, []);

  useEffect(() => {
    const id = ++requestId.current;
    const worker = workerRef.current;
    if (!worker) {
      setFiltered(filterAndSortJobs(jobs, query));
      return;
    }
    const request: JobFilterRequest = {id, jobs, query};
    worker.postMessage(request);
  }, [jobs, query]);

  return filtered;
}

export {EMPTY_JOBS};
