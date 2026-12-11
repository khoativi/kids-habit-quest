# Bé Chăm Ngoan — Ứng Dụng Rèn Thói Quen Tốt Cho Bé

<p align="center">
  <img src="./assets/logo.webp" alt="Logo Bé Chăm Ngoan" width="128" />
</p>

**Bé Chăm Ngoan** là ứng dụng web nhẹ (100% client-side, lưu dữ liệu cục bộ bằng IndexedDB, không cần server) giúp trẻ em xây dựng thói quen tốt mỗi ngày thông qua chụp ảnh bằng chứng, tích lũy chuỗi ngày và mở rương nhận quà cùng ba mẹ.

---

## Tính năng nổi bật

- **Góc Của Bé:**
  - Danh sách nhiệm vụ hôm nay trực quan theo phong cách **chibi đất sét 3D pastel** thân thiện với trẻ em.
  - Chụp ảnh bằng chứng trực tiếp bằng camera (`getUserMedia`, tự động nén nhẹ trước khi lưu vào IndexedDB).
  - Màn **Chi tiết hành trình** hiển thị đầy đủ các ngày đã hoàn thành, ảnh check-in (chạm để phóng to) và đích đến kho báu.
  - Màn **Phần Thưởng** hiệu ứng chúc mừng pháo hoa, âm thanh chiến thắng (Web Audio API) và tương tác chạm vào rương kho báu.
  - **Bảng Thành Tích** lưu lại lịch sử các nhiệm vụ đã hoàn thành & phần thưởng đã nhận.
- **Góc Ba Mẹ (bảo vệ bằng Cổng phép tính phụ huynh):**
  - **Ba mẹ duyệt nhanh** ngay lúc bé chụp ảnh xong hoặc trực tiếp trong màn Chi tiết nhiệm vụ mà không cần vào màn Cài đặt.
  - **Duyệt Ảnh:** Xem ảnh check-in, bấm *Giỏi quá!* hoặc *Chưa đạt*.
  - **Quản Lý Nhiệm Vụ:** Thêm/sửa/xóa nhiệm vụ (tùy chọn mục tiêu 1, 3, 5, 7, 14, 30 ngày), xem chi tiết hành trình và đánh dấu **vẫn hoàn thành đặc cách** (vd `6/7 ngày`) nếu ba mẹ xét duyệt.
  - **Quản Lý Bộ Nhớ:** Theo dõi dung lượng ảnh IndexedDB và dọn ảnh cũ hơn 30 ngày hoặc ảnh đã duyệt.

---

## Cập nhật CSS

Chạy `npm ci` rồi `npm run build` sau khi sửa lớp Tailwind trong HTML hoặc JavaScript.
File `utilities.css` được phục vụ trực tiếp để PWA tải được giao diện khi ngoại tuyến.

## Cấu trúc thư mục

```text
.
├── .github/workflows/deploy.yml   # Tự động deploy GitHub Pages khi push nhánh main
├── assets/
│   ├── adventure-landscape.webp   # Cảnh nền phiêu lưu
│   ├── adventure-mascot.webp      # Bé siêu nhân
│   ├── adventure-sprite.webp      # Icon, số chặng, huy hiệu, tab và dải đích đến
│   ├── favicon.ico / favicon.png  # Favicon trình duyệt
│   ├── apple-touch-icon.png       # Icon màn hình chính iOS
│   ├── logo.webp                  # Logo ứng dụng (512×512)
│   └── og-image.jpg               # Ảnh chia sẻ mạng xã hội (1200×630)
├── index.html                     # Giao diện chính & thẻ meta SEO/OG
├── styles.css                     # Tùy biến 3D, hiệu ứng chúc mừng & sprite CSS
├── app.js                         # Logic ứng dụng, camera, duyệt nhanh & hiệu ứng
├── db.js                          # Lớp lưu trữ IndexedDB (KidsHabitDB)
├── audio.js                       # Âm thanh Web Audio API & nén ảnh Canvas
├── manifest.json                  # Web App Manifest (PWA)
└── README.md
```

---

## Chạy thử trên máy cá nhân

Vì tính năng Camera (`getUserMedia`) và Web App Manifest cần chạy qua HTTP/HTTPS (hoặc `localhost`), bạn có thể mở nhanh bằng bất kỳ static server nào:

```bash
# Dùng Python 3
python3 -m http.server 8080

# Hoặc dùng Node.js
npx serve .
```

Sau đó mở trình duyệt tại `http://localhost:8080`.

---

## Triển khai tự động với GitHub Pages (nhánh `main`)

Dự án đã cấu hình sẵn GitHub Actions tại [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) để **tự động deploy lên GitHub Pages mỗi khi push vào nhánh `main`**.

### Các bước kích hoạt (chỉ cần làm 1 lần trên GitHub):

1. Đẩy mã nguồn lên repository GitHub trên nhánh `main`:
   ```bash
   git init
   git add .
   git commit -m "Deploy Be Cham Ngoan"
   git branch -M main
   git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
   git push -u origin main
   ```
2. Vào repository trên GitHub → chọn **Settings** → **Pages**.
3. Ở mục **Build and deployment → Source**, chọn **GitHub Actions**.
4. Mỗi lần bạn `git push origin main`, workflow **Deploy to GitHub Pages** sẽ tự động chạy và xuất bản trang web tại:
   ```text
   https://<ten-tai-khoan>.github.io/<ten-repo>/
   ```

> **Lưu ý về ảnh chia sẻ (`og:image`):** Sau khi có domain GitHub Pages chính thức, bạn có thể cập nhật `og:image` và `twitter:image` trong `index.html` thành URL tuyệt đối (`https://<ten-tai-khoan>.github.io/<ten-repo>/assets/og-image.jpg`) để Facebook/Zalo luôn hiển thị ảnh xem trước chuẩn nhất.
