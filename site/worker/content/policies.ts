/** Policy pages. `{{email}}` and `{{contact}}` are filled in when the page is rendered. */
export type PolicyId = 'privacy' | 'disclosure' | 'conduct' | 'terms';
export const UPDATED = '2026-12-17';
type Doc = { title: string; lede: string; body: string };
export const POLICIES: Record<PolicyId, { vi: Doc; en: Doc }> = {
  privacy: {
    en: { title: 'Privacy', lede: 'What this website collects, why, and how to have it removed.', body: `
# The short version

This website has no advertising, no analytics and no tracking cookies. We only hold personal information that you give us yourself: a message you send through the contact page, or a profile you ask us to show as a member.

# What we collect

## When you read the site

Nothing is stored about you by us. Your theme choice (light or dark) is kept in your own browser and never sent to us. Fonts, styles and images are served from this site, not from third parties.

Our hosting provider, Cloudflare, processes your IP address and basic request details in order to deliver pages and protect the service, and keeps short-lived operational logs.

Some project pages embed a video from YouTube or Vimeo. The player loads only on those pages, and the video provider then receives your request under its own privacy policy.

## When you send a message

The contact form stores your name, your email address, your organisation if you give one, the message, the language of the page and the time. To limit spam we also keep a one-way fingerprint of the sender that changes every day; it cannot be turned back into an IP address and is erased after two days.

## When a member signs in

The admin area is only for members of our GitHub organisation. Signing in with GitHub gives us your GitHub id, username, display name and avatar. A session cookie keeps you signed in, and changes made in the admin area are written to an activity log.

## Member profiles

Names, photos, roles and links on the Members page are published with the member's agreement and can be changed or removed at any time.

# How we use it

- Contact messages: to reply to you and to follow up on what you asked.
- Sign-in details: to decide who may write and publish on this site.
- Nothing is sold, shared for marketing, or used to train models.

# How long we keep it

Contact messages are deleted once they are dealt with and no longer needed, and in any case after twelve months. Session records expire on their own. Activity logs are kept for as long as they are useful for running the site.

# Where it is stored

Data is stored in Cloudflare's infrastructure, which may be outside your country.

# Your choices

You can ask us what we hold about you, ask us to correct it, or ask us to delete it. Write to {{email}} or use the [contact page]({{contact}}). We answer requests from the person concerned as soon as we reasonably can.

# Young people

Many of our members are young. We do not knowingly collect personal information from children through this site beyond what they or their guardians choose to send us, and we remove it on request.

# Changes

When this page changes, the date at the top changes with it.
` },
    vi: { title: 'Chính sách bảo mật thông tin', lede: 'Website này thu thập gì, để làm gì và cách yêu cầu xoá.', body: `
# Tóm tắt

Website này không có quảng cáo, không có công cụ phân tích hành vi và không dùng cookie theo dõi. Chúng tôi chỉ giữ thông tin cá nhân do chính bạn gửi: tin nhắn bạn gửi qua trang liên hệ, hoặc hồ sơ bạn đồng ý hiển thị với tư cách thành viên.

# Chúng tôi thu thập gì

## Khi bạn đọc website

Chúng tôi không lưu gì về bạn. Lựa chọn giao diện sáng hoặc tối được giữ trong trình duyệt của bạn và không gửi về chúng tôi. Phông chữ, kiểu trình bày và hình ảnh được phục vụ từ chính website này, không qua bên thứ ba.

Nhà cung cấp hạ tầng của chúng tôi là Cloudflare xử lý địa chỉ IP và thông tin cơ bản của yêu cầu để trả trang và bảo vệ dịch vụ, đồng thời giữ nhật ký vận hành trong thời gian ngắn.

Một số trang dự án có nhúng video từ YouTube hoặc Vimeo. Trình phát chỉ được tải trên những trang đó, và khi ấy nhà cung cấp video nhận yêu cầu của bạn theo chính sách riêng của họ.

## Khi bạn gửi tin nhắn

Form liên hệ lưu họ tên, địa chỉ email, tên tổ chức nếu bạn điền, nội dung tin nhắn, ngôn ngữ của trang và thời điểm gửi. Để hạn chế thư rác, chúng tôi giữ thêm một dấu vân tay một chiều của người gửi, thay đổi mỗi ngày; dấu này không thể đổi ngược thành địa chỉ IP và được xoá sau hai ngày.

## Khi thành viên đăng nhập

Khu quản trị chỉ dành cho thành viên trong tổ chức GitHub của chúng tôi. Khi đăng nhập bằng GitHub, chúng tôi nhận mã số GitHub, tên đăng nhập, tên hiển thị và ảnh đại diện của bạn. Một cookie phiên giữ trạng thái đăng nhập, và các thay đổi trong khu quản trị được ghi vào nhật ký hoạt động.

## Hồ sơ thành viên

Họ tên, ảnh, vai trò và các liên kết trên trang Thành viên được đăng với sự đồng ý của thành viên, và có thể sửa hoặc gỡ bất cứ lúc nào.

# Chúng tôi dùng thông tin để làm gì

- Tin nhắn liên hệ: để trả lời bạn và xử lý điều bạn đề nghị.
- Thông tin đăng nhập: để xác định ai được viết và xuất bản trên website.
- Không bán, không chia sẻ cho mục đích tiếp thị, không dùng để huấn luyện mô hình.

# Lưu trong bao lâu

Tin nhắn liên hệ được xoá khi đã xử lý xong và không còn cần thiết, muộn nhất là sau mười hai tháng. Phiên đăng nhập tự hết hạn. Nhật ký hoạt động được giữ chừng nào còn cần cho việc vận hành website.

# Lưu ở đâu

Dữ liệu được lưu trên hạ tầng của Cloudflare, có thể nằm ngoài quốc gia của bạn.

# Quyền của bạn

Bạn có thể hỏi chúng tôi đang giữ thông tin gì về bạn, yêu cầu sửa hoặc yêu cầu xoá. Hãy viết tới {{email}} hoặc dùng [trang liên hệ]({{contact}}). Chúng tôi trả lời yêu cầu của chính chủ thông tin trong thời gian sớm nhất có thể.

# Người trẻ

Nhiều thành viên của chúng tôi còn trẻ. Chúng tôi không chủ động thu thập thông tin cá nhân của trẻ em qua website này ngoài những gì các em hoặc người giám hộ tự gửi, và sẽ xoá khi được yêu cầu.

# Thay đổi

Khi trang này thay đổi, ngày ở đầu trang cũng đổi theo.
` },
  },
  disclosure: {
    en: { title: 'Vulnerability disclosure policy', lede: 'How to tell us about a security problem in something Noosforge runs or publishes.', body: `
# Our promise

If you find a security problem in something we run or publish and tell us in good faith, we will thank you, take it seriously and work with you. We would much rather hear about it from you than find out later.

# What is covered

- This website and its admin area.
- The public repositories of the Noosforge-Laboratory organisation on GitHub.

Services we only use, such as GitHub and Cloudflare themselves, are not ours to authorise testing on; please report those to their owners.

# How to report

- For a repository: open its **Security** tab on GitHub and choose **Report a vulnerability**. This keeps the report private.
- For this website or anything else: use the [contact page]({{contact}}) and choose **Security report**, or write to {{email}}.

Please include what you found, where, the steps to see it again, and what an attacker could do with it. Do not include other people's personal data or a working exploit in the first message; a clear description is enough, and we will ask for more over a suitable channel.

# What we ask of you

- Test only against your own account and your own data.
- Stop as soon as you have shown that the problem exists. Do not read, change or copy other people's information.
- No denial of service, no spam, no social engineering of our members, no physical access.
- Give us reasonable time to fix the problem before you describe it in public.

# What you can expect from us

1. We aim to acknowledge your report within five working days.
2. We tell you whether we could reproduce it and what we plan to do.
3. We keep you informed while we fix it, and tell you when it is fixed.
4. With your agreement, we credit you when we write about the fix.

We do not run a paid bounty programme.

# Good faith

We will not take or support legal action against people who discover and report a problem while following this policy. If someone else raises a complaint about research you did under this policy, we will say that you acted with our permission.

# Machine-readable contact

The same details are published at [/.well-known/security.txt](/.well-known/security.txt), following RFC 9116.
` },
    vi: { title: 'Chính sách tiếp nhận lỗ hổng', lede: 'Cách báo cho chúng tôi một vấn đề bảo mật trong những gì Noosforge vận hành hoặc công bố.', body: `
# Cam kết của chúng tôi

Nếu bạn tìm thấy một vấn đề bảo mật trong thứ chúng tôi vận hành hoặc công bố và báo cho chúng tôi với thiện chí, chúng tôi sẽ cảm ơn bạn, xem xét nghiêm túc và cùng bạn xử lý. Chúng tôi muốn nghe từ bạn hơn là phát hiện ra khi đã muộn.

# Phạm vi

- Website này và khu quản trị của nó.
- Các repo công khai của tổ chức Noosforge-Laboratory trên GitHub.

Những dịch vụ chúng tôi chỉ sử dụng, như chính GitHub hay Cloudflare, không thuộc quyền chúng tôi cho phép kiểm thử; hãy báo cho chủ sở hữu của các dịch vụ đó.

# Cách báo

- Với một repo: mở tab **Security** trên GitHub và chọn **Report a vulnerability**. Cách này giữ báo cáo ở chế độ riêng tư.
- Với website này hoặc các trường hợp khác: dùng [trang liên hệ]({{contact}}) và chọn **Báo lỗi bảo mật**, hoặc viết tới {{email}}.

Hãy ghi rõ bạn tìm thấy gì, ở đâu, các bước để thấy lại, và kẻ tấn công có thể làm gì. Đừng gửi kèm dữ liệu cá nhân của người khác hay mã khai thác hoàn chỉnh trong tin đầu tiên; một mô tả rõ ràng là đủ, chúng tôi sẽ hỏi thêm qua kênh phù hợp.

# Điều chúng tôi mong ở bạn

- Chỉ thử trên tài khoản và dữ liệu của chính bạn.
- Dừng lại ngay khi đã chứng minh được vấn đề tồn tại. Không đọc, sửa hay sao chép thông tin của người khác.
- Không tấn công từ chối dịch vụ, không gửi thư rác, không lừa thành viên của chúng tôi, không xâm nhập vật lý.
- Cho chúng tôi thời gian hợp lý để sửa trước khi bạn công bố.

# Bạn có thể mong đợi gì ở chúng tôi

1. Chúng tôi cố gắng xác nhận đã nhận báo cáo trong vòng năm ngày làm việc.
2. Chúng tôi cho bạn biết có tái hiện được không và dự định xử lý thế nào.
3. Chúng tôi cập nhật cho bạn trong lúc sửa, và báo khi đã sửa xong.
4. Nếu bạn đồng ý, chúng tôi ghi nhận tên bạn khi viết về bản sửa.

Chúng tôi không có chương trình trả thưởng.

# Thiện chí

Chúng tôi sẽ không khởi kiện hay ủng hộ việc khởi kiện những người phát hiện và báo cáo vấn đề theo đúng chính sách này. Nếu có bên khác khiếu nại về việc nghiên cứu bạn đã làm theo chính sách này, chúng tôi sẽ xác nhận rằng bạn đã hành động với sự cho phép của chúng tôi.

# Thông tin cho máy đọc

Các thông tin trên cũng được công bố tại [/.well-known/security.txt](/.well-known/security.txt), theo RFC 9116.
` },
  },
  conduct: {
    en: { title: 'Code of conduct', lede: 'How we treat each other, in the repositories, in reviews and anywhere Noosforge meets.', body: `
# Be kind, patient and honest

People here are learning. Criticise the work, not the person, and credit others for what they did.

# In practice

- Assume the other person means well, and ask before you conclude.
- In a review, explain why, not only what. A newcomer should leave a review knowing more than before.
- Say so when you do not know. Nobody here is expected to know everything.
- Keep discussion where others can read it, so the next person can learn from it too.

# Not accepted

Harassment, insults, discrimination of any kind, sexual content or attention, and publishing someone's private information. Many members are young, so this applies strictly.

# Reporting a problem

Message an [organisation owner](https://github.com/orgs/Noosforge-Laboratory/people), or use the [contact page]({{contact}}). Reports are kept private. Owners may remove content or people who break these rules.

# Where this applies

In every Noosforge repository, discussion, call and event, and whenever someone speaks for Noosforge in public.
` },
    vi: { title: 'Quy tắc ứng xử', lede: 'Cách chúng tôi đối xử với nhau trong repo, trong các lượt review và ở bất cứ đâu Noosforge gặp gỡ.', body: `
# Hãy tử tế, kiên nhẫn và trung thực

Mọi người ở đây đang học. Góp ý vào công việc, không công kích con người, và ghi nhận phần việc của người khác.

# Trong thực tế

- Mặc định rằng người kia có thiện ý, và hãy hỏi trước khi kết luận.
- Khi review, giải thích vì sao chứ không chỉ nói phải sửa gì. Người mới nên rời một lượt review với hiểu biết nhiều hơn trước.
- Hãy nói thẳng khi bạn không biết. Không ai ở đây bị đòi hỏi phải biết hết mọi thứ.
- Trao đổi ở nơi người khác đọc được, để người đến sau cũng học được từ đó.

# Không chấp nhận

Quấy rối, xúc phạm, mọi hình thức phân biệt đối xử, nội dung hoặc hành vi tình dục, và công khai thông tin riêng tư của người khác. Nhiều thành viên còn trẻ nên quy tắc này được áp dụng nghiêm túc.

# Báo một vấn đề

Hãy nhắn cho một [chủ tổ chức](https://github.com/orgs/Noosforge-Laboratory/people), hoặc dùng [trang liên hệ]({{contact}}). Báo cáo được giữ kín. Chủ tổ chức có thể gỡ nội dung hoặc loại người vi phạm.

# Phạm vi áp dụng

Trong mọi repo, cuộc thảo luận, cuộc gọi và sự kiện của Noosforge, và bất cứ khi nào ai đó phát ngôn thay mặt Noosforge.
` },
  },
  terms: {
    en: { title: 'Terms of use', lede: 'The few rules that apply when you read this site or use what we publish.', body: `
# Using this website

You are welcome to read, link to and quote this site. Please do not try to disrupt it, send automated junk through the contact form, or present our work as your own.

# Code

Each repository states its own licence in a LICENSE file, and that file is what applies to its code. This website's source is published in the Noosforge-Laboratory organisation on GitHub under the licence found there.

# Writing and images

Articles, diagrams and screenshots on this site belong to Noosforge Laboratory and their authors. You may quote them with a link back. Ask us before republishing a whole article or using the Noosforge name and logo in a way that suggests we endorse something.

# Security articles

Our security articles are written to help people defend systems. Examples use placeholder names and addresses. Do not use anything you read here against systems you do not own or are not authorised to test.

# No warranty

Everything here is shared as is, in the hope that it is useful. We try to be accurate, but we make no promise that the content or the software is free of mistakes, and we are not liable for what happens when you rely on it.

# Links to other sites

We link to other sites when they are useful. We do not control them and are not responsible for what they contain.

# Contact

Questions about these terms: {{email}} or the [contact page]({{contact}}).
` },
    vi: { title: 'Điều khoản sử dụng', lede: 'Vài quy định áp dụng khi bạn đọc website này hoặc dùng những gì chúng tôi công bố.', body: `
# Sử dụng website

Bạn được tự do đọc, dẫn link và trích dẫn website này. Xin đừng tìm cách gây gián đoạn, gửi nội dung rác tự động qua form liên hệ, hoặc trình bày sản phẩm của chúng tôi như của bạn.

# Mã nguồn

Mỗi repo ghi giấy phép riêng trong tệp LICENSE, và tệp đó quyết định điều kiện sử dụng mã nguồn của repo. Mã nguồn của website này được công bố trong tổ chức Noosforge-Laboratory trên GitHub theo giấy phép ghi ở đó.

# Bài viết và hình ảnh

Bài viết, sơ đồ và ảnh chụp màn hình trên website thuộc về Noosforge Laboratory và các tác giả. Bạn có thể trích dẫn kèm link về bài gốc. Hãy hỏi chúng tôi trước khi đăng lại toàn bộ một bài, hoặc dùng tên và logo Noosforge theo cách khiến người khác hiểu rằng chúng tôi bảo trợ điều gì đó.

# Bài viết về bảo mật

Các bài về bảo mật được viết để giúp mọi người bảo vệ hệ thống. Ví dụ trong bài dùng tên và địa chỉ giả định. Không dùng những gì bạn đọc ở đây để tác động lên hệ thống bạn không sở hữu hoặc không được phép kiểm thử.

# Không bảo đảm

Mọi thứ ở đây được chia sẻ nguyên trạng với mong muốn có ích. Chúng tôi cố gắng chính xác, nhưng không cam đoan nội dung hay phần mềm không có sai sót, và không chịu trách nhiệm về hậu quả khi bạn dựa vào chúng.

# Liên kết tới trang khác

Chúng tôi dẫn link tới trang khác khi thấy hữu ích. Chúng tôi không kiểm soát và không chịu trách nhiệm về nội dung của các trang đó.

# Liên hệ

Câu hỏi về điều khoản này: {{email}} hoặc [trang liên hệ]({{contact}}).
` },
  },
};
