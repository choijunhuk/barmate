# Changelog

이 파일은 [release-please](https://github.com/googleapis/release-please)가 main 머지 시 커밋 메시지로 자동 갱신합니다.

## [0.6.0](https://github.com/choijunhuk/barmate/compare/v0.5.1...v0.6.0) (2026-12-27)


### Features

* **android:** 웹앱을 크롬 TWA로 띄우는 안드로이드 APK 추가 ([#23](https://github.com/choijunhuk/barmate/issues/23)) ([32b31a6](https://github.com/choijunhuk/barmate/commit/32b31a6139196f51f5e52a3f734a3f97ec98f05b))
* **bar:** 술 목록 붙여넣기 등록과 없는 술 직접 추가 ([#30](https://github.com/choijunhuk/barmate/issues/30)) ([616fbbe](https://github.com/choijunhuk/barmate/commit/616fbbec820b020d8fbf5d026f94506bd7a7156e))
* **bar:** 재료 고르기를 가나다순·초성·검색으로 바꾸고 오타를 고쳐 준다 ([#31](https://github.com/choijunhuk/barmate/issues/31)) ([9882465](https://github.com/choijunhuk/barmate/commit/9882465a642bb012524e4dac9ece167df26177e8))
* help people recognize drinks with attributable catalog photos ([b856500](https://github.com/choijunhuk/barmate/commit/b856500da9fb8d13a9dc72909bc25e2538a95d3f))
* make BarMate useful beyond its starter catalog ([ab34d2c](https://github.com/choijunhuk/barmate/commit/ab34d2cec5579cadbab528fee565546ce6d778c7))
* 소주·전통주 34종 추가와 병 용량별 시세 비교 ([#27](https://github.com/choijunhuk/barmate/issues/27)) ([bca7d7a](https://github.com/choijunhuk/barmate/commit/bca7d7a81f71b3f64a6444107264d097d946b5ab))


### Bug Fixes

* **scan:** 라벨 스캔이 여러 병 사진을 병마다 읽고 DB와 제대로 맞추게 ([#25](https://github.com/choijunhuk/barmate/issues/25)) ([3057c1b](https://github.com/choijunhuk/barmate/commit/3057c1baa47bcc47d31f2a870f30f96681120261))

## [0.5.1](https://github.com/choijunhuk/barmate/compare/v0.5.0...v0.5.1) (2026-12-06)


### Bug Fixes

* **nearby:** 주변 바 분류를 실제 Kakao 분류에 맞춤 ([#21](https://github.com/choijunhuk/barmate/issues/21)) ([d3b9084](https://github.com/choijunhuk/barmate/commit/d3b90841d2464c042d8589862b18e33e809d3135))

## [0.5.0](https://github.com/choijunhuk/barmate/compare/v0.4.0...v0.5.0) (2026-12-06)


### Features

* **pwa:** 헤더 앱 설치 버튼 — 안드로이드는 바로 설치, 아이폰·앱 안 브라우저는 방법 안내 ([#16](https://github.com/choijunhuk/barmate/issues/16)) ([a2299d3](https://github.com/choijunhuk/barmate/commit/a2299d3947e7738819b0a00445a7fe59186a60b7))

## [0.4.0](https://github.com/choijunhuk/barmate/compare/v0.3.0...v0.4.0) (2026-12-06)


### Features

* **aisle:** 매대 스캔 — 진열대를 찍으면 채널 대비 % 비교와 살 만한 술 ([#15](https://github.com/choijunhuk/barmate/issues/15)) ([c18a09e](https://github.com/choijunhuk/barmate/commit/c18a09ef3e8b84264937e704b5e0bb8a97b14f7d))
* **bars:** 주변 바 추천 — 취향순·다시 갈 만한 곳, 셀러 기록에 마신 바 ([#10](https://github.com/choijunhuk/barmate/issues/10)) ([7b2a28b](https://github.com/choijunhuk/barmate/commit/7b2a28b58528aa725628d1237c331a3cecf57dd6))
* **byok:** 사용자 개인 AI 키(BYOK)로 브라우저에서 직접 AI 호출 ([#9](https://github.com/choijunhuk/barmate/issues/9)) ([f3307b4](https://github.com/choijunhuk/barmate/commit/f3307b47a5da9572dff7dab4f80c8d5974f95567))
* **menu:** 바 메뉴판 스캔 — 사진은 내 AI 키로 읽고, 추천은 기기 안에서 ([#11](https://github.com/choijunhuk/barmate/issues/11)) ([82b91d4](https://github.com/choijunhuk/barmate/commit/82b91d4cf5aad031a9317764ce8d7acdc8e407c1))
* **quality-pass:** 실패 경로 배선·디자인 위계·어드민 검수·합법 어댑터 확장 ([#8](https://github.com/choijunhuk/barmate/issues/8)) ([9bec8b0](https://github.com/choijunhuk/barmate/commit/9bec8b02c7275709c6a5278f14c5844efd69de00))
* **ui:** 홈 AI 도우미·만 19세 배지·다크모드 히어로 수정, 제품형 README ([#14](https://github.com/choijunhuk/barmate/issues/14)) ([ea065df](https://github.com/choijunhuk/barmate/commit/ea065df302a359314bc05143d14377689793a561))


### Bug Fixes

* **pwa:** 첫 방문 시 서비스워커 자동 새로고침 제거 ([#12](https://github.com/choijunhuk/barmate/issues/12)) ([d97ce7a](https://github.com/choijunhuk/barmate/commit/d97ce7a513a49a67c8ca1da15cc6226feda592a2))

## v0.3.0 — BarMate 프로덕션화 (P0–P5)

- **P0** GitHub PR 워크플로우 + CI/CD (lint·typecheck·test·seed·build, Vercel 배포, Lighthouse CI, release-please)
- **P1** 디자인 시스템 & 브랜드 — "밤의 바" 아이덴티티, 다크모드(WCAG AA), 세리프 헤드라인, 와인잔 스피너·스켈레톤
- **P2** 이미지 파이프라인 — 절차적 SVG 병 아트 + Wikimedia CC 수집 + 크라우드소싱(합법 3단 폴백)
- **P3** 실시간 데이터 — price-sync 어댑터, 신선도 표시, 급락 특가 배너, /admin 대시보드
- **P4** 관측·성능 — 코드 스플리팅(초기 gzip 107KB), Sentry, 프라이버시 분석, 번들 예산
- **P5** 릴리즈 — E2E 스모크 5, PWA 업데이트 프롬프트, 런칭 체크리스트

## v0.2.0 — BarMate 확장 (E0–E6)

와인 앱을 홈바 통합 앱으로 확장: 스피릿·칵테일·홈바 인벤토리, "지금 만들 수 있는 칵테일" 매칭 엔진.

## v0.1.0 — WineMate (Phase 0–9)

와인 추천·시세·픽업·페어링 통합 웹앱 MVP.
