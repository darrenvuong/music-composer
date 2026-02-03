import { useState, useCallback } from 'react';
import {
  getAllInstruments,
  getInstrumentsByFamily,
  INSTRUMENT_FAMILIES,
} from 'music-engine';
import type { InstrumentDefinition, InstrumentFamily } from 'types';
import { InstrumentPreview } from './InstrumentPreview';
import './InstrumentPicker.css';

interface InstrumentPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (instrumentId: string) => void;
}

export function InstrumentPicker({ isOpen, onClose, onSelect }: InstrumentPickerProps) {
  const [selectedFamily, setSelectedFamily] = useState<InstrumentFamily | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  // Track which instrument is currently previewing (to stop others)
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  const instruments = selectedFamily === 'all'
    ? getAllInstruments()
    : getInstrumentsByFamily(selectedFamily);

  const filteredInstruments = instruments.filter(inst =>
    inst.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSelect = useCallback((instrument: InstrumentDefinition) => {
    onSelect(instrument.id);
    onClose();
  }, [onSelect, onClose]);

  if (!isOpen) return null;

  return (
    <div className="instrument-picker-overlay" onClick={onClose}>
      <div className="instrument-picker" onClick={e => e.stopPropagation()}>
        <div className="instrument-picker-header">
          <h3>Add Instrument</h3>
          <button className="close-btn" onClick={onClose}>x</button>
        </div>

        <div className="instrument-picker-search">
          <input
            type="text"
            placeholder="Search instruments..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="instrument-picker-families">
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

        <div className="instrument-picker-list">
          {filteredInstruments.map(instrument => (
            <div key={instrument.id} className="instrument-item-container">
              <button
                className="instrument-item"
                onClick={() => handleSelect(instrument)}
              >
                <span className="instrument-name">{instrument.name}</span>
                <span className="instrument-clef">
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
            <div className="no-instruments">No instruments found</div>
          )}
        </div>
      </div>
    </div>
  );
}
