module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleNameMapper: {
    '^types$': '<rootDir>/../types/src',
    '^react-native$': '<rootDir>/src/__mocks__/react-native.js',
    '^@react-native-async-storage/async-storage$': '<rootDir>/src/__mocks__/async-storage.js',
    '^benchmarks/(.*)$': '<rootDir>/../../benchmarks/$1',
  },
};
