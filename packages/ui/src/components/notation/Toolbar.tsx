import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import type { Duration } from 'types';
import { DurationPicker } from './DurationPicker';

interface ToolbarProps {
  // Duration selection
  selectedDuration: Duration;
  onDurationSelect: (duration: Duration) => void;

  // Note/Rest mode
  isRestMode: boolean;
  onRestModeToggle: () => void;

  // Dotted note
  isDotted: boolean;
  onDottedToggle: () => void;

  // Selection state (for delete button)
  hasSelection?: boolean;
  onDelete?: () => void;

  disabled?: boolean;
}

export function Toolbar({
  selectedDuration,
  onDurationSelect,
  isRestMode,
  onRestModeToggle,
  isDotted,
  onDottedToggle,
  hasSelection = false,
  onDelete,
  disabled = false,
}: ToolbarProps) {
  return (
    <View style={styles.container}>
      {/* Duration picker */}
      <DurationPicker
        selectedDuration={selectedDuration}
        onDurationSelect={onDurationSelect}
        disabled={disabled}
      />

      {/* Separator */}
      <View style={styles.separator} />

      {/* Note/Rest toggle */}
      <TouchableOpacity
        style={[
          styles.toggleButton,
          isRestMode && styles.toggleButtonActive,
          disabled && styles.buttonDisabled,
        ]}
        onPress={onRestModeToggle}
        disabled={disabled}
        accessibilityLabel={isRestMode ? 'Rest mode active' : 'Note mode active'}
        accessibilityHint="Toggle between note and rest input"
      >
        <Text
          style={[
            styles.toggleText,
            isRestMode && styles.toggleTextActive,
          ]}
        >
          {isRestMode ? 'Rest' : 'Note'}
        </Text>
      </TouchableOpacity>

      {/* Dotted toggle */}
      <TouchableOpacity
        style={[
          styles.toggleButton,
          isDotted && styles.toggleButtonActive,
          disabled && styles.buttonDisabled,
        ]}
        onPress={onDottedToggle}
        disabled={disabled}
        accessibilityLabel={isDotted ? 'Dotted note enabled' : 'Dotted note disabled'}
        accessibilityHint="Toggle dotted note duration"
      >
        <Text
          style={[
            styles.toggleText,
            isDotted && styles.toggleTextActive,
          ]}
        >
          Dot
        </Text>
      </TouchableOpacity>

      {/* Separator */}
      <View style={styles.separator} />

      {/* Delete button (only active when note selected) */}
      <TouchableOpacity
        style={[
          styles.deleteButton,
          !hasSelection && styles.buttonDisabled,
        ]}
        onPress={onDelete}
        disabled={!hasSelection || disabled}
        accessibilityLabel="Delete selected note"
        accessibilityState={{ disabled: !hasSelection }}
      >
        <Text
          style={[
            styles.deleteText,
            !hasSelection && styles.deleteTextDisabled,
          ]}
        >
          Delete
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    gap: 8,
  },
  separator: {
    width: 1,
    height: 32,
    backgroundColor: '#e0e0e0',
    marginHorizontal: 4,
  },
  toggleButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#f0f0f0',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  toggleButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#005BB5',
  },
  toggleText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  toggleTextActive: {
    color: '#fff',
  },
  deleteButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#ff3b30',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  deleteText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  deleteTextDisabled: {
    color: '#999',
  },
});
