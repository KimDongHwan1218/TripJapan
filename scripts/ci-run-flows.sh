#!/usr/bin/env bash
# 에뮬레이터 CI에서 Maestro 흐름 네 바퀴를 돌림(.github/workflows/emulator.yml의 한 줄 script를 옮긴 것).
# 옮긴 이유: 흐름마다 `maestro hierarchy`를 저장(구조 판정, scripts/ci-hierarchy-check.js)하려니 한 줄이 너무 길어짐.
# 동작은 예전 한 줄과 같음:
#   - ci_smoke 실패 → 이 스크립트 실패(단계 실패). 나머지 바퀴는 실패해도 무시
#   - ci_trip이 멈추면 그 화면의 글자·id를 로그에 찍음(클라우드 관리자는 스크린샷을 못 봐서, 9회차)
#   - ci_offline은 와이파이·데이터를 끄고 돌린 뒤 다시 켬(22회차)
#   - 브랜치 이름에 font-scale이 있으면 글자 크기 1.6배(오토파일럿 #71·사용자 #83)
# 추가: 각 흐름이 끝난 화면(실패면 멈춘 화면)의 hierarchy를 shots/hier/<흐름>.json으로 저장
set -u
mkdir -p shots/hier

hier() {
  # 실패해도 흐름 결과에 영향 없게. 저장 실패면 빈 파일을 지움(판정 스크립트가 '읽기 실패'로 헷갈리지 않게)
  timeout 60 maestro hierarchy > "shots/hier/$1.json" 2>/dev/null || true
  [ -s "shots/hier/$1.json" ] || rm -f "shots/hier/$1.json"
}

adb install -r android/app/build/outputs/apk/release/app-release.apk || exit 1
if echo "${GITHUB_REF_NAME:-}" | grep -q dark-mode; then adb shell cmd uimode night yes; fi
if echo "${GITHUB_REF_NAME:-}" | grep -q font-scale; then adb shell settings put system font_scale 1.6; fi

maestro test --test-output-dir=shots maestro/flows/ci_smoke.yaml
smoke=$?
hier ci_smoke
if [ $smoke -ne 0 ]; then echo "ci_smoke 실패"; exit $smoke; fi

if ! maestro test --test-output-dir=shots maestro/flows/ci_trip.yaml; then
  hier ci_trip
  echo "ci_trip 실패(무시) — 멈춘 화면의 글자들:"
  grep -oE '"(text|accessibilityText|resource-id)"[ :]+"[^"]+"' shots/hier/ci_trip.json 2>/dev/null | sort -u | head -80
else
  hier ci_trip
fi

maestro test --test-output-dir=shots maestro/flows/ci_deep.yaml || echo "ci_deep 실패(무시)"
hier ci_deep

adb shell svc wifi disable; adb shell svc data disable
maestro test --test-output-dir=shots maestro/flows/ci_offline.yaml || echo "ci_offline 실패(무시)"
hier ci_offline
adb shell svc wifi enable; adb shell svc data enable
exit 0
