// Mock Web Audio API for tests
global.AudioContext = class MockAudioContext {
  currentTime = 0;
  destination = {};
  state = 'running';
  resume = jest.fn().mockResolvedValue(undefined);
  suspend = jest.fn().mockResolvedValue(undefined);
  close = jest.fn().mockResolvedValue(undefined);
  createGain = jest.fn().mockReturnValue({
    gain: { value: 1 },
    connect: jest.fn(),
  });
};
