/* global jest */
/* Test stand-ins for native pieces that have no JavaScript version. */
jest.mock('@react-native-community/datetimepicker', () => {
  const React = require('react');
  const { View } = require('react-native');
  const Picker = (props) => React.createElement(View, { testID: 'dateTimePicker', ...props });
  return { __esModule: true, default: Picker, DateTimePickerAndroid: { open: jest.fn(), dismiss: jest.fn() } };
});
