module.exports = function (api) {
  // Unit tests don't need NativeWind's class-name transform (it breaks jest.mock factories that hold JSX).
  const test = api.env('test');
  api.cache(true);
  return {
    presets: test ? ['babel-preset-expo'] : [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
    plugins: [['module-resolver', { root: ['./'], alias: { '@': './src', 'tailwind.config': './tailwind.config.js' } }]],
  };
};
