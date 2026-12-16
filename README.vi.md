# File chung và website của Noosforge

[English](README.md) · **Tiếng Việt**

![Website Noosforge](site/docs/home.jpg)

| Đường dẫn | Nội dung |
|---|---|
| `profile/` | Trang của tổ chức trên GitHub |
| `CONTRIBUTING.vi.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/` | Mặc định cho mọi repo của Noosforge |
| `site/` | Website công khai và trang quản trị: hai Cloudflare Worker dùng chung một cơ sở dữ liệu D1 |

## Chạy website

```sh
cd site
npm ci
npm run db:migrate:local
npm run dev          # website, http://localhost:8901
npm run dev:admin    # quản trị, http://localhost:8902 (đăng nhập ở /api/auth/dev, chỉ trên máy)
npm test
```

![Trình soạn bài](site/docs/editor.jpg)

Thành viên đăng nhập trang quản trị bằng GitHub. Chủ tổ chức là quản trị viên; thành viên khác viết bài và gửi duyệt. Khi đẩy lên `main`, website được kiểm thử rồi tự triển khai.

## Giấy phép

[Apache-2.0](LICENSE). Phông chữ trong `site/` theo giấy phép SIL Open Font License 1.1.
