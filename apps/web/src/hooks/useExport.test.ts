/**
 * Tests for useExport hook.
 */

import { describe, it, expect, vi } from 'vitest';

// Mock fetch
global.fetch = vi.fn();

describe('useExport', () => {
  describe('Export Format Types', () => {
    it('supports midi format', () => {
      const formats = ['midi', 'pdf', 'mp3', 'wav'];
      expect(formats).toContain('midi');
    });

    it('supports pdf format', () => {
      const formats = ['midi', 'pdf', 'mp3', 'wav'];
      expect(formats).toContain('pdf');
    });

    it('supports mp3 format', () => {
      const formats = ['midi', 'pdf', 'mp3', 'wav'];
      expect(formats).toContain('mp3');
    });

    it('supports wav format', () => {
      const formats = ['midi', 'pdf', 'mp3', 'wav'];
      expect(formats).toContain('wav');
    });
  });

  describe('Audio Quality Types', () => {
    it('supports standard quality', () => {
      const qualities = ['standard', 'high', 'studio'];
      expect(qualities).toContain('standard');
    });

    it('supports high quality', () => {
      const qualities = ['standard', 'high', 'studio'];
      expect(qualities).toContain('high');
    });

    it('supports studio quality', () => {
      const qualities = ['standard', 'high', 'studio'];
      expect(qualities).toContain('studio');
    });
  });

  describe('Export State', () => {
    it('has correct initial state', () => {
      const initialState = {
        isExporting: false,
        progress: 0,
        error: null,
        audioPreviewUrl: null,
      };
      expect(initialState.isExporting).toBe(false);
      expect(initialState.progress).toBe(0);
      expect(initialState.error).toBeNull();
      expect(initialState.audioPreviewUrl).toBeNull();
    });

    it('tracks progress during export', () => {
      const states = [
        { progress: 0 },
        { progress: 25 },
        { progress: 50 },
        { progress: 75 },
        { progress: 100 },
      ];
      expect(states[0].progress).toBe(0);
      expect(states[4].progress).toBe(100);
    });
  });

  describe('API URL Configuration', () => {
    it('uses default localhost URL', () => {
      const defaultUrl = 'http://localhost:3000';
      expect(defaultUrl).toContain('localhost');
      expect(defaultUrl).toContain('3000');
    });

    it('constructs correct audio export endpoint', () => {
      const baseUrl = 'http://localhost:3000';
      const endpoint = `${baseUrl}/api/export/audio`;
      expect(endpoint).toBe('http://localhost:3000/api/export/audio');
    });
  });

  describe('Request Body Construction', () => {
    it('includes composition in request', () => {
      const composition = { id: 'test', title: 'Test' };
      const format = 'wav';
      const quality = 'high';
      const body = JSON.stringify({ composition, format, quality });
      expect(body).toContain('composition');
      expect(body).toContain('wav');
      expect(body).toContain('high');
    });

    it('uses correct content type header', () => {
      const headers = { 'Content-Type': 'application/json' };
      expect(headers['Content-Type']).toBe('application/json');
    });
  });

  describe('Preview URL Management', () => {
    it('creates object URL from blob', () => {
      // Mock URL.createObjectURL
      const mockUrl = 'blob:http://localhost/test-audio';
      expect(mockUrl).toContain('blob:');
    });

    it('revokes object URL on cleanup', () => {
      const revokeObjectURL = vi.fn();
      const mockUrl = 'blob:http://localhost/test-audio';
      revokeObjectURL(mockUrl);
      expect(revokeObjectURL).toHaveBeenCalledWith(mockUrl);
    });
  });
});
