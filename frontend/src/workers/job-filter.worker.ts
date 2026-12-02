import type {JobFilterRequest, JobFilterResponse} from "../types/worker";
import {filterAndSortJobs} from "./job-filter.shared";

self.onmessage = (event: MessageEvent<JobFilterRequest>) => {
  const {id, jobs, query} = event.data;
  const response: JobFilterResponse = {id, jobs: filterAndSortJobs(jobs, query)};
  (self as unknown as {postMessage(message: JobFilterResponse): void}).postMessage(response);
};
