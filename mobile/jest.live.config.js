/** Plain Node setup for tests that call a real STAGING API (see live/). Run with: npm run test:live */
module.exports = {
  testEnvironment: 'node',
  testMatch: ['<rootDir>/live/**/*.test.ts'],
  transform: { '^.+\\.[jt]sx?$': ['babel-jest', { presets: [require.resolve('@babel/preset-typescript')], plugins: [require.resolve('@babel/plugin-transform-modules-commonjs')] }] },
};
