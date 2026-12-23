// 웹 빌드 전용 대체 파일(metro.config.js에서 platform === 'web'일 때만 연결).
// 지도 자리에 회색 상자를 그리고, 마커·경로선은 아무것도 그리지 않는다.
import React, { forwardRef, useImperativeHandle } from 'react';
import { View, Text } from 'react-native';

export type Region = { latitude: number; longitude: number; latitudeDelta: number; longitudeDelta: number };
export type LatLng = { latitude: number; longitude: number };
export type MapMarkerProps = any;
export const PROVIDER_GOOGLE = 'google';
export const PROVIDER_DEFAULT = undefined;

const MapView = forwardRef<any, any>(({ style, children }, ref) => {
  // 화면 코드가 ref로 부르는 메서드는 아무 일도 하지 않게 둔다
  useImperativeHandle(ref, () => ({
    animateToRegion: () => {},
    animateCamera: () => {},
    fitToCoordinates: () => {},
    fitToSuppliedMarkers: () => {},
    getCamera: async () => ({ center: { latitude: 0, longitude: 0 }, zoom: 10 }),
  }));
  return (
    <View style={[{ backgroundColor: '#ddd', alignItems: 'center', justifyContent: 'center', minHeight: 120 }, style]} accessibilityLabel="지도(웹 대체)">
      <Text style={{ color: '#666' }}>지도(웹 대체)</Text>
    </View>
  );
});

export const Marker = (_p: any) => null;
export const Polyline = (_p: any) => null;
export const Polygon = (_p: any) => null;
export const Circle = (_p: any) => null;
export const Callout = ({ children }: any) => null;
export default MapView;
