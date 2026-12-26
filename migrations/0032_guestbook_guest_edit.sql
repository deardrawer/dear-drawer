-- 방명록 — 하객이 자기 글을 수정 · 삭제 (2026-12-23)
-- edit_key_hash: 글을 쓴 브라우저에 준 열쇠의 해시 (같은 브라우저에서 수정 · 삭제)
-- password_hash: 하객이 정한 비밀번호(선택)의 해시 (다른 브라우저 · 기기에서도 수정 · 삭제)
-- edited_at: 마지막으로 고친 시각
ALTER TABLE guestbook_messages ADD COLUMN edit_key_hash TEXT;
ALTER TABLE guestbook_messages ADD COLUMN password_hash TEXT;
ALTER TABLE guestbook_messages ADD COLUMN edited_at TEXT;
