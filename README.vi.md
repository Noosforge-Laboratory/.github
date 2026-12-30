# File chung và website của Noosforge

[English](README.md) · **Tiếng Việt**

![Website Noosforge](site/docs/home-vi.jpg)

| Đường dẫn | Nội dung |
|---|---|
| `profile/` | Trang của tổ chức trên GitHub |
| `CONTRIBUTING.vi.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, `.github/` | Mặc định cho mọi repo của Noosforge |
| `README_TEMPLATE.md`, `README_TEMPLATE.vi.md` | Bố cục README cho mọi dự án |
| `tools/check_readme.py` | Kiểm tra README theo mẫu |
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

## Các dự án

| Repo | Nội dung |
|---|---|
| [noosguard](https://github.com/Noosforge-Laboratory/noosguard) | Chặn gian lận thanh toán trước khi tiền rời ví |
| [noosync](https://github.com/Noosforge-Laboratory/noosync) | Ghép nối và chuyển file giữa các máy tính của bạn |
| [noosbridge](https://github.com/Noosforge-Laboratory/noosbridge) | Khách hàng nào bị ảnh hưởng khi đối tác đổi hoặc ngừng API |
| [nooscompute](https://github.com/Noosforge-Laboratory/nooscompute) | Gom GPU từ Kaggle, Colab và máy của bạn về một chỗ |
| [amazoo](https://github.com/Noosforge-Laboratory/amazoo) | Cửa hàng demo để thử NoosGuard |
| [nooshome](https://github.com/Noosforge-Laboratory/nooshome) | Bảng điều khiển mạng nhà, máy chủ và portal của thành viên |
| [noosforge-ci](https://github.com/Noosforge-Laboratory/noosforge-ci) | Bot kiểm tra CI tự chạy |
| [noosmouse](https://github.com/Noosforge-Laboratory/noosmouse) | Điều khiển chuột bằng bàn phím trên Windows và Linux (GNOME) |

## Giấy phép

[Apache-2.0](LICENSE). Phông chữ trong `site/` theo giấy phép SIL Open Font License 1.1.
