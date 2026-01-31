module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'js', 'json'],
  collectCoverageFrom: ['src/**/*.ts', '!src/**/*.d.ts', '!src/__tests__/**'],
  moduleNameMapper: {
    '^audio-renderer$': '<rootDir>/../../packages/audio-renderer/src/index.ts',
    '^midi-exporter$': '<rootDir>/../../packages/midi-exporter/src/index.ts',
    '^types$': '<rootDir>/../../packages/types/src/index.ts',
  },
};
