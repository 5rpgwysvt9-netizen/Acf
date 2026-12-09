const expo = require('eslint-config-expo/flat');

module.exports = [...expo, { ignores: ['node_modules/', 'dist/', '.expo/', 'handoff/', 'src/components/ui/'] }];
