// index.js
import { registerRootComponent } from 'expo';
import { installFetchTimeout } from './utils/fetchTimeout';
import App from './App';

// 우리 서버 요청이 응답 없이 멈추면 끝없이 로딩하던 것 — 화면보다 먼저 감싼다(utils/fetchTimeout.ts)
installFetchTimeout();

registerRootComponent(App);