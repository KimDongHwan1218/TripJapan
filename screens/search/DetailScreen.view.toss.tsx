import React, { useState } from "react";
import { Image, View } from "react-native";
import MapView, { Marker } from "react-native-maps";
import Text from "@/components/ui/Text";
import Spinner from "@/components/ui/Spinner";
import EmptyState from "@/components/ui/EmptyState";
import { BottomCTA, Button, Card, CTA_HEIGHT, FadeUp, IconBtn, kit, ListHeader, ListRow, MoreRow, Page, Press, SubTop, Title, type } from "@/components/kit";
import DetailView, { ReviewCard, CATEGORY_LABEL } from "./DetailScreen.view";
import { copyAddress, hasCoords, openDirections, sharePlace } from "./utils/placeActions";

// 장소 상세 "토스형": 이름 → 사진(있으면) → 지도 → 소개 → 리뷰. 아래 고정 [저장][길찾기].
type Props = React.ComponentProps<typeof DetailView>;

export default function DetailViewToss(p: Props) {
  const { place } = p;
  const [photoBroken, setPhotoBroken] = useState(false);

  if (p.error) {
    return (
      <View style={{ flex: 1, justifyContent: "center", backgroundColor: kit.bg }}>
        <EmptyState icon="alert-circle-outline" title="장소를 불러오지 못했어요" description="네트워크를 확인하고 다시 시도해주세요." actionLabel="다시 시도" onAction={p.onRetry} />
      </View>
    );
  }
  if (p.loading || !place) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: kit.bg }}>
        <Spinner onRetry={p.onRetry} />
      </View>
    );
  }

  const photo = photoBroken ? null : place.images[0] ?? place.thumbnail_url ?? null;
  const avg = place.reviews.length ? place.reviews.reduce((s, r) => s + r.rating, 0) / place.reviews.length : null;
  const meta = [place.category ? CATEGORY_LABEL[place.category] ?? place.category : null, avg !== null ? `★ ${avg.toFixed(1)}` : null, p.youtuberMeta ? `${p.youtuberMeta.youtuber} 추천` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <View style={{ flex: 1, backgroundColor: kit.bg }}>
      <SubTop onBack={p.onBack} right={<IconBtn icon="share-outline" label="공유" onPress={() => sharePlace(place)} />} />
      <Page bottomInset={CTA_HEIGHT}>
        <Title title={place.name} sub={meta} />
        {photo && (
          <FadeUp index={0}>
            <Card style={{ paddingVertical: 0 }}>
              <Image source={{ uri: photo }} style={{ width: "100%", height: 200 }} resizeMode="cover" onError={() => setPhotoBroken(true)} />
            </Card>
          </FadeUp>
        )}
        <FadeUp index={1}>
          <Card style={{ paddingVertical: 0 }}>
            {hasCoords(place) && (
              <Press onPress={() => openDirections(place)} scaleTo={1}>
                <View pointerEvents="none" style={{ height: 180 }}>
                  <MapView
                    style={{ flex: 1 }}
                    region={{ latitude: place.latitude!, longitude: place.longitude!, latitudeDelta: 0.006, longitudeDelta: 0.006 }} // initialRegion은 첫 배치 때 무시돼 도시 전체가 보였음(실기기)
                    scrollEnabled={false}
                    zoomEnabled={false}
                    rotateEnabled={false}
                    pitchEnabled={false}
                    toolbarEnabled={false}
                  >
                    <Marker coordinate={{ latitude: place.latitude!, longitude: place.longitude! }} pinColor={kit.red} />
                  </MapView>
                </View>
              </Press>
            )}
            {place.address ? <ListRow title={place.address} right={<Text style={type.t7}>복사</Text>} onPress={() => copyAddress(place)} numberOfLines={2} /> : null}
          </Card>
        </FadeUp>
        {place.description || p.youtuberMeta?.ratingNote ? (
          <FadeUp index={2}>
            <Card style={{ paddingHorizontal: 20, paddingVertical: 20, gap: 8 }}>
              {place.description ? <Text style={[type.t6, { lineHeight: 24 }]}>{place.description}</Text> : null}
              {p.youtuberMeta?.ratingNote ? <Text style={[type.t6, { lineHeight: 24 }]}>{p.youtuberMeta.ratingNote}</Text> : null}
            </Card>
          </FadeUp>
        ) : null}
        {p.onPressWriteReview && (
          <FadeUp index={3}>
            <Card>
              <ListHeader title={place.reviews.length ? `리뷰 ${place.reviews.length}` : "리뷰"} />
              <View style={{ paddingHorizontal: 12, gap: 8 }}>
                {place.reviews.map((r) => (
                  <ReviewCard
                    key={r.id}
                    review={r}
                    isMine={!!p.currentUserId && String(r.user_id) === String(p.currentUserId)}
                    onDelete={p.onDeleteReview}
                    onReport={p.onReportReview}
                    onEdit={p.onEditReview}
                  />
                ))}
              </View>
              {!p.hasMyReview && <MoreRow label="리뷰 쓰기" onPress={p.onPressWriteReview} />}
            </Card>
          </FadeUp>
        )}
      </Page>
      <BottomCTA>
        {p.onToggleFavorite && <Button variant="weak" label={p.favorited ? "저장됨" : "저장"} onPress={p.onToggleFavorite} style={{ width: 96 }} />}
        <View style={{ flex: 1 }}>
          <Button label="길찾기" onPress={() => openDirections(place)} />
        </View>
      </BottomCTA>
    </View>
  );
}
