# Đóng góp cho Noosforge

[English](CONTRIBUTING.md) · **Tiếng Việt**

Noosforge là nơi người trẻ học hỏi và phát triển qua những dự án thật. Bạn không cần là chuyên gia, và mọi câu hỏi đều được chào đón.

1. **Chọn một dự án** và chạy trên máy bạn theo README.
2. **Mở issue** trước khi làm thay đổi lớn, để không ai làm trùng việc.
3. **Tạo nhánh**, sửa, rồi chạy test của dự án.
4. **Mở pull request**, nói rõ đã đổi gì, vì sao và kiểm tra thế nào. Mỗi pull request một chủ đề.
5. Người phụ trách sẽ đọc và góp ý. `main` chỉ nhận thay đổi qua pull request đã đạt kiểm tra.

Bạn được dùng công cụ AI. Hãy đọc và hiểu mọi thứ bạn gửi: bạn chịu trách nhiệm về nó.

Khi đóng góp, bạn đồng ý phát hành phần việc của mình theo giấy phép của dự án.

## Mỗi repo cần có

- `README.md` tiếng Anh và `README.vi.md` tiếng Việt, theo [mẫu chung](README_TEMPLATE.vi.md)
- Ảnh giao diện, chụp với dữ liệu demo
- File `LICENSE`
- CI chạy ở mọi pull request
- Không có mật khẩu, khoá hay dữ liệu khách hàng, cả trong file lẫn lịch sử

## Viết README

- Giữ khối đầu trang căn giữa, các ô trích dẫn bên dưới và các mục của mẫu theo đúng thứ tự. Mục thêm đặt giữa **Cách dùng** và **Giới hạn**. Phần dài chuyển sang `docs/`.
- Dùng bảng cho tính năng và kiến trúc, như NoosGuard và NoosPire. Viết câu ngắn, các bước làm theo được ngay. Nói rõ phần chưa chạy hoặc chưa thử.
- Huy hiệu nêu công nghệ và giấy phép, hoặc tự cập nhật. Không ghi tay số test đã đạt.
- Phiên bản theo [Semantic Versioning](https://semver.org/lang/vi/). Dự án có phiên bản thì giữ `CHANGELOG.md` theo [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
- Kiểm tra: `python3 tools/check_readme.py ĐƯỜNG_DẪN_REPO --online`

Mẫu này dựa trên ý tưởng của [Standard Readme](https://github.com/RichardLitt/standard-readme) và [community standards](https://docs.github.com/en/communities) của GitHub.
