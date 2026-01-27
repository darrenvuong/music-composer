import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NotationEditor } from './screens';

/**
 * Main app entry point.
 * Currently shows NotationEditor directly.
 * Navigation will be added in future phases.
 */
export default function App() {
  return (
    <>
      <StatusBar style="auto" />
      <NotationEditor />
    </>
  );
}
