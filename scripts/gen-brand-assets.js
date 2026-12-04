// 브랜드 이미지(앱 아이콘·스플래시·알림 아이콘·헤더 로고)를 assets/brand/niru.png 한 장에서 생성.
// 2026-12-04 앱 이름을 타비(tabi) → niru로 바꾸면서 사용자가 준 아이콘 그림(niru.png, 둥근 흰 판 + 진한 글자 + 빨간 점)을 원본으로 삼음.
// 원본은 바깥이 검은 RGB라 그대로 쓰면 둥근 모서리 밖이 검게 나옴 → 글자·점만 투명 PNG로 뽑아서 다시 조립한다.
// 사용: node scripts/gen-brand-assets.js  → assets/brand/*.png
const path = require("path");
const sharp = require("sharp");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "assets", "brand");
const SRC = path.join(OUT, "niru.png");

const BRAND_RED = [0xe3, 0x00, 0x03]; // styles/colors.ts primary
const TEXT = [0x2f, 0x2f, 0x31]; // styles/colors.ts textPrimary

// 원본에서 글자·점만 뽑은 투명 로고(잘라낸 크기 그대로). mono면 전부 흰색(알림 아이콘용)
async function extractLogo({ mono = false } = {}) {
  const { data, info } = await sharp(SRC).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  // 둥근 판 바깥(검정)을 피하려고 가운데 영역에서만 찾는다
  const x0 = Math.round(W * 0.08), x1 = Math.round(W * 0.92), y0 = Math.round(H * 0.2), y1 = Math.round(H * 0.8);
  let minX = W, minY = H, maxX = 0, maxY = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * W + x) * 3;
      if (Math.min(data[i], data[i + 1], data[i + 2]) < 160) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
  const pad = 4;
  minX -= pad; minY -= pad; maxX += pad; maxY += pad;
  const w = maxX - minX + 1, h = maxY - minY + 1;
  const outBuf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = ((y + minY) * W + (x + minX)) * 3;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const o = (y * w + x) * 4;
      // 흰 바탕(JPEG 얼룩 때문에 235 이상) = 투명, 진한 글자·빨간 점 = 불투명(가장자리는 반투명으로 부드럽게)
      const a = Math.max(0, Math.min(255, Math.round(((235 - Math.min(r, g, b)) / (235 - 40)) * 255)));
      const isRed = r - g > 80;
      const c = mono ? [255, 255, 255] : isRed ? BRAND_RED : TEXT;
      outBuf[o] = c[0]; outBuf[o + 1] = c[1]; outBuf[o + 2] = c[2]; outBuf[o + 3] = a;
    }
  return sharp(outBuf, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}

// 로고를 size×size 정사각 가운데에 widthRatio 너비로 놓는다
async function onSquare(logo, { size, widthRatio, bg }) {
  const w = Math.round(size * widthRatio);
  const resized = await sharp(logo).resize({ width: w }).toBuffer();
  const meta = await sharp(resized).metadata();
  return sharp({
    create: { width: size, height: size, channels: 4, background: bg ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: resized, left: Math.round((size - w) / 2), top: Math.round((size - meta.height) / 2) }])
    .png();
}

(async () => {
  const logo = await extractLogo();
  const mono = await extractLogo({ mono: true });
  const white = { r: 255, g: 255, b: 255, alpha: 1 };

  // 헤더 로고(TabHeader) — 잘라낸 투명 로고 그대로
  await sharp(logo).toFile(path.join(OUT, "logo.png"));
  // 스플래시: 투명 정사각 + 진한 글자·빨간 점. 배경색(흰)은 app.config
  await (await onSquare(logo, { size: 1024, widthRatio: 0.72 })).toFile(path.join(OUT, "splash.png"));
  // 앱 아이콘(iOS·구형 안드로이드): 원본 그림처럼 흰 바탕 + 로고. 모서리는 OS가 깎는다
  await (await onSquare(logo, { size: 1024, widthRatio: 0.73, bg: white })).toFile(path.join(OUT, "icon.png"));
  // 안드로이드 적응형 아이콘 전경: 안전 영역(가운데 66%) 안에 들어가게 더 작게. 배경색(흰)은 app.config
  await (await onSquare(logo, { size: 1024, widthRatio: 0.52 })).toFile(path.join(OUT, "adaptive-foreground.png"));
  // 알림 아이콘: 안드로이드는 알파값만 쓰는 흰 단색이어야 함(컬러면 흰 네모로 보임)
  await (await onSquare(mono, { size: 96, widthRatio: 0.86 })).toFile(path.join(OUT, "notification.png"));
  console.log("✓ logo, splash, icon, adaptive-foreground, notification");
})();
