# Goal

## Mục tiêu
Web app cá nhân ôn thi lý thuyết GPLX hạng B (600 câu), kèm mẹo đã kiểm chứng, chạy offline. Spec: `.scratch/on-thi-gplx-b/spec.md`.

## Phạm vi
- Trong phạm vi: ôn theo chương/điểm liệt/câu sai/mẹo, thi thử, bộ đề, tìm câu hỏi, tiến độ.
- Ngoài phạm vi: cấu trúc đề từ 01/03/2027, hạng khác, đăng nhập, đồng bộ cloud.

## Nhiệm vụ
- [x] Issue 11: bộ 20 đề phủ hết 600 câu, đánh dấu đề đã làm, làm lại được
- [x] Issue 12: danh sách câu sai khi thi để làm lại

## Tiêu chí hoàn thành
- `npm test` và `npm run build` pass; mỗi câu nằm trong đúng một đề (test `src/engine/exam-sets.test.ts`).
