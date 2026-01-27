// Mock for react-native in Jest tests
// Use 'android' to avoid localStorage which doesn't exist in node
export const Platform = {
  OS: 'android',
  select: (options: { ios?: unknown; android?: unknown; web?: unknown }) => options.android,
};
