// Music notation types (Phase 2)
export * from './music';

// Application types
export interface User {
  id: string;
  email: string;
}

export interface ApiResponse<T> {
  data: T;
  error?: string;
}
