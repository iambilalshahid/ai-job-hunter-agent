import type { Job } from "./job";

export interface JobFilterRequest {
  id: number;
  jobs: Job[];
  query: string;
}

export interface JobFilterResponse {
  id: number;
  jobs: Job[];
}
