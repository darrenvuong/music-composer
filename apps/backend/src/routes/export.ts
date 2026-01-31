import { Router, Request, Response } from 'express';
import {
  renderCompositionToAudio,
  initializeExportService,
  getRendererInfo,
  ExportOptions,
  AudioFormat,
} from '../services/exportService';
import { Composition } from 'types';
import { AudioQuality } from 'audio-renderer';

export const exportRouter = Router();

// Initialize on first request (lazy init)
let initialized = false;

/**
 * POST /api/export/audio
 *
 * Render a composition to audio (MP3 or WAV)
 *
 * Request body:
 * - composition: Composition object
 * - format: 'mp3' | 'wav' (default: 'mp3')
 * - quality: 'standard' | 'high' | 'studio' (default: 'high')
 *
 * Response: Audio file with appropriate headers
 */
exportRouter.post('/audio', async (req: Request, res: Response) => {
  try {
    // Lazy initialization
    if (!initialized) {
      await initializeExportService();
      initialized = true;
    }

    const composition: Composition = req.body.composition;
    const format: AudioFormat = req.body.format || 'mp3';
    const quality: AudioQuality = req.body.quality || 'high';

    const options: ExportOptions = { format, quality };

    // Validate composition
    if (!composition || !composition.id || !composition.tracks) {
      res.status(400).json({ error: 'Invalid composition data' });
      return;
    }

    // Validate format
    if (!['mp3', 'wav'].includes(options.format)) {
      res.status(400).json({ error: 'Invalid format. Use mp3 or wav.' });
      return;
    }

    // Validate quality
    if (!['standard', 'high', 'studio'].includes(options.quality)) {
      res
        .status(400)
        .json({ error: 'Invalid quality. Use standard, high, or studio.' });
      return;
    }

    // Render audio
    const { buffer, contentType, filename } = await renderCompositionToAudio(
      composition,
      options
    );

    // Set headers for download/streaming
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Disposition, Content-Length'
    );

    // Stream response
    res.send(buffer);
  } catch (error) {
    console.error('Export error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to render audio';
    res.status(500).json({ error: message });
  }
});

/**
 * GET /api/export/health
 *
 * Health check for export service
 * Returns service status and soundfont availability
 */
exportRouter.get('/health', async (req: Request, res: Response) => {
  try {
    await initializeExportService();
    initialized = true;
    const rendererInfo = getRendererInfo();
    res.json({
      status: 'ok',
      renderer: rendererInfo.type,
      soundfontPath: rendererInfo.path,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Export service not available';
    res.status(503).json({ status: 'error', message });
  }
});
