// Placeholder types - will be expanded in Phase 2
export interface Note {
  pitch: string;
  duration: number;
}

export interface User {
  id: string;
  email: string;
}

export interface ApiResponse<T> {
  data: T;
  error?: string;
}
