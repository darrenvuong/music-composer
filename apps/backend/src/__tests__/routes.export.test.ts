/**
 * Route-level tests for /api/export.
 *
 * Uses supertest to drive the real Express app, but mocks the export service
 * so we don't actually shell out to sfizz/ffmpeg. The goal is to lock down
 * the HTTP contract (status codes, validation, response headers) — not to
 * re-test the rendering pipeline.
 */

import request from 'supertest';

// Mock the export service before importing the app
jest.mock('../services/exportService', () => ({
  initializeExportService: jest.fn().mockResolvedValue(undefined),
  renderCompositionToAudio: jest.fn(),
  getRendererInfo: jest.fn().mockReturnValue({
    type: 'sfizz',
    soundfontsDir: '/test/soundfonts',
  }),
}));

import { createApp } from '../app';
import {
  initializeExportService,
  renderCompositionToAudio,
  getRendererInfo,
} from '../services/exportService';

const mockInit = initializeExportService as jest.MockedFunction<typeof initializeExportService>;
const mockRender = renderCompositionToAudio as jest.MockedFunction<typeof renderCompositionToAudio>;
const mockInfo = getRendererInfo as jest.MockedFunction<typeof getRendererInfo>;

const validComposition = {
  schemaVersion: 1,
  id: 'comp-1',
  title: 'Test Comp',
  timeSignature: { numerator: 4, denominator: 4 },
  keySignature: { fifths: 0, mode: 'major' },
  tempo: 120,
  tracks: [
    {
      id: 'track-1',
      name: 'Piano',
      instrumentId: 'piano',
      staves: [{ id: 'stave-1', clef: 'treble', voices: [{ id: 'voice-1', measures: [] }] }],
      volume: 1,
      pan: 0,
      muted: false,
      solo: false,
    },
  ],
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

describe('/health', () => {
  it('returns ok with a timestamp', async () => {
    const app = createApp();
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(typeof res.body.timestamp).toBe('string');
  });
});

describe('GET /api/export/health', () => {
  beforeEach(() => {
    mockInit.mockReset().mockResolvedValue(undefined);
    mockInfo.mockReset().mockReturnValue({
      type: 'sfizz',
      soundfontsDir: '/test/soundfonts',
    });
  });

  it('returns 200 and renderer info when initialization succeeds', async () => {
    const app = createApp();
    const res = await request(app).get('/api/export/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      renderer: 'sfizz',
      soundfontsDir: '/test/soundfonts',
    });
  });

  it('returns 503 with error message when sfizz is unavailable', async () => {
    mockInit.mockRejectedValueOnce(new Error('sfizz_render is not available'));
    const app = createApp();
    const res = await request(app).get('/api/export/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('error');
    expect(res.body.message).toMatch(/sfizz_render is not available/);
  });
});

describe('POST /api/export/audio — validation', () => {
  beforeEach(() => {
    mockInit.mockReset().mockResolvedValue(undefined);
    mockRender.mockReset();
  });

  it('rejects requests with no composition', async () => {
    const app = createApp();
    const res = await request(app).post('/api/export/audio').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid composition data/);
    expect(mockRender).not.toHaveBeenCalled();
  });

  it('rejects compositions missing required fields (id, tracks)', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/export/audio')
      .send({ composition: { title: 'No id or tracks' } });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid composition data/);
  });

  it('rejects unknown audio formats', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/export/audio')
      .send({ composition: validComposition, format: 'flac' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid format/);
  });

  it('rejects unknown quality presets', async () => {
    const app = createApp();
    const res = await request(app)
      .post('/api/export/audio')
      .send({ composition: validComposition, format: 'mp3', quality: 'lossless' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid quality/);
  });
});

describe('POST /api/export/audio — success', () => {
  beforeEach(() => {
    mockInit.mockReset().mockResolvedValue(undefined);
    mockRender.mockReset();
  });

  it('returns the rendered audio with correct headers', async () => {
    const fakeAudio = Buffer.from('fake-mp3-bytes');
    mockRender.mockResolvedValueOnce({
      buffer: fakeAudio,
      contentType: 'audio/mpeg',
      filename: 'Test_Comp.mp3',
    });

    const app = createApp();
    const res = await request(app)
      .post('/api/export/audio')
      .send({ composition: validComposition, format: 'mp3', quality: 'high' });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('audio/mpeg');
    expect(res.headers['content-length']).toBe(String(fakeAudio.length));
    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="Test_Comp.mp3"'
    );
    expect(res.body).toEqual(fakeAudio);
  });

  it('defaults to mp3 + high quality when not specified', async () => {
    mockRender.mockResolvedValueOnce({
      buffer: Buffer.from('x'),
      contentType: 'audio/mpeg',
      filename: 'x.mp3',
    });

    const app = createApp();
    await request(app)
      .post('/api/export/audio')
      .send({ composition: validComposition });

    expect(mockRender).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'comp-1' }),
      { format: 'mp3', quality: 'high' }
    );
  });

  it('returns 500 with the error message when rendering throws', async () => {
    mockRender.mockRejectedValueOnce(new Error('soundfont missing for piano'));

    const app = createApp();
    const res = await request(app)
      .post('/api/export/audio')
      .send({ composition: validComposition, format: 'mp3', quality: 'high' });

    expect(res.status).toBe(500);
    expect(res.body.error).toBe('soundfont missing for piano');
  });
});
