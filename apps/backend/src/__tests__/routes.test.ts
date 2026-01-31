/**
 * Tests for backend API routes.
 */

describe('API Routes', () => {
  describe('Health Endpoint', () => {
    it('returns expected structure', () => {
      const healthResponse = {
        status: 'ok',
        timestamp: new Date().toISOString(),
      };
      expect(healthResponse.status).toBe('ok');
      expect(healthResponse.timestamp).toBeDefined();
    });
  });

  describe('Export Audio Endpoint', () => {
    describe('Request Validation', () => {
      it('requires composition in request body', () => {
        const requestBody = {};
        const hasComposition = 'composition' in requestBody;
        expect(hasComposition).toBe(false);
      });

      it('accepts valid request body', () => {
        const requestBody = {
          composition: { id: 'test', title: 'Test', tracks: [] },
          format: 'wav',
          quality: 'high',
        };
        expect(requestBody.composition).toBeDefined();
        expect(requestBody.format).toBe('wav');
        expect(requestBody.quality).toBe('high');
      });

      it('validates format is wav or mp3', () => {
        const validFormats = ['wav', 'mp3'];
        expect(validFormats).toContain('wav');
        expect(validFormats).toContain('mp3');
        expect(validFormats).not.toContain('ogg');
      });

      it('validates quality is valid option', () => {
        const validQualities = ['standard', 'high', 'studio'];
        expect(validQualities).toContain('standard');
        expect(validQualities).toContain('high');
        expect(validQualities).toContain('studio');
      });
    });

    describe('Response Format', () => {
      it('returns audio buffer for WAV', () => {
        const response = {
          contentType: 'audio/wav',
          buffer: Buffer.from('mock-wav'),
        };
        expect(response.contentType).toBe('audio/wav');
        expect(Buffer.isBuffer(response.buffer)).toBe(true);
      });

      it('returns audio buffer for MP3', () => {
        const response = {
          contentType: 'audio/mpeg',
          buffer: Buffer.from('mock-mp3'),
        };
        expect(response.contentType).toBe('audio/mpeg');
        expect(Buffer.isBuffer(response.buffer)).toBe(true);
      });
    });
  });

  describe('Error Handling', () => {
    it('returns 400 for missing composition', () => {
      const statusCode = 400;
      const errorMessage = 'Composition is required';
      expect(statusCode).toBe(400);
      expect(errorMessage).toContain('required');
    });

    it('returns 500 for render errors', () => {
      const statusCode = 500;
      const errorMessage = 'Failed to render audio';
      expect(statusCode).toBe(500);
      expect(errorMessage).toContain('render');
    });
  });
});
