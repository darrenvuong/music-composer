import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Pressable,
} from 'react-native';
import type { TimeSignature } from 'types';

// Common time signatures
const TIME_SIGNATURES: { label: string; value: TimeSignature }[] = [
  { label: '4/4', value: { numerator: 4, denominator: 4 } },
  { label: '3/4', value: { numerator: 3, denominator: 4 } },
  { label: '2/4', value: { numerator: 2, denominator: 4 } },
  { label: '6/8', value: { numerator: 6, denominator: 8 } },
  { label: '2/2', value: { numerator: 2, denominator: 2 } },
  { label: '3/8', value: { numerator: 3, denominator: 8 } },
];

interface TimeSignaturePickerProps {
  /** Currently selected time signature */
  value: TimeSignature;
  /** Called when time signature is selected */
  onSelect: (timeSignature: TimeSignature) => void;
  /** Whether picker is visible */
  visible: boolean;
  /** Called when picker should close */
  onClose: () => void;
}

function timeSignaturesEqual(a: TimeSignature, b: TimeSignature): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

/**
 * Modal picker for selecting time signature.
 * Shows common time signatures in a grid layout.
 *
 * The onSelect callback should update the composition's timeSignature,
 * which will cause ScoreView to re-render with the new time signature
 * displayed on the first measure.
 */
export function TimeSignaturePicker({
  value,
  onSelect,
  visible,
  onClose,
}: TimeSignaturePickerProps) {
  const handleSelect = (ts: TimeSignature) => {
    onSelect(ts);
    onClose();
  };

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
            <Text style={styles.title}>Time Signature</Text>

            <View style={styles.grid}>
              {TIME_SIGNATURES.map(({ label, value: ts }) => {
                const isSelected = timeSignaturesEqual(value, ts);
                return (
                  <TouchableOpacity
                    key={label}
                    style={[
                      styles.option,
                      isSelected && styles.optionSelected,
                    ]}
                    onPress={() => handleSelect(ts)}
                    accessibilityLabel={`Time signature ${label}`}
                    accessibilityState={{ selected: isSelected }}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        isSelected && styles.optionTextSelected,
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

/**
 * Trigger button for time signature picker.
 * Shows current time signature and opens picker on press.
 */
export function TimeSignatureButton({
  value,
  onPress,
}: {
  value: TimeSignature;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={styles.triggerButton}
      onPress={onPress}
      accessibilityLabel={`Time signature ${value.numerator}/${value.denominator}`}
      accessibilityHint="Tap to change time signature"
    >
      <Text style={styles.triggerText}>
        {value.numerator}/{value.denominator}
      </Text>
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
    minWidth: 280,
    maxWidth: '90%',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 20,
  },
  option: {
    width: 70,
    height: 50,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#005BB5',
  },
  optionText: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
  },
  optionTextSelected: {
    color: '#fff',
  },
  closeButton: {
    paddingVertical: 12,
    alignItems: 'center',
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
