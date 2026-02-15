import { useState, useCallback, useMemo, useRef } from 'react';
import {
  getAllInstruments,
  getInstrumentsByFamily,
  INSTRUMENT_FAMILIES,
} from 'music-engine';
import type { InstrumentDefinition, InstrumentFamily } from 'types';
import { useClickOutside } from '../hooks/useClickOutside';
import { InstrumentPreview } from './InstrumentPreview';
import { SoundEffectPicker } from './SoundEffectPicker';
import './InstrumentBrowser.css';

type BrowserTab = 'instruments' | 'effects';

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
 *
 * Instruments use their optimal sound library:
 * - Percussion: VCSL (high quality, CC0 licensed)
 * - Strings/Woodwinds/Brass: GM (General MIDI)
 * - Piano: SplendidGrandPiano (high quality)
 */
export function InstrumentBrowser({
  isOpen,
  onClose,
  onSelectInstrument,
  onSelectSoundEffect,
  initialTab = 'instruments',
}: InstrumentBrowserProps) {
  const [activeTab, setActiveTab] = useState<BrowserTab>(initialTab);
  const [selectedFamily, setSelectedFamily] = useState<InstrumentFamily | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Track which instrument is currently previewing (to stop others)
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const browserRef = useRef<HTMLDivElement>(null);

  // Close on click outside the browser panel
  useClickOutside(browserRef, onClose);

  // Get instruments based on family selection
  const baseInstruments = useMemo(() => {
    return selectedFamily === 'all'
      ? getAllInstruments()
      : getInstrumentsByFamily(selectedFamily);
  }, [selectedFamily]);

  const filteredInstruments = useMemo(() => {
    return baseInstruments.filter(inst =>
      inst.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [baseInstruments, searchQuery]);

  // Get library label for an instrument
  const getLibraryLabel = (instrument: InstrumentDefinition): string => {
    // Piano uses SplendidGrandPiano (special case)
    if (instrument.id === 'piano') return 'HQ';
    // Check soundfontLibrary from registry
    const lib = instrument.soundfontLibrary;
    if (lib === 'vcsl') return 'VCSL';
    return 'GM';
  };

  const handleSelectInstrument = useCallback((instrument: InstrumentDefinition) => {
    onSelectInstrument(instrument.id);
    onClose();
  }, [onSelectInstrument, onClose]);

  if (!isOpen) return null;

  return (
    <div className="instrument-browser-overlay">
      <div ref={browserRef} className="instrument-browser">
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

              {/* Family filters */}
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

              {/* Instrument list */}
              <div className="browser-list">
                {filteredInstruments.map(instrument => (
                  <div key={instrument.id} className="browser-item-container">
                    <button
                      className="browser-item"
                      onClick={() => handleSelectInstrument(instrument)}
                    >
                      <span className="item-name">
                        {instrument.name}
                        <span className="item-library">({getLibraryLabel(instrument)})</span>
                      </span>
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
            <SoundEffectPicker
              onSelect={(effectId) => {
                onSelectSoundEffect?.(effectId);
                onClose();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
