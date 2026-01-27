import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import type { Duration } from 'types';

// Standard music notation durations
const DURATIONS: { label: string; symbol: string; value: Duration }[] = [
  { label: 'Whole', symbol: '1', value: { numerator: 1, denominator: 1 } },
  { label: 'Half', symbol: '2', value: { numerator: 1, denominator: 2 } },
  { label: 'Quarter', symbol: '4', value: { numerator: 1, denominator: 4 } },
  { label: 'Eighth', symbol: '8', value: { numerator: 1, denominator: 8 } },
  { label: 'Sixteenth', symbol: '16', value: { numerator: 1, denominator: 16 } },
];

interface DurationPickerProps {
  selectedDuration: Duration;
  onDurationSelect: (duration: Duration) => void;
  disabled?: boolean;
}

function durationsEqual(a: Duration, b: Duration): boolean {
  return a.numerator === b.numerator && a.denominator === b.denominator;
}

export function DurationPicker({
  selectedDuration,
  onDurationSelect,
  disabled = false,
}: DurationPickerProps) {
  return (
    <View style={styles.container}>
      {DURATIONS.map(({ label, symbol, value }) => {
        const isSelected = durationsEqual(selectedDuration, value);
        return (
          <TouchableOpacity
            key={symbol}
            style={[
              styles.button,
              isSelected && styles.buttonSelected,
              disabled && styles.buttonDisabled,
            ]}
            onPress={() => onDurationSelect(value)}
            disabled={disabled}
            accessibilityLabel={`${label} note`}
            accessibilityState={{ selected: isSelected }}
          >
            <Text
              style={[
                styles.buttonText,
                isSelected && styles.buttonTextSelected,
              ]}
            >
              {symbol}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  button: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  buttonSelected: {
    backgroundColor: '#007AFF',
    borderColor: '#005BB5',
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  buttonTextSelected: {
    color: '#fff',
  },
});
