-- 혼주용 하객 관리 — 카톡으로 보낸 시각 (양가 부모님이 같이 써도 '보냄' 상태가 같게)
ALTER TABLE guests ADD COLUMN sent_at TEXT;
