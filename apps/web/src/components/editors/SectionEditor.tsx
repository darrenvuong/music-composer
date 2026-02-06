import { useCallback } from 'react';
import type { Section } from 'types';
import { useCompositionStore, SECTION_COLORS } from 'music-engine';

interface SectionEditorProps {
  section: Section;
  onClose: () => void;
}

export function SectionEditor({ section, onClose }: SectionEditorProps) {
  const updateSection = useCompositionStore(s => s.updateSection);
  const deleteSection = useCompositionStore(s => s.deleteSection);

  const handleNameChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    updateSection(section.id, { name: e.target.value });
  }, [section.id, updateSection]);

  const handleColorChange = useCallback((color: string) => {
    updateSection(section.id, { color });
  }, [section.id, updateSection]);

  const handleLengthChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const length = Math.max(1, parseInt(e.target.value) || 1);
    updateSection(section.id, { lengthMeasures: length });
  }, [section.id, updateSection]);

  const handleStartMeasureChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const start = Math.max(0, parseInt(e.target.value) || 0);
    updateSection(section.id, { startMeasure: start });
  }, [section.id, updateSection]);

  const handleDelete = useCallback(() => {
    if (confirm(`Delete section "${section.name}"? This will remove all uses in the arrangement.`)) {
      deleteSection(section.id);
      onClose();
    }
  }, [section, deleteSection, onClose]);

  return (
    <div className="section-editor">
      <div className="section-editor-header">
        <h3>Edit Section</h3>
        <button className="close-btn" onClick={onClose} aria-label="Close">
          &times;
        </button>
      </div>

      <div className="section-editor-field">
        <label htmlFor="section-name">Name</label>
        <input
          id="section-name"
          type="text"
          value={section.name}
          onChange={handleNameChange}
          className="section-name-input"
        />
      </div>

      <div className="section-editor-field">
        <label htmlFor="section-length">Length (measures)</label>
        <input
          id="section-length"
          type="number"
          value={section.lengthMeasures}
          onChange={handleLengthChange}
          min={1}
          max={64}
          className="section-length-input"
        />
      </div>

      <div className="section-editor-field">
        <label htmlFor="section-start">Start Measure</label>
        <input
          id="section-start"
          type="number"
          value={section.startMeasure}
          onChange={handleStartMeasureChange}
          min={0}
          max={999}
          className="section-length-input"
        />
      </div>

      <div className="section-editor-field">
        <label>Color</label>
        <div className="color-picker" role="listbox" aria-label="Section color">
          {SECTION_COLORS.map(color => (
            <button
              key={color}
              className={`color-swatch ${section.color === color ? 'selected' : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => handleColorChange(color)}
              role="option"
              aria-selected={section.color === color}
              aria-label={`Color ${color}`}
            />
          ))}
        </div>
      </div>

      <div className="section-editor-actions">
        <button className="delete-section-btn" onClick={handleDelete}>
          Delete Section
        </button>
      </div>
    </div>
  );
}
