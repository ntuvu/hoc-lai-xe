# Lessons

## Bộ đề
- 2026-12-15: Dấu "đã làm Đề N" gắn với số đề, nên đổi `EXAM_SET_SEED`, thuật toán chia hoặc danh sách câu sẽ làm lịch sử cũ sai nghĩa — snapshot Đề 1 trong `src/engine/exam-sets.test.ts` sẽ fail; không cập nhật snapshot nếu không cố ý.
