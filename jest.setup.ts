const localStorageStore: Record<string, string> = {};

Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: jest.fn((key: string) => localStorageStore[key] || null),
    setItem: jest.fn((key: string, value: string) => { localStorageStore[key] = value; }),
    removeItem: jest.fn((key: string) => { delete localStorageStore[key]; }),
    clear: jest.fn(() => { 
      Object.keys(localStorageStore).forEach(key => delete localStorageStore[key]); 
    }),
    length: 0,
    key: jest.fn(),
  },
  writable: true,
});

(global as any).fetch = jest.fn(() =>
  Promise.resolve({
    json: () => Promise.resolve([]),
    ok: true,
  })
);

global.beforeEach = (fn: () => void) => {
  fn();
};
