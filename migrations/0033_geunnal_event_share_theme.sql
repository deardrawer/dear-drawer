-- 하객 안내장(공유 페이지) — 모임마다 신랑신부가 정함 (2026-12-29)
-- card_color: 테마 컬러 (NULL 이면 구분(side)에 따른 기본색)
-- greeting: 인사말 (NULL 이면 기본 문구)
ALTER TABLE geunnal_events ADD COLUMN card_color TEXT;
ALTER TABLE geunnal_events ADD COLUMN greeting TEXT;
