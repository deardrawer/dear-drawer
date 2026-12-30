-- OUR DAYS 날짜 직접 추가 — 기존 '직접 추가한 우표' 표(collection_stamps)를 고쳐 씀 (2026-12-30)
-- 결제 청첩장이 없는 고객의 예식일을 관리자가 넣음. couple_name 은 관리자 확인용(공개 OUR DAYS 에는 날짜만)
ALTER TABLE collection_stamps ADD COLUMN couple_name TEXT;
