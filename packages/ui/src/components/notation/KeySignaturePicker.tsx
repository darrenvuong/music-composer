import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import type { KeySignature } from 'types';

// Key signatures from circle of fifths
const KEY_SIGNATURES: { label: string; fifths: number; mode: 'major' | 'minor' }[] = [
  { label: 'C major', fifths: 0, mode: 'major' },
  { label: 'G major', fifths: 1, mode: 'major' },
  { label: 'D major', fifths: 2, mode: 'major' },
  { label: 'A major', fifths: 3, mode: 'major' },
  { label: 'E major', fifths: 4, mode: 'major' },
  { label: 'B major', fifths: 5, mode: 'major' },
  { label: 'F# major', fifths: 6, mode: 'major' },
  { label: 'C# major', fifths: 7, mode: 'major' },
  { label: 'F major', fifths: -1, mode: 'major' },
  { label: 'Bb major', fifths: -2, mode: 'major' },
  { label: 'Eb major', fifths: -3, mode: 'major' },
  { label: 'Ab major', fifths: -4, mode: 'major' },
  { label: 'Db major', fifths: -5, mode: 'major' },
  { label: 'Gb major', fifths: -6, mode: 'major' },
  { label: 'Cb major', fifths: -7, mode: 'major' },
];

// Map fifths to short label for button display
function fifthsToLabel(fifths: number): string {
  const labels: Record<number, string> = {
    '-7': 'Cb', '-6': 'Gb', '-5': 'Db', '-4': 'Ab',
    '-3': 'Eb', '-2': 'Bb', '-1': 'F', '0': 'C',
    '1': 'G', '2': 'D', '3': 'A', '4': 'E',
    '5': 'B', '6': 'F#', '7': 'C#',
  };
  return labels[fifths] ?? 'C';
}

interface KeySignaturePickerProps {
  /** Currently selected key signature */
  value: KeySignature;
  /** Called when key signature is selected */
  onSelect: (keySignature: KeySignature) => void;
  /** Whether picker is visible */
  visible: boolean;
  /** Called when picker should close */
  onClose: () => void;
}

function keySignaturesEqual(a: KeySignature, b: KeySignature): boolean {
  return a.fifths === b.fifths && a.mode === b.mode;
}

/**
 * Modal picker for selecting key signature.
 * Shows keys organized by circle of fifths.
 *
 * The onSelect callback should update the composition's keySignature,
 * which will cause ScoreView to re-render with the new key signature
 * displayed on the first measure.
 */
export function KeySignaturePicker({
  value,
  onSelect,
  visible,
  onClose,
}: KeySignaturePickerProps) {
  const handleSelect = (ks: KeySignature) => {
    onSelect(ks);
    onClose();
  };

  // Separate sharps and flats for organized display
  const sharps = KEY_SIGNATURES.filter(k => k.fifths > 0).sort((a, b) => a.fifths - b.fifths);
  const flats = KEY_SIGNATURES.filter(k => k.fifths < 0).sort((a, b) => b.fifths - a.fifths);
  const natural = KEY_SIGNATURES.filter(k => k.fifths === 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose}>
        <View style={styles.container}>
          <Pressable onPress={(e) => e.stopPropagation()}>
            <Text style={styles.title}>Key Signature</Text>

            <ScrollView style={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Natural (C major) */}
              <Text style={styles.sectionTitle}>No Accidentals</Text>
              <View style={styles.row}>
                {natural.map((ks) => (
                  <KeyOption
                    key={ks.label}
                    label={ks.label}
                    isSelected={keySignaturesEqual(value, { fifths: ks.fifths, mode: ks.mode })}
                    onSelect={() => handleSelect({ fifths: ks.fifths, mode: ks.mode })}
                  />
                ))}
              </View>

              {/* Sharps */}
              <Text style={styles.sectionTitle}>Sharps</Text>
              <View style={styles.row}>
                {sharps.map((ks) => (
                  <KeyOption
                    key={ks.label}
                    label={ks.label}
                    isSelected={keySignaturesEqual(value, { fifths: ks.fifths, mode: ks.mode })}
                    onSelect={() => handleSelect({ fifths: ks.fifths, mode: ks.mode })}
                  />
                ))}
              </View>

              {/* Flats */}
              <Text style={styles.sectionTitle}>Flats</Text>
              <View style={styles.row}>
                {flats.map((ks) => (
                  <KeyOption
                    key={ks.label}
                    label={ks.label}
                    isSelected={keySignaturesEqual(value, { fifths: ks.fifths, mode: ks.mode })}
                    onSelect={() => handleSelect({ fifths: ks.fifths, mode: ks.mode })}
                  />
                ))}
              </View>
            </ScrollView>

            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

function KeyOption({
  label,
  isSelected,
  onSelect,
}: {
  label: string;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.option, isSelected && styles.optionSelected]}
      onPress={onSelect}
      accessibilityLabel={`Key ${label}`}
      accessibilityState={{ selected: isSelected }}
    >
      <Text style={[styles.optionText, isSelected && styles.optionTextSelected]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/**
 * Trigger button for key signature picker.
 * Shows current key and opens picker on press.
 */
export function KeySignatureButton({
  value,
  onPress,
}: {
  value: KeySignature;
  onPress: () => void;
}) {
  const label = fifthsToLabel(value.fifths);
  return (
    <TouchableOpacity
      style={styles.triggerButton}
      onPress={onPress}
      accessibilityLabel={`Key signature ${label} ${value.mode}`}
      accessibilityHint="Tap to change key signature"
    >
      <Text style={styles.triggerText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    minWidth: 300,
    maxWidth: '90%',
    maxHeight: '80%',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  scrollContent: {
    maxHeight: 400,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '500',
    color: '#666',
    marginTop: 12,
    marginBottom: 8,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  option: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#005BB5',
  },
  optionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  optionTextSelected: {
    color: '#fff',
  },
  closeButton: {
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  closeButtonText: {
    fontSize: 16,
    color: '#007AFF',
  },
  triggerButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    borderWidth: 1,
    borderColor: '#ddd',
  },
  triggerText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
});
