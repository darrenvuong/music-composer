import type { ApiResponse } from 'types';

const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

export async function fetchHealth(): Promise<ApiResponse<{ status: string }>> {
  const response = await fetch(`${API_BASE}/health`);
  const data = await response.json();
  return { data };
}
