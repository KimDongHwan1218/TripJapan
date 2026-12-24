// 편의점 탭 데이터(#277, 2026-12-24 오토파일럿) — 서버·DB 없이 앱 안 정적 목록.
// 왜 정적인가: docs/research/konbini-data.md — 한국인 꿀템은 고정 목록이 대부분이라 "사람이 고른 목록을 분기마다 갱신"이 맞고,
// 공식 사진은 각 사 저작물이라 쓰지 않는다(카테고리 아이콘 칸으로 대신).
// 규칙: 화면에는 한국어만(DESIGN.md 일본어 금지) — 일본어 원문 ja는 검색용 필드로만 두고 그리지 않는다.
// 가격은 공식 페이지에서 확인한 것만 넣는다(세후, 엔). 확실하지 않으면 비워 둔다 — 화면에 "매장마다 다를 수 있어요" 안내.
// 기간 한정·신상은 매주 바뀌어 넣지 않았다(정규 상품 위주). 겨울 상품은 seasonal 태그.
import type { Ionicons } from "@expo/vector-icons";
import type { ToneKey } from "@/styles/tones";

export type KonbiniChain = "seven" | "family" | "lawson" | "all";
export type KonbiniCategory = "onigiri" | "sandwich" | "meal" | "hotsnack" | "dessert" | "drink" | "alcohol" | "snack" | "life";
export type KonbiniTag = "popular" | "seasonal" | "only";

export type KonbiniItem = {
  id: string;
  name: string; // 한국어 이름(화면)
  ja: string; // 일본어 원문 — 검색용, 화면에 그리지 않음
  chain: KonbiniChain;
  category: KonbiniCategory;
  desc: string;
  price?: number; // 세후 엔. 공식 확인한 것만
  tags: KonbiniTag[];
};

export const KONBINI_CHAINS: { key: KonbiniChain; label: string; short: string; tone: ToneKey; icon: keyof typeof Ionicons.glyphMap; strength: string }[] = [
  { key: "seven", label: "세븐일레븐", short: "세븐", tone: "orange", icon: "restaurant", strength: "든든한 한 끼 — 샌드위치·도시락·반찬" },
  { key: "lawson", label: "로손", short: "로손", tone: "blue", icon: "ice-cream", strength: "디저트 — 롤케이크·치즈케이크·가라아게쿤" },
  { key: "family", label: "패밀리마트", short: "패밀리", tone: "green", icon: "flame", strength: "튀김·야식 — 파미치키·프라페" },
];

export const KONBINI_CATEGORIES: { key: KonbiniCategory; label: string; icon: keyof typeof Ionicons.glyphMap; tone: ToneKey }[] = [
  { key: "onigiri", label: "삼각김밥", icon: "triangle", tone: "teal" },
  { key: "sandwich", label: "샌드위치·빵", icon: "pizza", tone: "yellow" },
  { key: "meal", label: "도시락·면", icon: "restaurant", tone: "orange" },
  { key: "hotsnack", label: "핫스낵", icon: "flame", tone: "orange" },
  { key: "dessert", label: "디저트·아이스", icon: "ice-cream", tone: "pink" },
  { key: "drink", label: "음료", icon: "cafe", tone: "brown" },
  { key: "alcohol", label: "술", icon: "beer", tone: "yellow" },
  { key: "snack", label: "과자", icon: "fast-food", tone: "purple" },
  { key: "life", label: "화장품·생활", icon: "sparkles", tone: "blue" },
];

export const KONBINI_TAG_LABEL: Record<KonbiniTag, string> = { popular: "한국인 인기", seasonal: "겨울", only: "이 체인만" };

const I = (id: string, name: string, ja: string, chain: KonbiniChain, category: KonbiniCategory, desc: string, tags: KonbiniTag[] = [], price?: number): KonbiniItem => ({
  id, name, ja, chain, category, desc, tags: chain === "all" ? tags : [...tags, "only"], price,
});

export const KONBINI_ITEMS: KonbiniItem[] = [
  // ── 세븐일레븐
  I("s-tamago", "타마고산도(계란 샌드위치)", "たまごサンド", "seven", "sandwich", "부드러운 계란 샐러드를 꽉 채운 세븐 대표 샌드위치", ["popular"]),
  I("s-egg", "반숙 맛계란", "味付半熟ゆで玉子", "seven", "meal", "간장 양념이 밴 반숙란 두 알 — 아침·안주로", ["popular"]),
  I("s-hamburg", "골드 함바그", "金のハンバーグ", "seven", "meal", "세븐 프리미엄 골드 — 데우기만 하면 되는 함박스테이크", ["popular"]),
  I("s-warabi", "와라비모찌", "わらび餅", "seven", "dessert", "말랑한 고사리 전분 떡에 콩가루·흑밀", ["popular"]),
  I("s-cafe", "세븐 카페 커피", "セブンカフェ", "seven", "drink", "계산 후 컵을 받아 머신에서 직접 내리는 원두커피", ["popular"]),
  I("s-nanachiki", "나나치키", "ななチキ", "seven", "hotsnack", "세븐의 순살 치킨 — 계산대에서 주문"),
  I("s-karaagebo", "가라아게봉", "からあげ棒", "seven", "hotsnack", "꼬치에 꽂은 닭튀김, 걸으면서 먹기 좋음"),
  I("s-bread", "골드 식빵", "金の食パン", "seven", "sandwich", "세븐 프리미엄 골드 식빵 — 숙소 아침용"),
  I("s-parado", "파라도 화장품", "パラドゥ", "seven", "life", "세븐에서만 파는 화장품 — 립·네일·미니 사이즈"),
  // ── 로손
  I("l-karaagekun", "가라아게쿤", "からあげクン", "lawson", "hotsnack", "한입 닭튀김 5개, 로손 마스코트 상자", ["popular"]),
  I("l-karaagekun-red", "가라아게쿤 레드", "からあげクン レッド", "lawson", "hotsnack", "살짝 매콤한 맛 — 한국인 입맛에 가장 인기", ["popular"]),
  I("l-lchiki", "L치키", "Lチキ", "lawson", "hotsnack", "로손의 순살 치킨, 파미치키와 비교해 보는 재미"),
  I("l-mochiroll", "모찌롤", "もち食感ロール", "lawson", "dessert", "쫀득한 시트에 우유 크림을 가득", ["popular"]),
  I("l-roll", "프리미엄 롤케이크", "プレミアムロールケーキ", "lawson", "dessert", "숟가락으로 떠먹는 생크림 롤 — 로손 디저트의 시작", ["popular"]),
  I("l-basuchee", "바스치(바스크 치즈케이크)", "バスチー", "lawson", "dessert", "겉은 그을리고 속은 촉촉한 치즈케이크", ["popular"]),
  I("l-doramochi", "도라모찌", "どらもっち", "lawson", "dessert", "쫀득한 도라야키 사이에 팥과 크림"),
  I("l-akuma", "악마의 삼각김밥", "悪魔のおにぎり", "lawson", "onigiri", "튀김 부스러기와 쯔유 맛 밥 — 멈출 수 없다는 이름", ["popular"]),
  I("l-bran", "브랜빵", "ブランパン", "lawson", "sandwich", "당질을 줄인 밀기울 빵"),
  I("l-machicafe", "마치카페", "マチカフェ", "lawson", "drink", "로손 원두커피·라테"),
  I("l-muji", "무인양품 코너", "無印良品", "lawson", "life", "로손 매장 안 무인양품 — 화장품·양말·문구", ["popular"]),
  // ── 패밀리마트
  I("f-famichiki", "파미치키", "ファミチキ", "family", "hotsnack", "뼈 없는 큰 닭튀김 한 장 — 패밀리마트 간판", ["popular"], 248),
  I("f-spicy", "스파이시 치킨", "スパイシーチキン", "family", "hotsnack", "파미치키의 매운 버전", [], 220),
  I("f-famikara", "파미카라", "ファミから", "family", "hotsnack", "한입 크기 닭튀김"),
  I("f-roll", "생크림 롤케이크", "生クリームロールケーキ", "family", "dessert", "가볍고 부드러운 생크림 롤", [], 213),
  I("f-souffle", "수플레 푸딩", "スフレプリン", "family", "dessert", "위는 수플레 케이크, 아래는 푸딩", ["popular"]),
  I("f-frappe", "프라페", "フラッペ", "family", "drink", "얼음 컵을 사서 머신에 우유를 부어 만드는 셰이크 — 맛은 계절마다", ["popular"]),
  I("f-cafe", "파미마 카페", "ファミマカフェ", "family", "drink", "패밀리마트 원두커피·라테"),
  I("f-omelet", "오믈렛 샌드", "オムレツサンド", "family", "sandwich", "두툼한 오믈렛을 넣은 샌드위치"),
  I("f-wear", "컨비니언스 웨어 양말", "コンビニエンスウェア", "family", "life", "패밀리마트 자체 의류 — 줄무늬 양말이 유명", ["popular"]),
  // ── 3사 공통: 삼각김밥
  I("a-tunamayo", "참치마요 삼각김밥", "ツナマヨネーズ", "all", "onigiri", "처음이라면 가장 무난한 선택", ["popular"]),
  I("a-mentaiko", "명란 삼각김밥", "明太子", "all", "onigiri", "짭짤한 명란 — 한국인 인기 1순위", ["popular"]),
  I("a-salmon", "연어 삼각김밥", "鮭", "all", "onigiri", "구운 연어 살을 넣은 기본 맛"),
  I("a-konbu", "다시마 삼각김밥", "昆布", "all", "onigiri", "달짝지근하게 조린 다시마"),
  I("a-ume", "매실(우메보시) 삼각김밥", "梅", "all", "onigiri", "새콤짭짤한 매실 장아찌 — 호불호 있음"),
  I("a-ikura", "연어알 삼각김밥", "いくら", "all", "onigiri", "톡톡 터지는 연어알, 조금 비싼 편"),
  I("a-inari", "유부초밥", "いなり寿司", "all", "onigiri", "달콤한 유부 주머니 초밥"),
  I("a-sekihan", "팥찰밥 삼각김밥", "赤飯", "all", "onigiri", "팥을 넣은 찹쌀밥, 깨소금 곁들임"),
  // ── 3사 공통: 빵·도시락·면·핫스낵
  I("a-melon", "멜론빵", "メロンパン", "all", "sandwich", "바삭한 쿠키 껍질의 달콤한 빵 — 파미치키와 단짠 조합"),
  I("a-katsusando", "돈카츠 샌드", "カツサンド", "all", "sandwich", "소스 묻힌 돈가스를 식빵에"),
  I("a-saladchicken", "샐러드 치킨", "サラダチキン", "all", "meal", "부드러운 닭가슴살 — 단백질 간식", ["popular"]),
  I("a-cupnoodle", "컵누들", "カップヌードル", "all", "meal", "닛신 원조 컵라면 — 한국에 없는 맛도 있음", ["popular"]),
  I("a-donbei", "돈베이 유부우동", "どん兵衛", "all", "meal", "큼직한 유부가 든 컵 우동", ["popular"]),
  I("a-ufo", "UFO 야키소바", "日清焼そばU.F.O.", "all", "meal", "물을 버리고 소스를 비비는 컵 볶음면"),
  I("a-oden", "오뎅", "おでん", "all", "hotsnack", "계산대 옆 냄비에서 골라 담기 — 무·계란·곤약", ["popular", "seasonal"]),
  I("a-nikuman", "고기찐빵(니쿠만)", "肉まん", "all", "hotsnack", "계산대 찜기의 따끈한 고기 찐빵", ["seasonal"]),
  I("a-americandog", "아메리칸 도그", "アメリカンドッグ", "all", "hotsnack", "핫도그 — 케첩·머스터드를 함께 줌"),
  // ── 3사 공통: 디저트·아이스
  I("a-pucchin", "푸칭 푸딩", "プッチンプリン", "all", "dessert", "바닥 꼭지를 똑 꺾어 접시에 엎는 푸딩"),
  I("a-haagen", "하겐다즈", "ハーゲンダッツ", "all", "dessert", "한국보다 싸고 일본 한정 맛이 자주 나옴", ["popular"]),
  I("a-yukimi", "유키미 다이후쿠", "雪見だいふく", "all", "dessert", "찹쌀떡 속 바닐라 아이스", ["popular", "seasonal"]),
  I("a-pino", "피노", "ピノ", "all", "dessert", "한입 초코 코팅 아이스 6알"),
  I("a-garigari", "가리가리군", "ガリガリ君", "all", "dessert", "싸고 시원한 소다 하드"),
  I("a-papico", "파피코", "パピコ", "all", "dessert", "둘로 나누는 커피맛 튜브 아이스"),
  I("a-coolish", "쿨리시", "クーリッシュ", "all", "dessert", "빨아먹는 파우치 아이스 — 걸으면서"),
  // ── 3사 공통: 음료
  I("a-oioicha", "오이오차 녹차", "お〜いお茶", "all", "drink", "무가당 녹차의 기본"),
  I("a-gogo", "오후의 홍차 밀크티", "午後の紅茶", "all", "drink", "달달한 밀크티 — 레몬·무가당도", ["popular"]),
  I("a-calpis", "칼피스", "カルピス", "all", "drink", "새콤달콤 유산균 음료"),
  I("a-yakult", "야쿠르트 1000", "Yakult1000", "all", "drink", "고농도 유산균 — 한국 여행자 사이에서 화제", ["popular"]),
  I("a-oolong", "우롱차", "烏龍茶", "all", "drink", "기름진 음식과 함께 마시는 차"),
  I("a-boss", "보스 캔커피", "BOSS", "all", "drink", "일본 캔커피 대표 — 겨울엔 따뜻한 칸에도"),
  I("a-pocari", "포카리스웨트", "ポカリスエット", "all", "drink", "많이 걸은 날 수분 보충"),
  // ── 3사 공통: 술
  I("a-horoyoi", "호로요이", "ほろよい", "all", "alcohol", "도수 낮은 과일 사와 — 맛 종류가 많음", ["popular"]),
  I("a-highball", "가쿠 하이볼", "角ハイボール", "all", "alcohol", "산토리 위스키 하이볼 캔", ["popular"]),
  I("a-lemonsour", "레몬 사와", "こだわり酒場のレモンサワー", "all", "alcohol", "진한 레몬 맛 소주 탄산주"),
  I("a-strongzero", "스트롱 제로", "-196 ストロングゼロ", "all", "alcohol", "도수 높은 과일 탄산주 — 조금씩"),
  I("a-superdry", "아사히 슈퍼드라이", "アサヒスーパードライ", "all", "alcohol", "깔끔한 맛의 일본 대표 맥주"),
  I("a-premol", "프리미엄 몰츠", "ザ・プレミアム・モルツ", "all", "alcohol", "산토리의 진한 맥주"),
  I("a-ichiban", "기린 이치방시보리", "一番搾り", "all", "alcohol", "첫 즙만 쓴 부드러운 맥주"),
  I("a-umeshu", "매실주", "梅酒", "all", "alcohol", "달콤한 매실주 — 온더록으로"),
  // ── 3사 공통: 과자
  I("a-jagarico", "자가리코", "じゃがりこ", "all", "snack", "컵에 든 바삭한 감자 스틱", ["popular"]),
  I("a-kitkat", "킷캣 말차", "キットカット 抹茶", "all", "snack", "선물용으로도 좋은 말차 맛", ["popular"]),
  I("a-alfort", "알포트", "アルフォート", "all", "snack", "범선 그림 초코 비스킷", ["popular"]),
  I("a-blackthunder", "블랙 썬더", "ブラックサンダー", "all", "snack", "싸고 바삭한 초코바", ["popular"]),
  I("a-kinoko", "버섯의 산", "きのこの山", "all", "snack", "버섯 모양 초코 과자 — 죽순의 마을과 라이벌"),
  I("a-pocky", "포키", "ポッキー", "all", "snack", "빼빼로의 원조, 일본 한정 맛"),
  I("a-hichew", "하이츄", "ハイチュウ", "all", "snack", "쫀득한 과일 캔디"),
  I("a-kakinotane", "카키노타네", "柿の種", "all", "snack", "매콤한 쌀과자와 땅콩 — 맥주 안주"),
  I("a-umaibo", "우마이봉", "うまい棒", "all", "snack", "한 개 몇십 엔의 옥수수 스틱"),
  I("a-calbee", "칼비 포테이토칩 김소금맛", "ポテトチップス のりしお", "all", "snack", "일본에서 흔한 김소금 맛 감자칩"),
  // ── 3사 공통: 화장품·생활
  I("a-biore", "비오레 UV 선크림", "ビオレUV アクアリッチ", "all", "life", "가볍게 발리는 선크림 — 한국인 쇼핑 단골", ["popular"]),
  I("a-megrhythm", "메구리즘 수증기 아이마스크", "めぐりズム", "all", "life", "따뜻해지는 일회용 안대 — 비행기·숙소에서", ["popular"]),
  I("a-kairo", "핫팩(카이로)", "カイロ", "all", "life", "붙이는 핫팩 — 겨울 여행 필수", ["seasonal"]),
  I("a-umbrella", "비닐우산", "ビニール傘", "all", "life", "갑자기 비가 올 때 — 투명 우산"),
  I("a-charger", "충전 케이블·보조배터리", "モバイルバッテリー", "all", "life", "깜빡했을 때 바로 살 수 있음"),
];

export type KonbiniTip = { id: string; title: string; body: string; icon: keyof typeof Ionicons.glyphMap };

// 이용 팁 — 사실 확인이 된 일반 규칙만. 매장마다 다른 것은 "매장마다 달라요"라고 적는다.
export const KONBINI_TIPS: KonbiniTip[] = [
  { id: "pay", icon: "card", title: "결제", body: "현금·신용카드·교통카드(스이카 등)를 대부분 받아요. 카드는 계산대 단말기에 직접 꽂거나 대요." },
  { id: "atm", icon: "cash", title: "현금 인출(ATM)", body: "세븐일레븐의 세븐은행 ATM이 해외 카드를 가장 잘 받아요. 다른 곳에서 안 되면 세븐일레븐으로. 수수료는 카드사마다 달라요." },
  { id: "taxfree", icon: "receipt", title: "면세", body: "대부분의 편의점은 면세가 안 돼요. 일부 매장만 면세 표시가 있으니 입구 표시를 확인하세요." },
  { id: "eatin", icon: "restaurant", title: "매장에서 먹기", body: "먹고 갈 자리(이트인)가 있는 매장이 있어요. 가져가면 세율 8%, 매장에서 먹으면 10%라 계산할 때 말해야 해요." },
  { id: "micro", icon: "flame", title: "데우기", body: "도시락·빵은 계산할 때 데워 줄지 물어봐요. \"네\"라고 하면 데워 줘요. 직접 쓰는 전자레인지가 있는 매장도 있어요." },
  { id: "hotsnack", icon: "hand-left", title: "핫스낵 주문", body: "계산대 옆 진열장 튀김·찐빵은 직원에게 말해 주문해요. 이름이 어려우면 손가락으로 가리키거나 가격표 번호를 말하면 돼요." },
  { id: "bag", icon: "bag", title: "봉투·젓가락", body: "비닐봉투는 유료(몇 엔)예요. 젓가락·숟가락·물티슈는 필요한 만큼 달라고 하세요." },
  { id: "trash", icon: "trash", title: "쓰레기", body: "길에 쓰레기통이 거의 없어요. 편의점 쓰레기통은 그 매장에서 산 것만, 종류별(타는 것·병캔·페트병)로 나눠 버려요." },
  { id: "toilet", icon: "man", title: "화장실", body: "손님이 쓸 수 있는 매장이 많지만 매장마다 달라요. 쓰기 전에 한마디 하고, 쓴 뒤엔 작은 것 하나 사는 게 예의예요." },
  { id: "age", icon: "wine", title: "술·담배", body: "술·담배를 사면 계산대 화면에서 20세 이상 확인 버튼을 눌러요. 일본 음주 나이는 만 20세예요." },
  { id: "print", icon: "print", title: "복합기", body: "복사·사진 인쇄, 공연·전시 티켓 발권을 매장 복합기에서 할 수 있어요." },
  { id: "event", icon: "pricetag", title: "할인·증정 행사", body: "\"하나 사면 하나 더\" 증정 쿠폰이 계산할 때 영수증과 함께 나오기도 해요. 행사 기간은 매주 바뀌어요." },
];

export const filterKonbini = (items: KonbiniItem[], chain: KonbiniChain | "any", category: KonbiniCategory | "any") =>
  items
    .filter((it) => (chain === "any" ? true : chain === "all" ? it.chain === "all" : it.chain === chain))
    .filter((it) => category === "any" || it.category === category)
    // 한국인 인기 먼저 — 처음 여는 사람이 맨 위에서 필수템을 보게
    .sort((a, b) => Number(b.tags.includes("popular")) - Number(a.tags.includes("popular")));
