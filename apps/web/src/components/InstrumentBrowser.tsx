import { useState, useCallback, useMemo } from 'react';
import {
  getAllInstruments,
  getInstrumentsByFamily,
  getGMInstruments,
  INSTRUMENT_FAMILIES,
} from 'music-engine';
import type { InstrumentDefinition, InstrumentFamily } from 'types';
import { InstrumentPreview } from './InstrumentPreview';
import './InstrumentBrowser.css';

type BrowserTab = 'instruments' | 'effects';
type LibraryFilter = 'vcsl' | 'gm';

interface InstrumentBrowserProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectInstrument: (instrumentId: string) => void;
  onSelectSoundEffect?: (effectId: string) => void;
  /** Initial tab to show (default: instruments) */
  initialTab?: BrowserTab;
}

/**
 * Unified browser for selecting instruments and sound effects.
 * Uses a tabbed interface to switch between the two types.
 * Supports VCSL (default, high quality) and GM (test) instrument libraries.
 */
export function InstrumentBrowser({
  isOpen,
  onClose,
  onSelectInstrument,
  onSelectSoundEffect: _onSelectSoundEffect,
  initialTab = 'instruments',
}: InstrumentBrowserProps) {
  const [activeTab, setActiveTab] = useState<BrowserTab>(initialTab);
  const [selectedFamily, setSelectedFamily] = useState<InstrumentFamily | 'all'>('all');
  const [selectedLibrary, setSelectedLibrary] = useState<LibraryFilter>('vcsl');
  const [searchQuery, setSearchQuery] = useState('');
  // Track which instrument is currently previewing (to stop others)
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  // Get instruments based on library selection
  const baseInstruments = useMemo(() => {
    if (selectedLibrary === 'gm') {
      return getGMInstruments();
    }
    return selectedFamily === 'all'
      ? getAllInstruments()
      : getInstrumentsByFamily(selectedFamily);
  }, [selectedFamily, selectedLibrary]);

  const filteredInstruments = useMemo(() => {
    return baseInstruments.filter(inst =>
      inst.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [baseInstruments, searchQuery]);

  const handleSelectInstrument = useCallback((instrument: InstrumentDefinition) => {
    onSelectInstrument(instrument.id);
    onClose();
  }, [onSelectInstrument, onClose]);

  const handleOverlayClick = useCallback((e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }, [onClose]);

  if (!isOpen) return null;

  return (
    <div className="instrument-browser-overlay" onClick={handleOverlayClick}>
      <div className="instrument-browser">
        {/* Header with tabs */}
        <div className="browser-header">
          <div className="browser-tabs">
            <button
              className={`browser-tab ${activeTab === 'instruments' ? 'active' : ''}`}
              onClick={() => setActiveTab('instruments')}
            >
              Instruments
            </button>
            <button
              className={`browser-tab ${activeTab === 'effects' ? 'active' : ''}`}
              onClick={() => setActiveTab('effects')}
            >
              Sound Effects
            </button>
          </div>
          <button className="browser-close-btn" onClick={onClose} aria-label="Close">
            &times;
          </button>
        </div>

        {/* Tab content */}
        <div className="browser-content">
          {activeTab === 'instruments' ? (
            <>
              {/* Search */}
              <div className="browser-search">
                <input
                  type="text"
                  placeholder="Search instruments..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Library toggle (VCSL vs GM for A/B testing) */}
              <div className="browser-library-toggle">
                <button
                  className={selectedLibrary === 'vcsl' ? 'active' : ''}
                  onClick={() => setSelectedLibrary('vcsl')}
                  title="Versilian VCSL - High quality (recommended)"
                >
                  VCSL (HQ)
                </button>
                <button
                  className={selectedLibrary === 'gm' ? 'active' : ''}
                  onClick={() => setSelectedLibrary('gm')}
                  title="General MIDI - For quality comparison testing"
                >
                  GM (Test)
                </button>
              </div>

              {/* Family filters (only for VCSL - GM shows all variants) */}
              {selectedLibrary === 'vcsl' && (
                <div className="browser-filters">
                  <button
                    className={selectedFamily === 'all' ? 'active' : ''}
                    onClick={() => setSelectedFamily('all')}
                  >
                    All
                  </button>
                  {INSTRUMENT_FAMILIES.map(family => (
                    <button
                      key={family}
                      className={selectedFamily === family ? 'active' : ''}
                      onClick={() => setSelectedFamily(family)}
                    >
                      {family.charAt(0).toUpperCase() + family.slice(1)}
                    </button>
                  ))}
                </div>
              )}

              {/* Instrument list */}
              <div className="browser-list">
                {filteredInstruments.map(instrument => (
                  <div key={instrument.id} className="browser-item-container">
                    <button
                      className="browser-item"
                      onClick={() => handleSelectInstrument(instrument)}
                    >
                      <span className="item-name">{instrument.name}</span>
                      <span className="item-detail">
                        {instrument.defaultClefs.join(', ')}
                      </span>
                    </button>
                    <InstrumentPreview
                      instrumentId={instrument.id}
                      onPreviewStart={() => setPreviewingId(instrument.id)}
                      shouldStop={previewingId !== null && previewingId !== instrument.id}
                    />
                  </div>
                ))}
                {filteredInstruments.length === 0 && (
                  <div className="browser-empty">No instruments found</div>
                )}
              </div>
            </>
          ) : (
            /* Sound Effects tab - placeholder until 08-07 */
            <div className="browser-placeholder">
              <p>Sound Effects browser coming soon...</p>
              <p className="placeholder-hint">
                Add cinematic, nature, and urban sounds to your compositions.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
