# rockcost

레시피 원가 계산기 (개인용). 웹앱 하나로 돌아가고, Capacitor로 감싸서 안드로이드 APK로 빌드한다.

- 재료 단가 → 배합 총원가 → 개당 원가 → 원가율 · 마진
- 반제품(소스·크림·청) 재사용, 단가 수정 시 연쇄 반영
- 배합 계산기(목표 생산량·배율), 월 리포트
- **엑셀(.xlsx) 재료 일괄 입력 / 내보내기**
- 레시피 개수 제한 없음

## APK 빌드 (GitHub Actions)

이 저장소를 push 하면 `.github/workflows/build-apk.yml` 이 자동으로 실행된다.

1. Actions 탭 → `build-apk` → 최신 run
2. 하단 Artifacts → `rockcost-apk` 다운로드 (rockcost-debug.apk)
3. 폰에서 "출처를 알 수 없는 앱 설치" 허용 후 설치

태그(`v1.0.0`)를 push 하면 Releases에 APK가 첨부된다.

## 로컬 빌드

```bash
npm install
npx cap add android     # 최초 1회
npx cap sync android
cd android && ./gradlew assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

## 웹으로 바로 쓰기

`www/index.html` 파일 하나만 열어도 전부 동작한다. 폰 브라우저에서 열고 "홈 화면에 추가"하면 앱처럼 뜬다. 데이터는 브라우저 localStorage(`rockcost.v1`)에 저장된다.

## 엑셀 재료 입력 형식

설정 → 엑셀 · 재료 일괄 입력 → 템플릿 받기 로 양식을 받아서 채우면 된다.

| 재료명 | 구매수량 | 단위 | 구매가격 |
|---|---|---|---|
| 밀가루(중력분) | 1 | kg | 2200 |
| 무염버터 | 450 | g | 8900 |

- 헤더 이름은 조금 달라도 인식한다 (`재료`, `수량`, `구매가격`, `단가`, `price` 등)
- 열 순서가 바뀌어도 된다
- 단위: g, kg, oz, lb, ml, L, tsp, tbsp, cup, fl oz, gal, ea, pack, bottle, bag, box, roll
- 같은 이름의 재료는 새로 만들지 않고 수량·단위·가격만 갱신하며, 가격이 바뀌면 이력에 남는다
- 잘못된 행(단위 오타, 수량 0, 음수 가격)은 저장하지 않고 행 번호와 이유를 보여준다

## 구성

```
src/shell.html          마크업 + CSS
src/app1.js             저장소·원가 엔진·라우터·레시피 목록
src/app2.js             재료·반제품·계산기·리포트·설정 화면
src/app3.js             편집기와 액션
src/app4.js             엑셀 가져오기/내보내기
src/lib/xlsx.full.min.js SheetJS (Apache-2.0)
www/index.html          위 파일들을 합친 배포본 (Capacitor webDir)
```

빌드 스크립트:

```bash
{ cat src/shell.html; echo '<script>'; cat src/lib/xlsx.full.min.js; echo '</script><script>'; cat src/app1.js src/app2.js src/app3.js src/app4.js; echo '</script></body></html>'; } > www/index.html
```
