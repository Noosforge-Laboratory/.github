/** @jsxImportSource hono/jsx */
import { Hono, type Context } from 'hono';
import { raw } from 'hono/html';
import type { Child } from 'hono/jsx';
import { bodyLimit } from 'hono/body-limit';
import { POLICIES, UPDATED, type PolicyId } from './content/policies';
import { formToken, PER_DAY, PER_SENDER_HOUR, salt, senderOf, tokenOk } from './lib/contact';
import { renderDoc, renderMarkdown, safeUrl, type TocItem } from './lib/markdown';
import { demoFigure, demoStill, hasDemo } from './lib/demos';
import { readmePage, serveReadmeFile } from './lib/readme';
import { serveMedia, videoEmbed } from './lib/media';
import { POST_KINDS, type Env, type Member, type Post, type Project, type Readme } from './lib/types';

type E = { Bindings: Env };
type Lang = 'vi' | 'en';
type Settings = Record<string, string>;
const T = {
  vi: {
    home: 'Trang chủ', projects: 'Dự án', posts: 'Bài viết', members: 'Thành viên', join: 'Tham gia', skip: 'Tới nội dung chính', theme: 'Đổi giao diện sáng hoặc tối',
    seeProjects: 'Xem các dự án', joinUs: 'Tham gia cùng chúng tôi', allProjects: 'Tất cả dự án', allPosts: 'Tất cả bài viết', latest: 'Bài viết mới', source: 'Mã nguồn', visit: 'Trang web', priv: 'Mã nguồn chưa công khai',
    noPosts: 'Chưa có bài viết nào. Bài đầu tiên đang được viết.', noMembers: 'Danh sách thành viên sẽ sớm có ở đây.', by: 'Viết bởi', only: 'Bài này hiện chỉ có tiếng Anh.',
    nf: 'Không tìm thấy trang này', nfText: 'Địa chỉ có thể đã đổi hoặc gõ nhầm.', back: 'Về trang chủ', shot: 'Giao diện', github: 'GitHub của Noosforge', profile: 'Trang cá nhân',
    steps: [['Chọn một dự án', 'Đọc README và chạy thử trên máy bạn.'], ['Tìm việc vừa sức', 'Xem mục Issues, hoặc mở một issue để hỏi.'], ['Gửi pull request', 'Chúng tôi đọc, góp ý và cùng bạn hoàn thiện.']],
    projDesc: 'Những dự án thật mà chúng tôi đang làm.', postDesc: 'Điều chúng tôi học được khi làm dự án.', memDesc: 'Những người đang làm nên Noosforge.', guide: 'Đọc hướng dẫn đóng góp', mail: 'Hoặc viết cho chúng tôi:',
    lab: 'Phòng thí nghiệm mở',
    pillars: [['Làm dự án thật', 'Không phải bài tập mô phỏng — phần mềm chạy được, người khác dùng được.'], ['Học bằng cách làm', 'Người mới và người có kinh nghiệm cùng xây trên một dự án.'], ['Mở và công khai', 'Mã nguồn, cách làm và điều học được đều công khai trên GitHub.']],
    about: 'Giới thiệu',
    aboutLede: 'Một phòng thí nghiệm mở, nơi người trẻ học nghề bằng cách làm nghề.',
    aboutBody: [
      ['Noosforge là gì', 'Noosforge Laboratory là một tập thể mở gồm những người trẻ cùng xây phần mềm thật — công cụ, dịch vụ và nghiên cứu — rồi chia sẻ công khai cả mã nguồn lẫn điều học được. Không phải một lớp học, cũng không phải vườn ươm: đây là một xưởng nơi bạn học nghề bằng cách làm nghề.'],
      ['Vì sao chúng tôi tồn tại', 'Người trẻ học nhanh nhất khi được làm việc thật, có người đi cùng, và tạo ra thứ người khác thật sự dùng. Chúng tôi dựng nên chỗ để điều đó xảy ra: những dự án đủ lớn để đáng làm, đủ mở để ai cũng bắt đầu được.'],
      ['Dành cho ai', 'Sinh viên, lập trình viên mới, và bất kỳ ai muốn học bằng cách xây — dù bạn ở đâu. Chỉ cần tò mò, kiên trì, và sẵn sàng làm việc công khai.'],
      ['Chúng tôi ở đâu', 'Noosforge khởi nguồn từ Việt Nam và làm việc hoàn toàn công khai trên GitHub. Mã nguồn, thảo luận và tiến độ đều mở, nên cộng tác viên từ bất cứ đâu cũng tham gia được. Chúng tôi làm việc bằng cả tiếng Anh và tiếng Việt.'],
    ],
    howH: 'Cách chúng tôi làm việc',
    howSteps: [['Chọn một dự án', 'Tìm một dự án bạn thấy cuốn hút và bắt tay vào một việc nhỏ.'], ['Xây cùng nhau', 'Làm chung với người mới và người có kinh nghiệm, góp ý qua lại công khai.'], ['Đưa ra thật', 'Hoàn thiện đến mức người khác dùng được, không dừng ở bản demo.'], ['Chia sẻ điều học được', 'Viết lại cách làm và bài học để người sau đi nhanh hơn.']],
    valuesH: 'Giá trị của chúng tôi',
    valuesList: [['Làm thứ thật', 'Ưu tiên phần mềm chạy được hơn là slide và lời hứa.'], ['Học công khai', 'Sai ở nơi ai cũng thấy, và sửa cũng ở đó.'], ['Giúp nhau đi lên', 'Người biết trước chỉ lại người tới sau.'], ['Làm xong rồi kể lại', 'Đưa sản phẩm ra, rồi chia sẻ cách mình làm.']],
    contact: 'Liên hệ', apply: 'Đăng ký tham gia', based: 'Đặt tại',
    work: 'Dự án nổi bật', journal: 'Nhật ký', ctaH: 'Bắt đầu xây cùng chúng tôi.', demo: 'Video demo', overview: 'Giới thiệu', statement: ['Làm thật.', 'Học công khai.'],
  },
  en: {
    home: 'Home', projects: 'Projects', posts: 'Posts', members: 'Members', join: 'Join', skip: 'Skip to content', theme: 'Switch between light and dark',
    seeProjects: 'See the projects', joinUs: 'Join us', allProjects: 'All projects', allPosts: 'All posts', latest: 'Latest posts', source: 'Source code', visit: 'Website', priv: 'Source not public yet',
    noPosts: 'No posts yet. The first one is being written.', noMembers: 'The member list will be here soon.', by: 'By', only: 'This post is only available in Vietnamese for now.',
    nf: 'This page was not found', nfText: 'The address may have changed or been mistyped.', back: 'Back to home', shot: 'Screenshot of', github: 'Noosforge on GitHub', profile: 'Profile',
    steps: [['Pick a project', 'Read its README and run it on your computer.'], ['Find a task that fits', 'Look at Issues, or open one to ask.'], ['Send a pull request', 'We read it, comment, and finish it with you.']],
    projDesc: 'The real projects we are working on.', postDesc: 'What we learn while building.', memDesc: 'The people who make Noosforge.', guide: 'Read the contributing guide', mail: 'Or write to us:',
    lab: 'An open lab',
    pillars: [['Build real projects', 'Not simulated exercises — software that runs and that people use.'], ['Learn by building', 'Newcomers and experienced builders work on the same project.'], ['Open and public', 'Code, process and lessons all live in the open on GitHub.']],
    about: 'About',
    aboutLede: 'An open lab where young people learn the craft by practising it.',
    aboutBody: [
      ['What Noosforge is', 'Noosforge Laboratory is an open collective of young people building real software — tools, services and research — and sharing both the code and the lessons in public. It is not a class and not an incubator: it is a workshop where you learn the craft by practising it.'],
      ['Why we exist', 'Young people learn fastest when the work is real, someone builds alongside them, and the result is something others actually use. We create the place for that to happen: projects big enough to be worth doing, open enough for anyone to start.'],
      ['Who it is for', 'Students, new developers, and anyone who wants to learn by building — wherever you are in the world. All it takes is curiosity, persistence, and a willingness to work in the open.'],
      ['Where we are', 'Noosforge started in Vietnam and works fully in the open on GitHub. The code, the discussion and the progress are all public, so collaborators from anywhere can take part. We work in both English and Vietnamese.'],
    ],
    howH: 'How we work',
    howSteps: [['Pick a project', 'Find one that pulls you in and take on a small first task.'], ['Build it together', 'Work with newcomers and experienced builders, reviewing in the open.'], ['Ship it for real', 'Finish to the point where people can use it, not just a demo.'], ['Share what you learned', 'Write down how you did it so the next person moves faster.']],
    valuesH: 'What we value',
    valuesList: [['Build real things', 'Working software over slides and promises.'], ['Learn in the open', 'Make mistakes where others can see them, and fix them there too.'], ['Help each other up', 'Those who know pass it on to those arriving.'], ['Ship, then tell the story', 'Put the work out, then share how it was made.']],
    contact: 'Contact', apply: 'Apply to join', based: 'Based in',
    work: 'Selected work', journal: 'Journal', ctaH: 'Start building with us.', demo: 'Demo video', overview: 'Overview', statement: ['Build real.', 'Learn in the open.'],
  },
} as const;
/** Strings added with the contact, policy, documentation and team pages. */
const U = {
  vi: {
    contactLede: 'Hỏi một điều, đề xuất hợp tác, hoặc báo một vấn đề bảo mật.',
    kinds: { general: ['Liên hệ chung', 'Câu hỏi, góp ý, lời chào.'], partner: ['Hợp tác', 'Trường học, câu lạc bộ, doanh nghiệp, nhà tài trợ.'], security: ['Báo lỗi bảo mật', 'Một vấn đề trong thứ chúng tôi vận hành hoặc công bố.'] },
    kindLegend: 'Bạn muốn trao đổi về điều gì?', name: 'Họ tên', email: 'Email', org: 'Tổ chức (không bắt buộc)', message: 'Nội dung', send: 'Gửi tin nhắn', trap: 'Để trống ô này',
    secNote: 'Đừng gửi kèm dữ liệu cá nhân của người khác hay mã khai thác hoàn chỉnh. Mô tả vấn đề là đủ; chúng tôi sẽ hỏi thêm.', secLink: 'Đọc chính sách tiếp nhận lỗ hổng',
    privNote: 'Chúng tôi chỉ dùng thông tin này để trả lời bạn.', privLink: 'Chính sách bảo mật thông tin',
    sentH: 'Đã nhận tin nhắn của bạn', sentP: 'Cảm ơn bạn. Chúng tôi sẽ trả lời qua email bạn đã để lại.', again: 'Gửi tin khác',
    err: { kind: 'Hãy chọn một mục.', name: 'Hãy điền họ tên (tối đa 100 ký tự).', email: 'Hãy điền một địa chỉ email hợp lệ.', org: 'Tên tổ chức dài quá 120 ký tự.', body: 'Hãy viết từ 10 đến 5.000 ký tự.', form: 'Chưa gửi được. Hãy xem lại các ô được đánh dấu bên dưới.', retry: 'Chưa gửi được. Hãy bấm gửi lại một lần nữa.', rate: 'Bạn đã gửi nhiều tin trong thời gian ngắn. Hãy thử lại sau một giờ, hoặc viết email cho chúng tôi.' },
    channels: 'Kênh khác', applyForm: 'Form đăng ký tham gia', fb: 'Trang Facebook', emailUs: 'Email',
    partnerH: 'Hợp tác với Noosforge', partnerP: 'Chúng tôi làm việc công khai và sẵn lòng làm cùng những nơi có chung mục tiêu.',
    partners: [['Trường học và câu lạc bộ', 'Đưa sinh viên vào làm dự án thật, có người review và hướng dẫn.'], ['Tổ chức cần rà soát an toàn', 'Chúng tôi chỉ đánh giá khi có sự cho phép bằng văn bản và trong phạm vi đã thống nhất, theo quy trình đã công bố.'], ['Người hướng dẫn và reviewer', 'Người có kinh nghiệm cùng đọc pull request và chỉ lại cho người mới.'], ['Nhà tài trợ và hạ tầng', 'Hỗ trợ máy chủ, công cụ hoặc kinh phí cho các dự án mã nguồn mở.']],
    partnerCta: 'Đề xuất hợp tác',
    policies: 'Chính sách', siteCol: 'Website', updated: 'Cập nhật', toc: 'Trong trang này', min: 'phút đọc', prev: 'Bài trước', next: 'Bài sau', related: 'Đọc tiếp',
    handbook: 'Sổ tay bảo mật', handbookP: 'Quy trình, lớp lỗi thường gặp và cách sửa, viết thành từng chương để đọc theo thứ tự.', notes: 'Ghi chép của lab', notesP: 'Vì sao chúng tôi làm việc này, và làm như thế nào.',
    team: 'Đội ngũ', teamH: 'Những người làm nên Noosforge', allMembers: 'Tất cả thành viên', worksOn: 'Dự án', major: 'Ngành học', school: 'Trường', classOf: 'Khoá',
    gallery: 'Hình ảnh', process: 'Cách chúng tôi xây', contributors: 'Người tham gia', stack: 'Công nghệ', status: 'Trạng thái', writing: 'Bài viết liên quan',
    statusL: { active: 'Đang phát triển', prototype: 'Bản thử nghiệm', research: 'Nghiên cứu', paused: 'Tạm dừng' } as Record<string, string>,
    names: { privacy: 'Bảo mật thông tin', disclosure: 'Tiếp nhận lỗ hổng', conduct: 'Quy tắc ứng xử', terms: 'Điều khoản sử dụng' },
  },
  en: {
    contactLede: 'Ask a question, propose working together, or report a security problem.',
    kinds: { general: ['General', 'Questions, feedback, a hello.'], partner: ['Partnership', 'Schools, clubs, companies, sponsors.'], security: ['Security report', 'A problem in something we run or publish.'] },
    kindLegend: 'What would you like to talk about?', name: 'Your name', email: 'Email', org: 'Organisation (optional)', message: 'Message', send: 'Send message', trap: 'Leave this field empty',
    secNote: 'Do not include other people’s personal data or a working exploit. A description of the problem is enough; we will ask for more.', secLink: 'Read the disclosure policy',
    privNote: 'We use these details only to reply to you.', privLink: 'Privacy policy',
    sentH: 'We have your message', sentP: 'Thank you. We will reply to the email address you gave.', again: 'Send another message',
    err: { kind: 'Choose one of the options.', name: 'Enter your name (up to 100 characters).', email: 'Enter a valid email address.', org: 'The organisation name is longer than 120 characters.', body: 'Write between 10 and 5,000 characters.', form: 'Not sent yet. Check the fields marked below.', retry: 'Not sent yet. Press send once more.', rate: 'You have sent several messages in a short time. Try again in an hour, or email us.' },
    channels: 'Other channels', applyForm: 'Application form', fb: 'Facebook page', emailUs: 'Email',
    partnerH: 'Work with Noosforge', partnerP: 'We work in the open and are glad to work with places that share the goal.',
    partners: [['Schools and clubs', 'Bring students onto real projects, with review and guidance.'], ['Organisations wanting a security review', 'We assess only with written permission and inside an agreed scope, following our published process.'], ['Mentors and reviewers', 'Experienced people reading pull requests and passing the craft on.'], ['Sponsors and infrastructure', 'Servers, tools or funding for open-source projects.']],
    partnerCta: 'Propose a partnership',
    policies: 'Policies', siteCol: 'Site', updated: 'Updated', toc: 'On this page', min: 'min read', prev: 'Previous', next: 'Next', related: 'Keep reading',
    handbook: 'Security handbook', handbookP: 'Process, common classes of flaw and their fixes, written as chapters to read in order.', notes: 'Lab notes', notesP: 'Why we do this work, and how.',
    team: 'Team', teamH: 'The people who make Noosforge', allMembers: 'All members', worksOn: 'Projects', major: 'Major', school: 'University', classOf: 'Class of',
    gallery: 'Screenshots', process: 'How we build it', contributors: 'Contributors', stack: 'Stack', status: 'Status', writing: 'Related writing',
    statusL: { active: 'Active', prototype: 'Prototype', research: 'Research', paused: 'Paused' } as Record<string, string>,
    names: { privacy: 'Privacy', disclosure: 'Vulnerability disclosure', conduct: 'Code of conduct', terms: 'Terms of use' },
  },
} as const;
/** Strings added with post kinds and the wider pages. */
const K = {
  vi: {
    kind: { article: 'Bài viết', announcement: 'Thông báo', product: 'Sản phẩm mới', solution: 'Giải pháp', member: 'Thành viên', readme: 'README' } as Record<string, string>,
    launches: 'Ra mắt dự án', launchesP: 'Mỗi dự án làm được gì, xem nó chạy, và cách dùng thử.', readmes: 'Từ các dự án', readmesP: 'README của từng dự án trên GitHub. Sửa ở đó thì ở đây tự đổi theo.', onGithub: 'Xem trên GitHub', readmeOf: 'Đọc README',
    tabs: { '': 'Tất cả', article: 'Bài viết', announcement: 'Thông báo', product: 'Sản phẩm', solution: 'Giải pháp', member: 'Thành viên', readme: 'Dự án' } as Record<string, string>,
    menu: 'Menu', close: 'Đóng menu', home: 'Trang chủ',
    news: 'Tin mới', newsH: 'Điều vừa diễn ra ở Noosforge', allNews: 'Tất cả tin', flash: 'Mới', none: 'Chưa có bài nào thuộc loại này.', filter: 'Lọc bài viết',
    author: 'Tác giả', aboutProject: 'Về dự án', stackH: 'Chúng tôi xây bằng', building: 'Đang xây', buildingH: 'Những gì đang được làm', faq: 'Câu hỏi thường gặp', read: 'Đọc', progress: 'Tiến độ đọc', top: 'Lên đầu trang',
    faqs: [['Tôi có cần kinh nghiệm không?', 'Không. Bạn cần tò mò và đủ kiên nhẫn để làm xong một việc nhỏ. Người review sẽ giải thích vì sao, chứ không chỉ nói phải sửa gì.'], ['Làm việc bằng ngôn ngữ nào?', 'Tiếng Việt và tiếng Anh. Code, issue và review dùng ngôn ngữ nào cũng được.'], ['Công việc có công khai không?', 'Có. Mã nguồn, thảo luận và tiến độ nằm trên GitHub, nên phần bạn đóng góp hiện dưới tên của chính bạn.'], ['Tôi đăng ký thế nào?', 'Điền form đăng ký, hoặc đơn giản là mở một pull request ở dự án bạn thích.']],
  },
  en: {
    kind: { article: 'Article', announcement: 'Announcement', product: 'New product', solution: 'Solution', member: 'Member news', readme: 'README' } as Record<string, string>,
    launches: 'Project launches', launchesP: 'What each project does, how it looks in use, and how to try it.', readmes: 'From the projects', readmesP: 'The README of each project on GitHub. A change there shows up here by itself.', onGithub: 'View on GitHub', readmeOf: 'Read the README',
    tabs: { '': 'All', article: 'Articles', announcement: 'Announcements', product: 'Products', solution: 'Solutions', member: 'Members', readme: 'Projects' } as Record<string, string>,
    menu: 'Menu', close: 'Close menu', home: 'Home',
    news: 'News', newsH: 'What is happening at Noosforge', allNews: 'All news', flash: 'New', none: 'Nothing of this kind has been published yet.', filter: 'Filter posts',
    author: 'Author', aboutProject: 'About the project', stackH: 'We build with', building: 'In progress', buildingH: 'What is being built', faq: 'Common questions', read: 'Read', progress: 'Reading progress', top: 'Back to top',
    faqs: [['Do I need experience?', 'No. You need curiosity and the patience to finish one small task. Reviewers explain why, not only what to change.'], ['Which language do you work in?', 'English and Vietnamese. Code, issues and reviews can be in either.'], ['Is the work public?', 'Yes. The code, the discussion and the progress live on GitHub, so what you contribute appears under your own name.'], ['How do I apply?', 'Fill in the application form, or simply open a pull request on a project you like.']],
  },
} as const;
const POLICY_IDS = ['privacy', 'disclosure', 'conduct', 'terms'] as const;
const other = (l: Lang): Lang => (l === 'vi' ? 'en' : 'vi');
/** The field in this language, or in the other one when it is empty. */
const pick = (o: object, f: string, l: Lang) => { const r = o as Record<string, string>; return r[`${f}_${l}`] || r[`${f}_${other(l)}`] || ''; };
const date = (iso: string, l: Lang) => new Intl.DateTimeFormat(l === 'vi' ? 'vi-VN' : 'en-GB', { dateStyle: 'long', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso));
const settings = async (db: D1Database): Promise<Settings> => Object.fromEntries((await db.prepare('SELECT key, value FROM settings').all<{ key: string; value: string }>()).results.map((r) => [r.key, r.value]));
const ASCII_LOGO = "█▄  █ ▄▀▀▀▄ ▄▀▀▀▄ ▄▀▀▀▀ █▀▀▀▀ ▄▀▀▀▄ █▀▀▀▄ ▄▀▀▀▄ █▀▀▀▀\n█ ▀▄█ █   █ █   █ ▀▄▄▄  █▄▄▄  █   █ █▄▄▄▀ █ ▄▄▄ █▄▄▄\n█   █ █   █ █   █     █ █     █   █ █ ▀▄  █   █ █\n▀   ▀  ▀▀▀   ▀▀▀  ▀▀▀▀  ▀      ▀▀▀  ▀   ▀  ▀▀▀  ▀▀▀▀▀";
const ASCII_LOOP = " ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐\n │ 01           │    │ 02           │    │ 03           │    │ 04           │\n │ PICK         │───▶│ BUILD        │───▶│ REVIEW       │───▶│ SHIP         │\n │ a small task │    │ in the open  │    │ learn why    │    │ + tell how   │\n └──────────────┘    └──────────────┘    └──────────────┘    └───────┬──────┘\n         ▲                                                           │\n         └───────────────────── repeat, a little harder ─────────────┘";
const SESSION: [string, string][] = [['cmd', 'git clone github.com/Noosforge-Laboratory/noosync'], ['cmd', 'git switch -c fix/first-task'], ['out', 'picked: one small task, a few sessions'], ['cmd', 'cargo test'], ['ok', 'test result: ok'], ['cmd', 'git push origin fix/first-task'], ['ok', 'pull request opened, review requested'], ['out', 'reviewer: here is why this line matters...'], ['ok', 'merged, shipped to users'], ['cmd', 'echo "what I learned" >> journal.md']];
const PUBLISHED = "p.status='published'";

const app = new Hono<E>();
app.use(async (c, next) => {
  await next();
  const h = c.res.headers;
  if (!h.has('Content-Security-Policy')) h.set('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' https:; base-uri 'none'; form-action 'self'; frame-src https://www.youtube-nocookie.com https://player.vimeo.com; frame-ancestors 'none'");
  h.set('X-Content-Type-Options', 'nosniff'); h.set('Referrer-Policy', 'strict-origin-when-cross-origin'); h.set('Strict-Transport-Security', 'max-age=31536000');
  if (!h.has('Cache-Control')) h.set('Cache-Control', c.res.status === 200 ? 'public, max-age=60' : 'no-store');
});

type PageProps = { l: Lang; path: string; title?: string; desc: string; image?: string; article?: boolean; s?: Settings; children?: Child };
async function Page(c: Context<E>, { l, path, title, desc, image, article, s: given, children }: PageProps) {
  const t = T[l], u = U[l], s = given ?? await settings(c.env.DB), org = `https://github.com/${c.env.GITHUB_ORG}`, base = c.env.PUBLIC_URL, full = title ? `${title} · Noosforge` : 'Noosforge Laboratory';
  const nav = [['/about', t.about], ['/projects', t.projects], ['/posts', t.posts], ['/members', t.members], ['/join', t.join], ['/contact', t.contact]] as const;
  const img = new URL(image || '/img/og.jpg', base).href;
  return c.html(<>{raw('<!doctype html>')}<html lang={l}>
    <head>
      <meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      <title>{full}</title><meta name="description" content={desc} />
      <link rel="canonical" href={`${base}/${l}${path}`} />
      <link rel="alternate" hreflang="vi" href={`${base}/vi${path}`} /><link rel="alternate" hreflang="en" href={`${base}/en${path}`} />
      <link rel="alternate" type="application/rss+xml" title="Noosforge" href={`/${l}/rss.xml`} />
      <meta property="og:title" content={title ?? 'Noosforge Laboratory'} /><meta property="og:description" content={desc} /><meta property="og:type" content={article ? 'article' : 'website'} />
      <meta property="og:image" content={img} /><meta property="og:url" content={`${base}/${l}${path}`} /><meta name="twitter:card" content="summary_large_image" />
      <link rel="icon" href="/favicon.ico" sizes="48x48" /><link rel="icon" type="image/png" sizes="192x192" href="/img/icon-192.png" /><link rel="apple-touch-icon" href="/img/apple-touch-icon.png" /><meta name="theme-color" content="#0a0a0a" /><link rel="stylesheet" href="/assets/fonts.css" /><link rel="stylesheet" href="/assets/site.css" />
      <script src="/assets/site.js"></script>
    </head>
    <body>
      <a class="skip" href="#main">{t.skip}</a>
      <header class="top"><div class="wrap">
        <a class="brand" href={`/${l}`}><span class="logo" aria-hidden="true"></span><span>Noosforge</span></a>
        <nav aria-label={l === 'vi' ? 'Điều hướng chính' : 'Main'}>{nav.map(([h, n]) => <a href={`/${l}${h}`} aria-current={path.startsWith(h) ? 'page' : undefined}>{n}</a>)}</nav>
        <div class="tools">
          <a href={`/${other(l)}${path}`} hreflang={other(l)} lang={other(l)}>{l === 'vi' ? 'English' : 'Tiếng Việt'}</a>
          <button type="button" id="theme" aria-label={t.theme} title={t.theme}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path class="half" d="M12 3.5a8.5 8.5 0 0 1 0 17z" /></svg></button>
          <button type="button" id="menu" class="menu-btn" aria-haspopup="dialog" aria-controls="menu-panel" aria-expanded="false" aria-label={K[l].menu}><span></span><span></span></button>
        </div>
      </div></header>
      {/* Phones: the whole navigation in one full-screen panel. Without JavaScript the links stay in the header. */}
      <dialog id="menu-panel" class="menu" aria-label={K[l].menu}>
        <div class="menu-top"><a class="brand" href={`/${l}`}><span class="logo" aria-hidden="true"></span><span>Noosforge</span></a><button type="button" class="menu-close" aria-label={K[l].close}><span></span><span></span></button></div>
        <nav aria-label={K[l].menu}>{[['', K[l].home] as const, ...nav].map(([h, n], i) => <a href={`/${l}${h}`} aria-current={(h ? path.startsWith(h) : path === '') ? 'page' : undefined}><small>{String(i).padStart(2, '0')}</small>{n}</a>)}</nav>
        <div class="menu-foot"><a class="lang" href={`/${other(l)}${path}`} hreflang={other(l)} lang={other(l)}>{l === 'vi' ? 'English' : 'Tiếng Việt'}</a>
          <p>{s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}<a href={org}>GitHub</a>{s.facebook_url && <a href={s.facebook_url} rel="noopener">Facebook</a>}</p></div>
      </dialog>
      <main id="main">{children}</main>
      <footer><div class="wrap cols">
        <div class="about"><pre class="ascii logo-art" aria-hidden="true">{ASCII_LOGO}</pre><p>{pick(s, 'motto', l)}</p></div>
        <nav aria-label={u.siteCol}><h2>{u.siteCol}</h2>{nav.map(([h, n]) => <a href={`/${l}${h}`}>{n}</a>)}</nav>
        <nav aria-label={u.policies}><h2>{u.policies}</h2>{POLICY_IDS.map((id) => <a href={`/${l}/${id}`}>{u.names[id]}</a>)}<a href="/.well-known/security.txt">security.txt</a></nav>
        <nav aria-label={t.contact}><h2>{t.contact}</h2>{s.email && <a href={`mailto:${s.email}`}>{s.email}</a>}<a href={org}>GitHub</a>{s.facebook_url && <a href={s.facebook_url} rel="noopener">Facebook</a>}<a href={`/${l}/rss.xml`}>RSS</a></nav>
      </div><div class="wrap legal"><span>© {new Date().getUTCFullYear()} Noosforge Laboratory</span><span>{pick(s, 'location', l)}</span></div></footer>
    </body></html></>);
}

/** Pictures of this site whose name ends in -vi or -en exist in both languages: show the one of the page. */
const inLang = (src: string, l: Lang) => src.replace(/^(\/img\/(?:projects|posts)\/[a-z0-9-]+)-(?:vi|en)\.webp$/, `$1-${l}.webp`);
const ProjectItem = ({ p, l, lead }: { p: Project; l: Lang; lead?: boolean }) => {
  const href = `/${l}/projects/${p.id}`;
  return <article class={lead ? 'project lead reveal' : 'project reveal'}>
    {p.image && <span class="shot"><img src={inLang(p.image, l)} alt={`${T[l].shot} ${p.name}`} loading={lead ? 'eager' : 'lazy'} width="1280" height="800" /></span>}
    <div>{U[l].statusL[p.status] && <span class={`state ${p.status}`}>{U[l].statusL[p.status]}</span>}<h3><a href={href}>{p.name}</a></h3><p>{pick(p, 'summary', l)}</p>{p.stack && <ul class="chips">{p.stack.split(',').slice(0, 4).map((x) => <li>{x.trim()}</li>)}</ul>}
      <p class="links">{p.repo ? <a href={p.repo}>{T[l].source}</a> : <span>{T[l].priv}</span>}{p.site && <a href={p.site}>{T[l].visit}</a>}</p></div>
  </article>;
};
type Listed = Omit<Post, 'kind'> & { kind: Post['kind'] | 'readme'; len_vi: number; len_en: number };
const tagsOf = (p: Pick<Post, 'tags'>): string[] => { try { const v: unknown = JSON.parse(p.tags); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } };
const minutes = (p: Listed, l: Lang) => Math.max(1, Math.round((p[`len_${l}`] || p[`len_${other(l)}`]) / 1000));
/** The picture of a post: its own, or the first one of the project it is about. */
const coverOf = (p: Pick<Listed, 'id' | 'cover' | 'kind' | 'project_id'>, l: Lang) => {
  const of = p.kind === 'product' ? p.project_id : p.kind === 'readme' ? p.id : '';
  return inLang(p.cover, l) || (hasDemo(of) ? demoStill(of, l) : '');
};
const PostRow = ({ p, l }: { p: Listed; l: Lang }) => <li class="reveal">{coverOf(p, l) && <span class="shot"><img src={coverOf(p, l)} alt="" loading="lazy" width="1200" height="600" /></span>}<time datetime={p.published_at!}>{p.kind !== 'article' && <b>{K[l].kind[p.kind]} · </b>}{date(p.published_at!, l)} · {minutes(p, l)} {U[l].min}</time><h3><a href={`/${l}/posts/${p.slug}`}>{pick(p, 'title', l)}</a></h3><p>{pick(p, 'excerpt', l)}</p></li>;
const initials = (n: string) => { const w = n.trim().split(/\s+/); return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1]![0] : '')).toUpperCase(); };
/** The GitHub account: the synced login, or the one typed by hand. */
const gh = (m: Member) => m.login || m.github;
const Face = ({ m, size = 96 }: { m: Member; size?: number }) => { const src = m.photo || m.avatar || (m.github ? `https://github.com/${m.github}.png?size=240` : ''); return src ? <img class="face" src={src} alt="" width={size} height={size} loading="lazy" /> : <span class="face" aria-hidden="true">{initials(m.name || m.login)}</span>; };
const anchor = (m: Member) => `m-${String(m.github_id).replace('-', 'n')}`;
const MemberCard = ({ m, l, role }: { m: Member; l: Lang; role?: string }) => <li class="reveal"><a href={`/${l}/members#${anchor(m)}`}><Face m={m} size={72} /><span><b>{m.name || m.login}</b>{(role || pick(m, 'role', l)) && <small>{role || pick(m, 'role', l)}</small>}</span></a></li>;
const people = async (c: Context<E>) => (await c.env.DB.prepare('SELECT * FROM members WHERE visible=1 AND in_org=1 ORDER BY position, name').all<Member>()).results;
const projects = async (c: Context<E>) => (await c.env.DB.prepare('SELECT * FROM projects WHERE visible=1 ORDER BY position, name').all<Project>()).results;
/** A repository that nobody has written a project page for yet. Its README stands in for one. */
/** A public repository that has no project page yet stands among the projects all the same, and opens its README. */
const ReadmeItem = ({ p, l, org }: { p: Listed; l: Lang; org: string }) => <article class="project reveal">
  {coverOf(p, l) && <span class="shot"><img src={coverOf(p, l)} alt="" loading="lazy" width="1280" height="800" /></span>}
  <div><h3><a href={`/${l}/posts/${p.slug}`}>{pick(p, 'title', l)}</a></h3><p>{pick(p, 'excerpt', l)}</p><p class="links"><a href={`https://github.com/${org}/${p.id}`}>{T[l].source}</a></p></div>
</article>;
const alone = (p: Listed) => p.kind === 'readme' && !p.project_id;
// Lists never load the article text, only its length for the reading time.
const LIST = 'p.id, p.slug, p.title_vi, p.title_en, p.excerpt_vi, p.excerpt_en, p.cover, p.tags, p.published_at, p.updated_at, p.kind, p.project_id, p.pinned, length(p.body_vi) AS len_vi, length(p.body_en) AS len_en';
const PROJECT_OF = "COALESCE((SELECT x.id FROM projects x WHERE x.visible=1 AND lower(x.repo)=lower('https://github.com/' || ? || '/' || r.repo)), '') AS project_id";
/** Posts written here and READMEs copied from GitHub, newest first. */
const posts = async (c: Context<E>, n: number): Promise<Listed[]> => {
  const [a, b] = await c.env.DB.batch<Listed>([
    c.env.DB.prepare(`SELECT ${LIST} FROM posts p WHERE ${PUBLISHED} ORDER BY p.published_at DESC LIMIT ?`).bind(n),
    c.env.DB.prepare(`SELECT r.repo AS id, 'readme/' || r.repo AS slug, r.title_vi, r.title_en, r.excerpt_vi, r.excerpt_en, COALESCE((SELECT x.image FROM projects x WHERE x.visible=1 AND x.id=r.repo), '') AS cover, '[]' AS tags, r.updated_at AS published_at, r.updated_at, 'readme' AS kind, ${PROJECT_OF}, 0 AS pinned, r.len_vi, r.len_en FROM readmes r ORDER BY r.updated_at DESC LIMIT ?`).bind(c.env.GITHUB_ORG, n),
  ]);
  return [...a!.results, ...b!.results].sort((x, y) => (x.published_at! < y.published_at! ? 1 : -1)).slice(0, n);
};

app.get('/', (c) => c.redirect('/en'));
app.get('/media/:id', serveMedia);
app.get('/readme-files/:repo/:path{.+}', (c) => serveReadmeFile(c.env.GITHUB_ORG, c.req.param('repo'), c.req.param('path')));
app.get('/.well-known/security.txt', async (c) => {
  const s = await settings(c.env.DB), b = c.env.PUBLIC_URL, expires = new Date(Math.floor(Date.now() / 864e5) * 864e5 + 180 * 864e5).toISOString();
  return c.text([...(s.email ? [`Contact: mailto:${s.email}`] : []), `Contact: ${b}/en/contact?kind=security`, `Expires: ${expires}`, 'Preferred-Languages: en, vi', `Policy: ${b}/en/disclosure`, `Canonical: ${b}/.well-known/security.txt`, ''].join('\n'));
});
app.get('/robots.txt', (c) => c.text(`User-agent: *\nAllow: /\nSitemap: ${c.env.PUBLIC_URL}/sitemap.xml\n`));
app.get('/sitemap.xml', async (c) => {
  const ps = await posts(c, 1000), pr = await projects(c), paths = ['', '/about', '/projects', '/posts', '/members', '/join', '/contact', ...POLICY_IDS.map((p) => `/${p}`), ...pr.map((p) => `/projects/${p.id}`), ...ps.map((p) => `/posts/${p.slug}`)];
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.flatMap((p) => ['vi', 'en'].map((l) => `<url><loc>${c.env.PUBLIC_URL}/${l}${p}</loc></url>`)).join('')}</urlset>`, 200, { 'Content-Type': 'application/xml; charset=utf-8' });
});

const site = new Hono<E>();
const lang = (c: Context<E>) => c.req.param('lang') as Lang;
site.get('/', async (c) => {
  const l = lang(c), t = T[l], [s, pr, all, team] = await Promise.all([settings(c.env.DB), projects(c), posts(c, 200), people(c)]), k = K[l], u = U[l], news = all.filter((p) => p.kind !== 'article' && p.kind !== 'readme'), po = [...all.filter((p) => p.kind === 'article'), ...all.filter((p) => p.kind === 'readme')].slice(0, 3), flash = news.find((p) => p.pinned) ?? news[0];
  const stack = [...new Set(pr.flatMap((p) => p.stack.split(',').map((x) => x.trim()).filter(Boolean)))];
  return Page(c, { l, path: '', s, desc: pick(s, 'intro', l), children: <>
    <section class="hero"><canvas class="rain" aria-hidden="true"></canvas><div class="grid" aria-hidden="true"></div><div class="glow" aria-hidden="true"></div><div class="scan" aria-hidden="true"></div><div class="mark" aria-hidden="true"></div><div class="wrap">
      <p class="tabs"><a href="#main">index.page</a><a href="#principles">principles.section</a><a href="#work">work.section</a>{po.length > 0 && <a href="#journal">journal.section</a>}<a href="#loop">loop.section</a>{team.length > 0 && <a href="#team">team.section</a>}<a href="#join">join.section</a><span id="clock" aria-hidden="true"></span></p>
      {flash && <a class="flash" href={`/${l}/posts/${flash.slug}`}><b>{k.kind[flash.kind]}</b><span>{pick(flash, 'title', l)}</span><i aria-hidden="true">→</i></a>}
      <div class="inner">
        <h1>{pick(s, 'motto', l)}</h1><p class="lead">{pick(s, 'intro', l)}</p>
        <p class="actions"><a class="button" href={`/${l}/projects`}>{t.seeProjects}</a><a class="button ghost" href={`/${l}/about`}>{t.about}</a></p>
      </div>
      <div class="console"><p class="bar"><span>noosforge.status</span><span>{t.lab}</span></p><dl>
        <div><dt>{t.projects}</dt><dd><b>{String(pr.length + all.filter(alone).length).padStart(2, '0')}</b></dd></div>
        <div><dt>{t.posts}</dt><dd><b>{String(all.length).padStart(2, '0')}</b></dd></div>
        <div><dt>{l === 'vi' ? 'Mã nguồn' : 'Source'}</dt><dd>{l === 'vi' ? 'Mở' : 'Open'}</dd></div>
        <div><dt>{team.length ? t.members : l === 'vi' ? 'Ngôn ngữ' : 'Languages'}</dt><dd>{team.length ? <b>{String(team.length).padStart(2, '0')}</b> : 'VI / EN'}</dd></div>
      </dl>
      <div class="term" aria-hidden="true"><p class="bar"><span>session.demo</span><span>{l === 'vi' ? 'minh hoạ' : 'illustration'}</span></p><pre id="term">{SESSION.map(([k, v]) => <span class={k}>{v}{'\n'}</span>)}</pre></div>
      </div>
    </div></section>
    {stack.length > 3 && <div class="ticker" aria-label={k.stackH}><p aria-hidden="true">{[0, 1].map(() => stack.map((x) => <span>{x}</span>))}</p><ul>{stack.map((x) => <li>{x}</li>)}</ul></div>}
    {news.length > 0 && <section class="band" id="news"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{k.news}</p><h2>{k.newsH}</h2></div><a class="more" href={`/${l}/posts`}>{k.allNews}</a></div>
      <ol class="news">{news.slice(0, 4).map((p) => <NewsRow p={p} l={l} />)}</ol>
    </div></section>}
    <section class="band" id="principles"><div class="wrap"><p class="statement reveal">{t.statement[0]} <em>{t.statement[1]}</em></p><ul class="pillars">{t.pillars.map(([h, p]) => <li class="reveal"><h3>{h}</h3><p>{p}</p></li>)}</ul></div></section>
    <section class="band" id="loop"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{t.howH}</p><h2>{l === 'vi' ? 'Một vòng làm việc' : 'One working loop'}</h2></div><a class="more" href={`/${l}/about`}>{t.about}</a></div>
      <Loop l={l} />
    </div></section>
    <section class="band" id="work"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{t.work}</p><h2>{t.projects}</h2></div><a class="more" href={`/${l}/projects`}>{t.allProjects}</a></div>
      <div class="projects">{pr.slice(0, 3).map((p, i) => <ProjectItem p={p} l={l} lead={i === 0} />)}</div>
    </div></section>
    {po.length > 0 && <section class="band" id="journal"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{t.journal}</p><h2>{t.latest}</h2></div><a class="more" href={`/${l}/posts`}>{t.allPosts}</a></div>
      <ol class="posts">{po.map((p) => <PostRow p={p} l={l} />)}</ol>
    </div></section>}
    {team.length > 0 && <section class="band" id="team"><div class="wrap">
      <div class="section-head reveal"><div><p class="eyebrow">{u.team}</p><h2>{u.teamH}</h2></div><a class="more" href={`/${l}/members`}>{u.allMembers}</a></div>
      <ul class="team">{team.slice(0, 8).map((m) => <li class="reveal"><a href={`/${l}/members#${anchor(m)}`}><Face m={m} size={72} /><span><b>{m.name || m.login}</b>{pick(m, 'role', l) && <small>{pick(m, 'role', l)}</small>}</span></a></li>)}</ul>
    </div></section>}
    <section class="band cta" id="join"><div class="wrap reveal">
      <pre aria-hidden="true">{'def join(self):\n    pick("a small task")\n    build(in_the_open=True)'}</pre><pre aria-hidden="true">{'while learning:\n    ship()\n    share("what you learned")'}</pre>
      <p class="eyebrow">{t.join}</p><h2>{t.ctaH}</h2>
      <p class="actions"><a class="button" href={`/${l}/join`}>{t.joinUs}</a></p>
    </div></section>
  </> });
});
const Head = ({ h, p, at }: { h: string; p: string; at?: string }) => <div class="head"><div class="wrap">{at && <p class="crumb" aria-hidden="true"><span>noosforge</span>{at.split('/').map((x) => <span>{x}</span>)}</p>}<h1>{h}</h1><p>{p}</p></div></div>;
const Loop = ({ l }: { l: Lang }) => <pre class="ascii loop reveal" role="img" aria-label={T[l].howSteps.map(([h]) => h).join(' → ')}>{ASCII_LOOP.split('\n').map((x) => x.padEnd(80)).join('\n')}</pre>;
site.get('/about', async (c) => {
  const l = lang(c), t = T[l], u = U[l], k = K[l], [pr, team] = await Promise.all([projects(c), people(c)]);
  return Page(c, { l, path: '/about', title: t.about, desc: t.aboutLede, children: <>
    <Head h={t.about} p={t.aboutLede} at="about" />
    <section class="band"><div class="wrap"><p class="statement reveal">{t.statement[0]} <em>{t.statement[1]}</em></p>
      <div class="blocks">{t.aboutBody.map(([h, p], i) => <div class="reveal"><span class="n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><h2>{h}</h2><p>{p}</p></div>)}</div></div></section>
    <section class="band"><div class="wrap"><div class="section-head reveal"><div><p class="eyebrow">loop.section</p><h2>{t.howH}</h2></div></div>
      <Loop l={l} /><ol class="steps four">{t.howSteps.map(([h, p]) => <li class="reveal"><h3>{h}</h3><p>{p}</p></li>)}</ol></div></section>
    <section class="band"><div class="wrap"><div class="section-head reveal"><div><p class="eyebrow">values.section</p><h2>{t.valuesH}</h2></div></div>
      <ul class="pillars four">{t.valuesList.map(([h, p]) => <li class="reveal"><h3>{h}</h3><p>{p}</p></li>)}</ul></div></section>
    {pr.length > 0 && <section class="band"><div class="wrap"><div class="section-head reveal"><div><p class="eyebrow">{k.building}</p><h2>{k.buildingH}</h2></div><a class="more" href={`/${l}/projects`}>{t.allProjects}</a></div>
      <ol class="news">{pr.map((p) => <li class="reveal"><span class="when">{u.statusL[p.status] ? <span class={`state ${p.status}`}>{u.statusL[p.status]}</span> : <span class="kind">{t.projects}</span>}</span><div><h3><a href={`/${l}/projects/${p.id}`}>{p.name}</a></h3><p>{pick(p, 'summary', l)}</p></div><span class="go" aria-hidden="true">→</span></li>)}</ol></div></section>}
    {team.length > 0 && <section class="band"><div class="wrap"><div class="section-head reveal"><div><p class="eyebrow">{u.team}</p><h2>{u.teamH}</h2></div><a class="more" href={`/${l}/members`}>{u.allMembers}</a></div>
      <ul class="team">{team.slice(0, 8).map((m) => <MemberCard m={m} l={l} />)}</ul></div></section>}
    <section class="band cta"><div class="wrap reveal"><p class="eyebrow">{t.join}</p><h2>{t.ctaH}</h2><p class="actions"><a class="button" href={`/${l}/join`}>{t.joinUs}</a></p></div></section>
  </> });
});
site.get('/projects', async (c) => { const l = lang(c), t = T[l], k = K[l], [pr, all] = await Promise.all([projects(c), posts(c, 200)]), rest = all.filter(alone); return Page(c, { l, path: '/projects', title: t.projects, desc: t.projDesc, children: <><Head h={t.projects} p={t.projDesc} at="projects" /><section class="wrap"><div class="projects">{pr.map((p, i) => <ProjectItem p={p} l={l} lead={i === 0} />)}{rest.map((p) => <ReadmeItem p={p} l={l} org={c.env.GITHUB_ORG} />)}</div></section>
  </> }); });
const Doc = ({ toc, html, l, hl }: { toc: TocItem[]; html: string; l: Lang; hl: Lang }) => <div class={toc.length > 1 ? 'doc-grid' : 'doc-grid solo'}>
  {toc.length > 1 && <nav class="toc" aria-label={U[l].toc}><details open><summary>{U[l].toc}<small>{String(toc.filter((t) => t.depth === 2).length).padStart(2, '0')}</small></summary><ol>{toc.map((t) => <li class={`d${t.depth}`}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol></details></nav>}
  <div class="prose numbered" lang={hl}>{raw(html)}</div></div>;
const shotsOf = (p: Project): string[] => { try { const v: unknown = JSON.parse(p.gallery); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && safeUrl(x, true) === x) : []; } catch { return []; } };
site.get('/projects/:id', async (c) => {
  const l = lang(c), t = T[l], u = U[l], db = c.env.DB, id = c.req.param('id');
  const p = await db.prepare('SELECT * FROM projects WHERE id=? AND visible=1').bind(id).first<Project>();
  if (!p) return c.notFound();
  const [who, rel, readme] = await Promise.all([
    db.prepare('SELECT m.*, pm.role_vi AS prole_vi, pm.role_en AS prole_en FROM project_members pm JOIN members m ON m.github_id=pm.member_id WHERE pm.project_id=? AND m.visible=1 AND m.in_org=1 ORDER BY pm.position, m.name').bind(id).all<Member>(),
    db.prepare(`SELECT ${LIST} FROM posts p WHERE ${PUBLISHED} AND (p.project_id=? OR EXISTS (SELECT 1 FROM json_each(p.tags) WHERE lower(value)=?)) ORDER BY p.published_at DESC LIMIT 4`).bind(id, id).all<Listed>(),
    db.prepare("SELECT repo FROM readmes WHERE lower('https://github.com/' || ? || '/' || repo)=lower(?)").bind(c.env.GITHUB_ORG, p.repo).first<{ repo: string }>(),
  ]);
  const embed = p.video ? videoEmbed(p.video) : null, body = pick(p, 'body', l), proc = pick(p, 'process', l);
  const stack = p.stack.split(',').map((x) => x.trim()).filter(Boolean), demo = hasDemo(p.id), shots = [...new Set([...((embed || demo) && p.image ? [p.image] : []), ...shotsOf(p)].map((x) => inLang(x, l)))];
  return Page(c, { l, path: `/projects/${p.id}`, title: p.name, desc: pick(p, 'summary', l), image: inLang(p.image, l) || undefined, children: <>
    <Head h={p.name} p={pick(p, 'summary', l)} at={`projects/${p.id}`} />
    <section class="wrap project-detail">
      <p class="actions"><a class="back" href={`/${l}/projects`}>{t.allProjects}</a>{readme && <a class="button ghost" href={`/${l}/posts/readme/${readme.repo}`}>{K[l].readmeOf}</a>}{p.repo && <a class="button ghost" href={p.repo}>{t.source}</a>}{p.site && <a class="button" href={p.site}>{t.visit}</a>}</p>
      {(u.statusL[p.status] || stack.length > 0) && <dl class="facts reveal">
        {u.statusL[p.status] && <div><dt>{u.status}</dt><dd><span class={`state ${p.status}`}>{u.statusL[p.status]}</span></dd></div>}
        {stack.length > 0 && <div><dt>{u.stack}</dt><dd><ul class="chips">{stack.map((x) => <li>{x}</li>)}</ul></dd></div>}
      </dl>}
      {embed
        ? <div class="embed reveal"><iframe src={embed} title={`${t.demo} — ${p.name}`} loading="lazy" allow="fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div>
        : demo ? raw(demoFigure(p.id, l, p.name)) : p.image && <a class="cover zoom reveal" href={inLang(p.image, l)}><img src={inLang(p.image, l)} alt={`${t.shot} ${p.name}`} width="1280" height="800" /></a>}
      {body && <section class="part reveal"><h2>{t.overview}</h2><div class="prose" lang={l}>{raw(renderMarkdown(body))}</div></section>}
      {shots.length > 0 && <section class="part reveal"><h2>{u.gallery}</h2><ul class="gallery">{shots.map((src, i) => <li><a class="zoom" href={src}><img src={src} alt={`${t.shot} ${p.name} ${i + 1}`} loading="lazy" /></a></li>)}</ul></section>}
      {proc && <section class="part reveal"><h2>{u.process}</h2><div class="prose" lang={l}>{raw(renderMarkdown(proc))}</div></section>}
      {who.results.length > 0 && <section class="part"><h2>{u.contributors}</h2><ul class="team">{who.results.map((m) => <MemberCard m={m} l={l} role={pick(m, 'prole', l)} />)}</ul></section>}
      {rel.results.length > 0 && <section class="part"><h2>{u.writing}</h2><ol class="posts">{rel.results.map((x) => <PostRow p={x} l={l} />)}</ol></section>}
    </section>
  </> });
});
const Kind = ({ p, l }: { p: Pick<Listed, 'kind'>; l: Lang }) => (p.kind && p.kind !== 'article' ? <span class={`kind ${p.kind}`}>{K[l].kind[p.kind]}</span> : <></>);
const NewsRow = ({ p, l }: { p: Listed; l: Lang }) => <li class="reveal"><span class="when"><Kind p={p} l={l} /><time datetime={p.published_at!}>{date(p.published_at!, l)}</time></span><div><h3><a href={`/${l}/posts/${p.slug}`}>{pick(p, 'title', l)}</a></h3><p>{pick(p, 'excerpt', l)}</p></div><span class="go" aria-hidden="true">→</span></li>;
site.get('/posts', async (c) => {
  const l = lang(c), t = T[l], u = U[l], k = K[l], po = await posts(c, 200), q = c.req.query('kind') ?? '', ALL = [...POST_KINDS, 'readme'] as const, want = (ALL as readonly string[]).includes(q) ? q : '';
  const articles = po.filter((p) => p.kind === 'article'), news = po.filter((p) => !['article', 'readme', 'product'].includes(p.kind)), products = po.filter((p) => p.kind === 'product'), readmes = po.filter((p) => p.kind === 'readme'), shown = want ? po.filter((p) => p.kind === want) : po;
  // The handbook reads oldest first, like chapters; notes stay newest first.
  const book = articles.filter((p) => tagsOf(p).includes('security')).reverse(), notes = articles.filter((p) => !tagsOf(p).includes('security'));
  const kinds = ['', ...ALL.filter((x) => po.some((p) => p.kind === x))];
  return Page(c, { l, path: '/posts', title: want ? k.tabs[want] : t.posts, desc: t.postDesc, children: <><Head h={t.posts} p={t.postDesc} at="posts" />
    {kinds.length > 2 && <nav class="wrap filters" aria-label={k.filter}>{kinds.map((x) => <a href={`/${l}/posts${x ? `?kind=${x}` : ''}`} aria-current={x === want ? 'page' : undefined}>{k.tabs[x]}<small>{String(x ? po.filter((p) => p.kind === x).length : po.length).padStart(2, '0')}</small></a>)}</nav>}
    {!shown.length && <section class="wrap"><p class="empty">{po.length ? k.none : t.noPosts}</p></section>}
    {!want && news.length > 0 && <section class="wrap"><div class="section-head"><div><p class="eyebrow">{String(news.length).padStart(2, '0')} · news.index</p><h2>{k.news}</h2><p class="sub">{k.newsH}</p></div></div><ol class="news">{news.slice(0, 6).map((p) => <NewsRow p={p} l={l} />)}</ol></section>}
    {(!want || want === 'product') && products.length > 0 && <section class="wrap"><div class="section-head"><div><p class="eyebrow">{String(products.length).padStart(2, '0')} · launch.index</p><h2>{k.launches}</h2><p class="sub">{k.launchesP}</p></div></div>
      <ol class="posts">{products.map((p) => <PostRow p={p} l={l} />)}</ol></section>}
    {want && !['article', 'readme', 'product'].includes(want) && shown.length > 0 && <section class="wrap"><ol class="news">{shown.map((p) => <NewsRow p={p} l={l} />)}</ol></section>}
    {(!want || want === 'article') && book.length > 0 && <section class="wrap"><div class="section-head"><div><p class="eyebrow">{String(book.length).padStart(2, '0')} · handbook.index</p><h2>{u.handbook}</h2><p class="sub">{u.handbookP}</p></div></div>
      <ol class="chapters">{book.map((p, i) => <li class="reveal"><span class="n" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span><div><h3><a href={`/${l}/posts/${p.slug}`}>{pick(p, 'title', l)}</a></h3><p>{pick(p, 'excerpt', l)}</p></div><span class="t">{minutes(p, l)} {u.min}</span></li>)}</ol></section>}
    {(!want || want === 'article') && notes.length > 0 && <section class="wrap"><div class="section-head"><div><p class="eyebrow">{String(notes.length).padStart(2, '0')} · notes.index</p><h2>{u.notes}</h2><p class="sub">{u.notesP}</p></div></div>
      <ol class="posts">{notes.map((p) => <PostRow p={p} l={l} />)}</ol></section>}
    {(!want || want === 'readme') && readmes.length > 0 && <section class="wrap"><div class="section-head"><div><p class="eyebrow">{String(readmes.length).padStart(2, '0')} · readme.index</p><h2>{k.readmes}</h2><p class="sub">{k.readmesP}</p></div></div>
      <ol class="posts">{readmes.map((p) => <PostRow p={p} l={l} />)}</ol></section>}
  </> });
});
site.get('/posts/readme/:repo', async (c) => {
  const l = lang(c), t = T[l], u = U[l], k = K[l], org = c.env.GITHUB_ORG, db = c.env.DB;
  const [p, all] = await Promise.all([db.prepare(`SELECT r.*, ${PROJECT_OF} FROM readmes r WHERE r.repo=?`).bind(org, c.req.param('repo')).first<Readme>(), posts(c, 200)]);
  if (!p) return c.notFound();
  const own = p[`body_${l}`] !== '', hl = own ? l : other(l), { html, toc } = await readmePage(db, org, p, hl);
  const proj = p.project_id ? await db.prepare('SELECT id, name FROM projects WHERE id=?').bind(p.project_id).first<{ id: string; name: string }>() : null;
  const same = all.filter((x) => x.kind === 'readme'), i = same.findIndex((x) => x.id === p.repo), newer = i > 0 ? same[i - 1] : undefined, older = i >= 0 ? same[i + 1] : undefined;
  return Page(c, { l, path: `/posts/readme/${p.repo}`, title: pick(p, 'title', l), desc: pick(p, 'excerpt', l), article: true, children: <article class="wrap doc readme">
    <header class="doc-head"><p class="eyebrow">{k.kind.readme} / {p.repo}</p><h1>{pick(p, 'title', l)}</h1>{pick(p, 'excerpt', l) && <p class="lede">{pick(p, 'excerpt', l)}</p>}
      <p class="meta"><span>{u.updated} <time datetime={p.updated_at}>{date(p.updated_at, l)}</time></span><span>{Math.max(1, Math.round(p[`len_${hl}`] / 1000))} {u.min}</span></p>
      <p class="actions"><a class="button" href={`https://github.com/${org}/${p.repo}`}>{k.onGithub}</a>{p.site && <a class="button ghost" href={p.site}>{t.visit}</a>}</p></header>
    {!own && <p class="note">{t.only}</p>}
    {hasDemo(p.repo) && raw(demoFigure(p.repo, l, pick(p, 'title', l)))}
    <Doc toc={toc} html={html} l={l} hl={hl} />
    {proj && <aside class="byline"><a class="person" href={`/${l}/projects/${proj.id}`}><span class="face" aria-hidden="true">{initials(proj.name)}</span><span><small>{k.aboutProject}</small><b>{proj.name}</b></span></a></aside>}
    {(older || newer) && <nav class="pager" aria-label={`${u.prev} / ${u.next}`}>{older ? <a rel="prev" href={`/${l}/posts/${older.slug}`}><small>{u.prev}</small>{pick(older, 'title', l)}</a> : <span></span>}{newer && <a rel="next" href={`/${l}/posts/${newer.slug}`}><small>{u.next}</small>{pick(newer, 'title', l)}</a>}</nav>}
  </article> });
});
site.get('/posts/:slug', async (c) => {
  const l = lang(c), t = T[l], u = U[l], k = K[l], db = c.env.DB;
  const [p, all] = await Promise.all([db.prepare(`SELECT p.*, u.name AS author FROM posts p JOIN users u ON u.id=p.author_id WHERE p.slug=? AND ${PUBLISHED}`).bind(c.req.param('slug')).first<Post>(), posts(c, 200)]);
  if (!p) return c.notFound();
  const [who, proj] = await Promise.all([
    db.prepare('SELECT * FROM members WHERE github_id=? AND visible=1 AND in_org=1').bind(p.author_id).first<Member>(),
    p.project_id ? db.prepare('SELECT id, name FROM projects WHERE id=? AND visible=1').bind(p.project_id).first<{ id: string; name: string }>() : null,
  ]);
  const own = l === 'vi' ? p.body_vi : p.body_en, src = pick(p, 'body', l), tags = tagsOf(p), { html, toc } = renderDoc(src);
  // Previous and next stay inside the same kind of post, so the handbook reads as one sequence.
  const same = all.filter((x) => x.kind === p.kind), i = same.findIndex((x) => x.slug === p.slug), newer = i > 0 ? same[i - 1] : undefined, older = i >= 0 ? same[i + 1] : undefined;
  const near = all.filter((x) => x.slug !== p.slug).map((x) => [x, tagsOf(x).filter((g) => tags.includes(g)).length + (p.project_id && x.project_id === p.project_id ? 2 : 0)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const changed = p.updated_at.slice(0, 10) > p.published_at!.slice(0, 10), name = who?.name || p.author;
  return Page(c, { l, path: `/posts/${p.slug}`, title: pick(p, 'title', l), desc: pick(p, 'excerpt', l), image: coverOf(p, l), article: true, children: <article class="wrap doc">
    <header class="doc-head"><p class="eyebrow">{[k.kind[p.kind] ?? k.kind.article, ...tags].join(' / ')}</p><h1>{pick(p, 'title', l)}</h1>{pick(p, 'excerpt', l) && <p class="lede">{pick(p, 'excerpt', l)}</p>}
      <p class="meta"><span>{t.by} {name}</span><time datetime={p.published_at!}>{date(p.published_at!, l)}</time><span>{Math.max(1, Math.round(src.length / 1000))} {u.min}</span>{changed && <span>{u.updated} <time datetime={p.updated_at}>{date(p.updated_at, l)}</time></span>}</p></header>
    {p.kind === 'product' && hasDemo(p.project_id) ? raw(demoFigure(p.project_id, l, proj?.name ?? pick(p, 'title', l))) : p.cover && <img class="cover" src={inLang(p.cover, l)} alt="" />}{!own && <p class="note">{t.only}</p>}
    <Doc toc={toc} html={html} l={l} hl={own ? l : other(l)} />
    {(who || proj) && <aside class="byline">
      {who && <a class="person" href={`/${l}/members#${anchor(who)}`}><Face m={who} size={72} /><span><small>{k.author}</small><b>{name}</b>{pick(who, 'role', l) && <em>{pick(who, 'role', l)}</em>}</span></a>}
      {proj && <a class="person" href={`/${l}/projects/${proj.id}`}><span class="face" aria-hidden="true">{initials(proj.name)}</span><span><small>{k.aboutProject}</small><b>{proj.name}</b></span></a>}
    </aside>}
    {(older || newer) && <nav class="pager" aria-label={`${u.prev} / ${u.next}`}>{older ? <a rel="prev" href={`/${l}/posts/${older.slug}`}><small>{u.prev}</small>{pick(older, 'title', l)}</a> : <span></span>}{newer && <a rel="next" href={`/${l}/posts/${newer.slug}`}><small>{u.next}</small>{pick(newer, 'title', l)}</a>}</nav>}
    {near.length > 0 && <section class="part"><h2>{u.related}</h2><ol class="posts">{near.map(([x]) => <PostRow p={x} l={l} />)}</ol></section>}
  </article> });
});
const host = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
site.get('/members', async (c) => {
  const l = lang(c), t = T[l], u = U[l];
  const [m, on] = await Promise.all([people(c), c.env.DB.prepare('SELECT pm.member_id, p.id, p.name FROM project_members pm JOIN projects p ON p.id=pm.project_id WHERE p.visible=1 ORDER BY p.position, p.name').all<{ member_id: number; id: string; name: string }>()]);
  return Page(c, { l, path: '/members', title: t.members, desc: t.memDesc, children: <><Head h={t.members} p={t.memDesc} at="members" /><section class="wrap">{m.length ? <ul class="people">{m.map((x) => {
    const mine = on.results.filter((r) => r.member_id === x.github_id);
    return <li id={anchor(x)} class="reveal"><Face m={x} size={120} /><div><h2>{x.name || x.login}</h2>{pick(x, 'role', l) && <p class="role">{pick(x, 'role', l)}</p>}{pick(x, 'focus', l) && <p class="focus">{pick(x, 'focus', l)}</p>}{pick(x, 'bio', l) && <p>{pick(x, 'bio', l)}</p>}
      {(pick(x, 'major', l) || pick(x, 'school', l) || x.class_of) && <dl class="study">{pick(x, 'major', l) && <div><dt>{u.major}</dt><dd>{pick(x, 'major', l)}</dd></div>}{pick(x, 'school', l) && <div><dt>{u.school}</dt><dd>{pick(x, 'school', l)}</dd></div>}{x.class_of && <div><dt>{u.classOf}</dt><dd>{x.class_of}</dd></div>}</dl>}
      {mine.length > 0 && <p class="on"><span>{u.worksOn}</span>{mine.map((r) => <a href={`/${l}/projects/${r.id}`}>{r.name}</a>)}</p>}
      <p class="links">{gh(x) && <a href={`https://github.com/${gh(x)}`} rel="noopener">GitHub</a>}{x.website && <a href={x.website} rel="noopener">{host(x.website)}</a>}{x.email && <a href={`mailto:${x.email}`}>{x.email}</a>}{x.linkedin && <a href={x.linkedin} rel="noopener">LinkedIn</a>}{x.facebook && <a href={x.facebook} rel="noopener">Facebook</a>}{x.link && <a href={x.link} rel="noopener">{t.profile}</a>}</p></div></li>;
  })}</ul> : <p class="empty">{t.noMembers}</p>}</section></> });
});
site.get('/join', async (c) => {
  const l = lang(c), t = T[l], s = await settings(c.env.DB), org = `https://github.com/${c.env.GITHUB_ORG}`;
  const guideUrl = `${org}/.github/blob/main/CONTRIBUTING${l === 'vi' ? '.vi' : ''}.md`, loc = pick(s, 'location', l);
  return Page(c, { l, path: '/join', title: t.join, desc: pick(s, 'join', l), s, children: <><Head h={t.joinUs} p={pick(s, 'join', l)} at="join" />
    <section class="wrap">
      <ol class="steps three">{t.steps.map(([h, p]) => <li class="reveal"><h2>{h}</h2><p>{p}</p></li>)}</ol>
      <p class="actions">{s.form_url ? <><a class="button" href={s.form_url}>{t.apply}</a><a href={org}>{t.github}</a></> : <a class="button" href={org}>{t.github}</a>}<a href={guideUrl}>{t.guide}</a></p>
    </section>
    <section class="wrap"><h2>{K[l].faq}</h2><div class="faq">{K[l].faqs.map(([q, a]) => <details class="reveal"><summary>{q}</summary><p>{a}</p></details>)}</div></section>
    <section class="wrap"><h2>{t.contact}</h2>
      <p class="actions"><a class="button ghost" href={`/${l}/contact`}>{t.contact}</a></p>
      <ul class="contact">
        {s.email && <li><a href={`mailto:${s.email}`}>{s.email}</a></li>}
        <li><a href={org}>{t.github}</a></li>
        {s.facebook_url && <li><a href={s.facebook_url}>Facebook</a></li>}
      </ul>
      {loc && <p class="based">{t.based} {loc}</p>}
    </section></> });
});
/* ---------- Contact ---------- */
const KINDS = ['general', 'partner', 'security'] as const;
type Kind = (typeof KINDS)[number];
type Form = { kind: string; name: string; email: string; org: string; body: string };
type Errs = Partial<Record<keyof Form | 'form', string>>;
async function contactPage(c: Context<E>, v: Form, errs: Errs = {}, status: 200 | 422 | 429 = 200) {
  const l = lang(c), t = T[l], u = U[l], s = await settings(c.env.DB), org = `https://github.com/${c.env.GITHUB_ORG}`;
  const sent = status === 200 && c.req.query('sent') === '1', tok = sent ? '' : await formToken(await salt(c.env.DB));
  const bad = (k: keyof Form) => (errs[k] ? { 'aria-invalid': 'true' as const, 'aria-describedby': `c-${k}-e` } : {});
  const Err = ({ k }: { k: keyof Form }) => (errs[k] ? <p class="err" id={`c-${k}-e`}>{errs[k]}</p> : <></>);
  c.header('Cache-Control', 'no-store'); c.status(status);
  return Page(c, { l, path: '/contact', title: t.contact, desc: u.contactLede, s, children: <><Head h={t.contact} p={u.contactLede} at="contact" />
    <section class="wrap contact-grid">
      {sent ? <div class="sent" role="status"><p class="eyebrow">200 · message.stored</p><h2>{u.sentH}</h2><p>{u.sentP}</p><p class="actions"><a class="button ghost" href={`/${l}/contact`}>{u.again}</a></p></div>
      : <form class="form" method="post" action={`/${l}/contact`} novalidate>
        {errs.form && <p class="alert" role="alert">{errs.form}</p>}
        <fieldset class="kinds"><legend>{u.kindLegend}</legend>{KINDS.map((k) => <label><input type="radio" name="kind" value={k} checked={v.kind === k} required /><span><b>{u.kinds[k][0]}</b><small>{u.kinds[k][1]}</small></span></label>)}<Err k="kind" /></fieldset>
        <p class="hint sec">{u.secNote} <a href={`/${l}/disclosure`}>{u.secLink}</a></p>
        <div class="two">
          <div class="f"><label for="c-name">{u.name}</label><input id="c-name" name="name" value={v.name} maxlength={100} autocomplete="name" required {...bad('name')} /><Err k="name" /></div>
          <div class="f"><label for="c-email">{u.email}</label><input id="c-email" name="email" type="email" value={v.email} maxlength={200} autocomplete="email" required {...bad('email')} /><Err k="email" /></div>
        </div>
        <div class="f"><label for="c-org">{u.org}</label><input id="c-org" name="org" value={v.org} maxlength={120} autocomplete="organization" {...bad('org')} /><Err k="org" /></div>
        <div class="f"><label for="c-body">{u.message}</label><textarea id="c-body" name="body" rows={8} maxlength={5000} required {...bad('body')}>{v.body}</textarea><Err k="body" /></div>
        <div class="hp" aria-hidden="true"><label for="c-website">{u.trap}</label><input id="c-website" name="website" tabindex={-1} autocomplete="off" /></div>
        <input type="hidden" name="t" value={tok} />
        <p class="actions"><button class="button" type="submit">{u.send}</button></p>
        <p class="hint">{u.privNote} <a href={`/${l}/privacy`}>{u.privLink}</a></p>
      </form>}
      <aside>
        <h2>{u.channels}</h2>
        <ul class="channels">
          {s.email && <li><span>{u.emailUs}</span><a href={`mailto:${s.email}`}>{s.email}</a></li>}
          {s.facebook_url && <li><span>Facebook</span><a href={s.facebook_url} rel="noopener">{u.fb}</a></li>}
          {s.form_url && <li><span>Google Form</span><a href={s.form_url} rel="noopener">{u.applyForm}</a></li>}
          <li><span>GitHub</span><a href={org}>{c.env.GITHUB_ORG}</a></li>
        </ul>
        {pick(s, 'location', l) && <p class="based">{t.based} {pick(s, 'location', l)}</p>}
      </aside>
    </section>
    <section class="band" id="partners"><div class="wrap">
      <div class="section-head"><div><p class="eyebrow">partners.section</p><h2>{u.partnerH}</h2><p class="sub">{u.partnerP}</p></div><a class="more" href={`/${l}/contact?kind=partner`}>{u.partnerCta}</a></div>
      <ul class="pillars four">{u.partners.map(([h, p]) => <li class="reveal"><h3>{h}</h3><p>{p}</p></li>)}</ul>
    </div></section>
  </> });
}
site.get('/contact', (c) => { const k = c.req.query('kind') ?? ''; return contactPage(c, { kind: (KINDS as readonly string[]).includes(k) ? k : 'general', name: '', email: '', org: '', body: '' }); });
site.post('/contact', bodyLimit({ maxSize: 32_000, onError: (c) => c.text('Too large', 413) }), async (c) => {
  const l = lang(c), u = U[l], db = c.env.DB, f = await c.req.parseBody().catch(() => ({} as Record<string, unknown>));
  // Control characters are dropped; line breaks in the message are kept.
  const g = (k: string) => (typeof f[k] === 'string' ? (f[k] as string) : '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').replace(/\r\n?/g, '\n').trim();
  const one = (k: string) => g(k).replace(/\s+/g, ' ');
  // A filled trap field is a script: it is told the message was sent, and nothing is stored.
  if (g('website')) return c.redirect(`/${l}/contact?sent=1`, 303);
  const v: Form = { kind: one('kind'), name: one('name'), email: one('email'), org: one('org'), body: g('body') }, errs: Errs = {};
  if (!(KINDS as readonly string[]).includes(v.kind)) errs.kind = u.err.kind;
  if (!v.name || v.name.length > 100) errs.name = u.err.name;
  if (v.email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errs.email = u.err.email;
  if (v.org.length > 120) errs.org = u.err.org;
  if (v.body.length < 10 || v.body.length > 5000) errs.body = u.err.body;
  if (Object.keys(errs).length) return contactPage(c, v, { ...errs, form: u.err.form }, 422);
  const key = await salt(db), now = Date.now(), iso = (ms: number) => new Date(ms).toISOString();
  if (!(await tokenOk(key, g('t'), now))) return contactPage(c, v, { form: u.err.retry }, 422);
  const sender = await senderOf(key, c.req.header('cf-connecting-ip') ?? '', now);
  const [mine, all] = await db.batch<{ n: number }>([
    db.prepare('SELECT COUNT(*) AS n FROM messages WHERE sender=? AND created_at>?').bind(sender, iso(now - 36e5)),
    db.prepare('SELECT COUNT(*) AS n FROM messages WHERE created_at>?').bind(iso(now - 864e5)),
  ]);
  if ((mine?.results[0]?.n ?? 0) >= PER_SENDER_HOUR || (all?.results[0]?.n ?? 0) >= PER_DAY) return contactPage(c, v, { form: u.err.rate }, 429);
  await db.batch([
    db.prepare('INSERT INTO messages (id, kind, name, email, org, body, lang, created_at, sender) VALUES (?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(), v.kind as Kind, v.name, v.email, v.org, v.body, l, iso(now), sender),
    // What the privacy page promises: the sender value goes after two days, the message after twelve months.
    db.prepare("UPDATE messages SET sender='' WHERE sender<>'' AND created_at<?").bind(iso(now - 2 * 864e5)),
    db.prepare('DELETE FROM messages WHERE created_at<?').bind(iso(now - 365 * 864e5)),
  ]);
  return c.redirect(`/${l}/contact?sent=1`, 303);
});

/* ---------- Policies ---------- */
for (const id of POLICY_IDS) site.get(`/${id}`, async (c) => {
  const l = lang(c), u = U[l], s = await settings(c.env.DB), d = POLICIES[id as PolicyId][l], contact = `/${l}/contact`;
  const { html, toc } = renderDoc(d.body.replaceAll('{{email}}', s.email || `${c.env.PUBLIC_URL}${contact}`).replaceAll('{{contact}}', contact));
  return Page(c, { l, path: `/${id}`, title: d.title, desc: d.lede, s, children: <article class="wrap doc">
    <header class="doc-head"><p class="eyebrow">{u.policies}</p><h1>{d.title}</h1><p class="lede">{d.lede}</p><p class="meta"><span>{u.updated} <time datetime={UPDATED}>{date(UPDATED, l)}</time></span></p></header>
    <Doc toc={toc} html={html} l={l} hl={l} />
    <nav class="pager policies" aria-label={u.policies}>{POLICY_IDS.filter((x) => x !== id).map((x) => <a href={`/${l}/${x}`}><small>{u.policies}</small>{u.names[x]}</a>)}</nav>
  </article> });
});
const x = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
site.get('/rss.xml', async (c) => {
  const l = lang(c), b = `${c.env.PUBLIC_URL}/${l}`, ps = await posts(c, 30);
  return c.body(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Noosforge</title><link>${b}</link><description>${x(T[l].postDesc)}</description><language>${l}</language>${ps.map((p) =>
    `<item><title>${x(pick(p, 'title', l))}</title><link>${b}/posts/${p.slug}</link><guid>${b}/posts/${p.slug}</guid><pubDate>${new Date(p.published_at!).toUTCString()}</pubDate><description>${x(pick(p, 'excerpt', l))}</description></item>`).join('')}</channel></rss>`, 200, { 'Content-Type': 'application/rss+xml; charset=utf-8' });
});
app.route('/:lang{vi|en}', site);
app.notFound((c) => {
  const l: Lang = c.req.path.startsWith('/en') ? 'en' : 'vi', t = T[l];
  c.status(404);
  return Page(c, { l, path: '', title: t.nf, desc: t.nfText, children: <><Head h={t.nf} p={t.nfText} at="404" /><section class="wrap"><p><a class="button" href={`/${l}`}>{t.back}</a></p></section></> });
});
export default app;
