INSERT INTO settings (key, value) VALUES
 ('motto_vi','Nơi người trẻ học bằng cách làm thật.'),
 ('motto_en','Where young people learn by building.'),
 ('intro_vi','Noosforge là nơi người trẻ học hỏi và phát triển qua những dự án thật, AI và công nghệ. Bạn chọn một dự án, làm cùng nhau, rồi chia sẻ lại điều mình học được.'),
 ('intro_en','Noosforge is a place for young people to learn and grow through real projects, AI and technology. Pick a project, build it with others, then share what you learned.'),
 ('join_vi','Mọi dự án công khai của chúng tôi đều mở để bạn đọc, chạy thử và góp ý. Bắt đầu từ một việc nhỏ: sửa một lỗi chính tả, báo một lỗi, hoặc hỏi một câu.'),
 ('join_en','Every public project is open for you to read, run and comment on. Start small: fix a typo, report a bug, or ask a question.'),
 ('email','');
INSERT INTO projects (id,name,summary_vi,summary_en,image,repo,site,position) VALUES
 ('noosguard','NoosGuard','Chặn gian lận thanh toán trước khi tiền rời ví, và giải thích được vì sao.','Stops payment fraud before the money moves, and explains why.','/img/noosguard.webp','https://github.com/Noosforge-Laboratory/noosguard','https://site.noosguard.workers.dev',10),
 ('noosync','NooSync','Tìm, ghép nối và chuyển file giữa các máy tính của bạn, mã hoá đầu cuối. Viết bằng Rust.','Finds and pairs your own computers and moves files between them, end-to-end encrypted. Written in Rust.','/img/noosync.webp','https://github.com/Noosforge-Laboratory/noosync','',20),
 ('nooscompute','NoosCompute','Gom GPU từ Kaggle, Colab và máy của bạn về một chỗ để huấn luyện mô hình.','Brings GPUs from Kaggle, Colab and your own machine into one place for training models.','/img/nooscompute.webp','https://github.com/Noosforge-Laboratory/nooscompute','',30),
 ('amazoo','Amazoo','Cửa hàng demo đầy đủ từ giỏ hàng tới quản trị, cũng là nơi thử nghiệm NoosGuard.','A complete demo store, from cart to back office, and the place where NoosGuard is tried out.','/img/amazoo.webp','https://github.com/Noosforge-Laboratory/amazoo','',40),
 ('noospire','NoosPire','Theo dõi tài sản số và đánh giá bảo mật dựa trên bằng chứng. Mã nguồn hiện không công khai.','Tracks digital assets and assesses their security from evidence. The source is currently private.','/img/noospire.webp','','',50);
