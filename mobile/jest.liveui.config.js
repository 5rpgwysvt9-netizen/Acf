/** Every screen rendered for every demo role with REAL data from a STAGING server (fictional demo data). Run: npm run test:liveui */
module.exports = {
  preset: 'jest-expo',
  watchman: false,
  testMatch: ["<rootDir>/live-ui/**/*.test.ts?(x)"],
  testTimeout: 600000,
  setupFiles: ['./jest.setup.js'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1', '\\.css$': '<rootDir>/jest.css-stub.js' },
};
