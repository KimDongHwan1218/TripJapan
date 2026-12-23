const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// 웹 빌드(scripts/web-peek.js)용: 네이티브 전용 모듈을 웹에서만 대체 파일로 바꾼다.
// platform === 'web'일 때만 적용되므로 안드로이드/iOS 번들에는 영향 없음.
const WEB_STUBS = {
  'react-native-maps': path.resolve(__dirname, 'stubs/web/react-native-maps.tsx'),
};
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && WEB_STUBS[moduleName]) {
    return { type: 'sourceFile', filePath: WEB_STUBS[moduleName] };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
