# Luyện Phản Xạ Tiếng Trung

Web luyện phản xạ Tiếng Trung với hai chế độ:

- Phản xạ Từ vựng
- Phản xạ Giao tiếp

Giao diện có khung 16:9, menu chọn rõ ràng, trang trí phong cách đỏ - vàng, hỗ trợ 6 cấp độ HSK1 đến HSK6.

## Tính năng chính

- Hiện nghĩa tiếng Việt ngay khi bấm **Bắt đầu**
- Đồng hồ đếm ngược **5 giây** để người học tự phản xạ
- Sau 5 giây hiện **Hán tự + Pinyin** (nghĩa tiếng Việt chỉ giữ ở phần trên để tránh lặp)
- Tự động đọc **2 lần**:
  - Lần 1 tốc độ **1.0**
  - Nghỉ **2 giây**
  - Lần 2 tốc độ **0.8**
- Có thể chọn nhanh **Từ vựng / Giao tiếp / HSK1–HSK6**
- Có thể dùng:
  - **Giọng trình duyệt** để chạy ngay
  - **ElevenLabs qua proxy bảo mật** để dùng giọng API thật

## Cấu trúc thư mục

```text
.
├── index.html
├── styles.css
├── script.js
├── data.js
├── config.js
├── preview.png
└── worker/
    ├── index.js
    ├── package.json
    └── wrangler.toml
```

## Chạy local

Bạn có thể mở trực tiếp `index.html`, nhưng tốt nhất nên chạy bằng static server:

### Cách 1: dùng VS Code Live Server
Mở thư mục và chạy Live Server.

### Cách 2: dùng Python
```bash
python -m http.server 8080
```
Sau đó mở `http://localhost:8080`

## Đưa frontend lên GitHub Pages

### Bước 1: tạo repo GitHub
Tạo repo mới, ví dụ:

```text
chinese-reflex-web
```

### Bước 2: upload toàn bộ file frontend
Upload các file sau lên root repo:

- `index.html`
- `styles.css`
- `script.js`
- `data.js`
- `config.js`
- `preview.png`

**Không cần** upload thư mục `worker` lên GitHub Pages nếu bạn tách backend sang Cloudflare Worker.

### Bước 3: bật GitHub Pages
- Vào **Settings**
- Chọn **Pages**
- Chọn source là branch `main`
- Chọn folder `/root`
- Save

Sau đó web sẽ chạy ở domain GitHub Pages của bạn.

## Kết nối ElevenLabs theo cách an toàn

> Khuyến nghị: **không nhúng API key ElevenLabs trực tiếp vào web tĩnh**.

Web tĩnh trên GitHub Pages không phải nơi an toàn để lưu secret. Cách đúng là đặt API key ở một **proxy serverless** rồi để web gọi proxy đó.

Trong bộ file zip này, tôi đã chuẩn bị sẵn thư mục `worker/` để bạn triển khai bằng **Cloudflare Workers**.

## Triển khai proxy Cloudflare Worker

### Bước 1: cài Node.js
Cài Node.js bản mới.

### Bước 2: vào thư mục worker
```bash
cd worker
npm install
```

### Bước 3: đăng nhập Cloudflare
```bash
npx wrangler login
```

### Bước 4: thêm secret ElevenLabs
```bash
npx wrangler secret put ELEVENLABS_API_KEY
```
Dán API key của bạn khi được hỏi.

### Bước 5: deploy
```bash
npm run deploy
```

Sau khi deploy xong, bạn sẽ nhận được URL kiểu như:

```text
https://chinese-reflex-tts-worker.<subdomain>.workers.dev/api/tts
```

## Thiết lập giọng đọc trong web

Trong web:

1. Bấm **Giọng đọc**
2. Chọn **ElevenLabs qua proxy bảo mật**
3. Điền:
   - **URL proxy**: URL worker của bạn + `/api/tts`
   - **Voice ID**: voice ID bạn muốn dùng
   - **Model ID**: nên để `eleven_multilingual_v2`
4. Bấm **Lưu thiết lập**

Sau đó web sẽ gọi ElevenLabs qua worker.

## Gợi ý workflow triển khai thực tế

### Phương án dễ nhất
- Frontend: GitHub Pages
- TTS: giọng trình duyệt

### Phương án đẹp và an toàn
- Frontend: GitHub Pages
- TTS: ElevenLabs qua Cloudflare Worker

## Tùy biến dữ liệu học

Dữ liệu đang nằm trong file `data.js`.

Mỗi mục có dạng:

```js
{ hanzi: "你好", pinyin: "nǐ hǎo", meaning: "Xin chào" }
```

Bạn có thể tự thêm câu mới vào từng nhóm:

- `vocabulary.hsk1` đến `vocabulary.hsk6`
- `communication.hsk1` đến `communication.hsk6`

## Lưu ý về âm thanh

- Với **giọng trình duyệt**, chất lượng phụ thuộc thiết bị và hệ điều hành
- Với **ElevenLabs**, web sẽ lấy 1 file audio rồi phát:
  - lần 1 ở tốc độ `1.0`
  - nghỉ `2 giây`
  - lần 2 ở tốc độ `0.8`

## Nâng cấp gợi ý cho phiên bản sau

- Import dữ liệu từ JSON / Google Sheets
- Chế độ luyện theo chủ đề
- Chấm điểm phản xạ bằng ghi âm mic
- Lịch sử câu đã luyện
- Danh sách yêu thích
- Bộ đếm số câu đúng / số lượt luyện

## Hoàn thiện theo API bạn sẽ cấp

Khi bạn gửi cho tôi:

- API key / hoặc phương án token
- Voice ID
- Domain bạn muốn deploy

thì tôi có thể chỉnh tiếp để web sẵn sàng dùng đúng giọng bạn chọn.


## Bản cập nhật giao diện
- Nền sân khấu dùng ảnh Trung Hoa do người dùng cung cấp
- Tiến độ và tổng số câu hiển thị ngoài khung 16:9
- Dòng trạng thái hiển thị ngoài khung
- Tự động chuyển câu sau khi đọc đủ 2 lần
- Dữ liệu đã được mở rộng theo hướng phân cấp HSK 2.0, tăng mạnh câu giao tiếp thông dụng


## Bản cập nhật v5

- Chuyển thiết lập giọng đọc sang tab riêng.
- Mở rộng mạnh dữ liệu giao tiếp: HSK1 150 câu, HSK2 200 câu, HSK3 300 câu, HSK4 400 câu, HSK5 500 câu, HSK6 600 câu.


## Cập nhật v6
- Nâng dữ liệu từ vựng lên bộ chuẩn HSK theo cấp:
  - HSK 1: 150 từ
  - HSK 2: 300 từ
  - HSK 3: 600 từ
  - HSK 4: 1200 từ
  - HSK 5: 2500 từ
  - HSK 6: 5000 từ
- Nghĩa tiếng Việt được rút gọn theo hướng tự nhiên, dễ dùng trong giao tiếp.
- Ở chế độ Từ vựng, khu vực tiến độ sẽ hiển thị `Tổng số từ`.
