# pochacco-library

Ứng dụng web quản lý thư viện sách cá nhân (sách giấy và sách điện tử). Giao diện tĩnh chạy trên GitHub Pages; dữ liệu nằm trong repo riêng tư `pochacco-library-data` và được đọc ghi qua GitHub API bằng token của chủ sở hữu.

## Chạy thử trên máy

```bash
npm install
npm run dev
```

## Tài khoản

Trang là trang tĩnh nên không có máy chủ giữ mật khẩu. Thay vào đó, token GitHub được mã hóa bằng mật khẩu (PBKDF2-SHA256 600.000 vòng, AES-256-GCM) ngay trên trình duyệt và lưu trong `public/accounts.json`. Đăng nhập là giải mã token bằng mật khẩu; tệp không chứa mật khẩu hay token dạng rõ.

Tạo tài khoản: mở trang, chọn "Tạo tài khoản mới", nhập tên đăng nhập, mật khẩu và một fine-grained token chỉ cấp cho `pochacco-library-data` (quyền Contents: Read and write), rồi đưa tệp `accounts.json` tải về vào `public/accounts.json` của repo này. Đổi mật khẩu cũng làm y như vậy.

Lưu ý: `accounts.json` công khai, nên mật khẩu càng dài càng khó bị dò. Nếu nghi lộ, thu hồi token trên GitHub là đủ.

## Triển khai

Mỗi lần push lên nhánh `main`, workflow `.github/workflows/deploy.yml` build và đăng lên GitHub Pages. Workflow đẩy bản build lên nhánh `gh-pages`; Pages phục vụ trang từ nhánh này (Settings > Pages > Deploy from a branch: `gh-pages`, thư mục `/ (root)`).

## Cấu trúc

- `src/types/book.ts`: mô hình dữ liệu, khớp với `schema/book.schema.json` của repo dữ liệu
- `src/data/githubStore.ts`: đọc, ghi danh mục qua GitHub REST API. Ghi thì gộp từng trường với bản trong repo (`mergeBook.ts`), hai nơi cùng sửa một trường thì báo xung đột chứ không ghi đè
- `src/data/catalogCache.ts`: bản sao danh mục trên máy (IndexedDB, khóa theo sha của tệp), chỉ dùng khi chọn "Ghi nhớ trên thiết bị này", xóa khi đăng xuất
- `src/data/bookDraft.ts`: chuyển giữa bản ghi và biểu mẫu Thêm/Sửa sách; ô không sửa thì giữ nguyên giá trị gốc
- `src/search/`: tìm kiếm (không dấu, ISBN, tên phiên âm), bộ lọc, thống kê
- `src/search/topicFinder.ts`, `src/search/themes.ts`: tìm sách theo đề tài; thêm khái niệm hoặc từ đồng nghĩa mới vào `themes.ts`
- `src/search/textSearch.ts`, `src/data/pdfText.ts`, `src/data/textStore.ts`: tìm trong nội dung sách; chữ bóc từ PDF nằm ở `texts/` của repo dữ liệu
- `src/data/reading.ts`, `src/data/useReading.ts`: trạng thái đọc và chỗ đang đọc, lưu ở `config/reading.json` của repo dữ liệu; hai máy cùng sửa thì gộp, mất mạng thì giữ trên máy rồi ghi sau
- `src/components/BuyCheck.tsx`, `src/search/buyCheck.ts`: kiểm tra khi mua (`#/quet`), tìm theo ISBN rồi theo nhan đề
- `src/data/scan.ts`, `src/components/ScanBook.tsx`, `ScanAdd.tsx`: bản số hóa sách giấy (`#/sach/<id>/so-hoa`): ảnh từng trang (ở repo riêng `pochacco-library-photos`, token phải có quyền ghi), chữ, xếp trang, trang thiếu. Thứ tự trang và tệp chữ phải khớp `tools/so_hoa.py` của repo dữ liệu
- `src/data/scanOcr.ts`: máy đọc nháp chữ trên ảnh bằng Tesseract, chạy trong trình duyệt; tệp của Tesseract do `vite.config.ts` chép vào `ocr/`
- `src/sw.js`: service worker giữ vỏ ứng dụng để mở được khi mất mạng; danh sách tệp do `vite.config.ts` điền lúc build
- `public/hoc-phat/`: trang Học Phật (Theravāda), script thuần. `review-data.js`: lịch ôn, câu hỏi 24 duyên, gộp dữ liệu giữa các máy; `sync.js`: đồng bộ qua `study/hoc-phat.json` của repo dữ liệu, chỉ chạy khi người dùng bật; `library-ui.js`: nối với sách mục Phật giáo Nguyên thủy
- `public/hoc-phat/guide-data.js`: tên quen gọi của các bài kinh cho ô tìm, lộ trình 30 bài và số mục từng bộ. Thêm bài hoặc đổi mục lục thì chạy `npm test`, bài thử sẽ báo nếu mã sai hoặc số lệch.
- `tools/hoc-phat/`: nguồn tóm tắt và sơ đồ Tam tạng. Sửa `tom-tat/*.txt` rồi chạy `node tools/hoc-phat/dung-tom-tat.mjs` để dựng lại `public/hoc-phat/tom-tat/`; lệnh này tự kiểm tra mã và cú pháp sơ đồ. Lời giới thiệu tiếng Anh lấy từ SuttaCentral (CC0). Thanh Tịnh Đạo và Đại Phật Sử: nguồn ở `vism.txt`, `dps.txt`; mục lục và chánh văn Pāli dựng bằng `node tools/hoc-phat/dung-bo-moi.mjs [thư mục romn]`. Chánh văn Pāli Visuddhimagga của Vipassana Research Institute, dùng phi thương mại, giữ ghi nguồn. Số tập, trang của Đại Phật Sử chỉ dẫn tới sách trong thư viện riêng, không chép chữ của sách vào repo.
- `src/tests/`: kiểm thử, chạy bằng `npm test`; `npm run build` tự chạy trước khi đóng gói nên lỗi thì không triển khai

## Hình ảnh

Bộ hình minh họa Pochacco trong `public/assets/` và biểu tượng ứng dụng do chủ repo cung cấp, chỉ dùng cho mục đích cá nhân, phi thương mại. Pochacco là nhân vật thuộc bản quyền của Sanrio.

## Trò chơi

Giao diện trò chơi nằm ở repo riêng `pochacco-library-game`, nhúng vào đây bằng git submodule tại thư mục `game/`. Tiến trình chơi lưu ở repo `pochacco-library-game-data`.

- Clone kèm trò chơi: `git clone --recurse-submodules …`, hoặc sau khi clone chạy `git submodule update --init`.
- Lấy bản trò chơi mới nhất: `git submodule update --remote game` rồi commit.
- Workflow triển khai cần secret `GAME_REPO_TOKEN`: một token chỉ đọc của repo `pochacco-library-game` (vì repo đó để private).
