import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { api, setCsrf, upload } from './api';
import './admin.css';

type User = { id: number; login: string; name: string; role: 'admin' | 'member' };
type Me = { user: User; csrf: string; publicUrl: string; org: string };
type Status = 'draft' | 'review' | 'published';
type Kind = 'article' | 'announcement' | 'product' | 'solution' | 'member';
type Row = { id: string; slug: string; title_vi: string; title_en: string; status: Status; kind: Kind; pinned: number; author: string; updated_at: string };
type Post = { slug: string; title_vi: string; title_en: string; excerpt_vi: string; excerpt_en: string; body_vi: string; body_en: string; cover: string; tags: string[]; kind: Kind; project_id: string; pinned: boolean; status: Status; version: number; can_edit: boolean; published_at?: string | null };
type Member = { github_id: number; login: string; avatar: string; name: string; role_vi: string; role_en: string; focus_vi: string; focus_en: string; bio_vi: string; bio_en: string; link: string; photo: string; email: string; website: string; facebook: string; linkedin: string; github: string; major_vi: string; major_en: string; school_vi: string; school_en: string; class_of: string; visible: number | boolean; in_org: number; position: number };
type Project = { id: string; name: string; summary_vi: string; summary_en: string; image: string; repo: string; site: string; body_vi: string; body_en: string; video: string; gallery: string[]; process_vi: string; process_en: string; status: string; stack: string; members: Link[]; visible: number | boolean; position: number };
type Link = { member_id: number; role_vi: string; role_en: string };
type Message = { id: string; kind: 'general' | 'partner' | 'security'; name: string; email: string; org: string; body: string; lang: string; created_at: string; status: 'new' | 'handled' };
type Counts = { messages: number; review: number; drafts: number; hidden: number };

const STATUS: Record<Status, string> = { draft: 'Bản nháp', review: 'Chờ duyệt', published: 'Đã xuất bản' };
const when = (s: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(s));
const slugify = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
const go = (h: string) => { location.hash = h; };
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* Unsaved work: asked about once, for links inside the app and for closing the tab. */
let dirty = false;
const leaveOk = () => !dirty || confirm('Bạn có thay đổi chưa lưu. Rời trang và bỏ các thay đổi này?');
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

function useLoad<T>(path: string) {
  const [data, setData] = useState<T>(), [error, setError] = useState('');
  const load = useCallback(() => { setError(''); api<T>(path).then(setData, (e) => setError(msg(e))); }, [path]);
  useEffect(load, [load]);
  return { data, setData, error, load };
}
const Wait = ({ error, retry }: { error: string; retry: () => void }) => error ? <p className="alert" role="alert">{error} <button type="button" className="link" onClick={retry}>Thử lại</button></p> : <p className="soft" role="status">Đang tải…</p>;

function Field({ label, hint, value, onChange, area, rows = 3, max, type = 'text', disabled }: { label: string; hint?: string; value: string; onChange: (v: string) => void; area?: boolean; rows?: number; max?: number; type?: string; disabled?: boolean }) {
  const id = useId(), p = { id, value, disabled, maxLength: max, 'aria-describedby': hint ? `${id}h` : undefined, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return <div className="field"><label htmlFor={id}>{label}</label>{area ? <textarea rows={rows} {...p} /> : <input type={type} {...p} />}{hint && <small id={`${id}h`}>{hint}</small>}</div>;
}
function ImageField({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const [state, setState] = useState(''), id = useId();
  return <div className="field"><label htmlFor={id}>{label}</label>{value && <img className="thumb" src={value.startsWith('/img/') ? publicUrl + value : value} alt="" />}
    <div className="row"><input id={id} type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled || state === 'up'} onChange={async (e) => {
      const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setState('up');
      try { onChange(await upload(f)); setState(''); } catch (x) { setState(msg(x)); }
    }} />{value && !disabled && <button type="button" className="link" onClick={() => onChange('')}>Bỏ ảnh</button>}</div>
    {state && <small role="status" className={state === 'up' ? '' : 'bad'}>{state === 'up' ? 'Đang tải ảnh lên…' : state}</small>}</div>;
}
function useSave() {
  const [note, setNote] = useState<{ ok: boolean; text: string }>(), [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>, ok = 'Đã lưu.') => { setBusy(true); setNote(undefined); try { await f(); dirty = false; setNote({ ok: true, text: ok }); return true; } catch (e) { setNote({ ok: false, text: msg(e) }); return false; } finally { setBusy(false); } };
  return { busy, run, clear: () => setNote(undefined), view: <span role="status" className={note?.ok ? 'good' : 'bad'}>{note?.text}</span> };
}
let publicUrl = '';

/* ---------- Posts ---------- */
const KINDS: Record<Kind, [string, string]> = {
  article: ['Bài viết', 'Bài kỹ thuật, ghi chép, hướng dẫn dài.'],
  announcement: ['Thông báo', 'Tin chính thức của Noosforge: thay đổi, sự kiện, tuyển thành viên.'],
  product: ['Sản phẩm mới', 'Ra mắt hoặc cập nhật lớn của một dự án.'],
  solution: ['Giải pháp', 'Một thành viên trình bày cách giải một vấn đề cụ thể.'],
  member: ['Tin thành viên', 'Giới thiệu thành viên mới, ghi nhận đóng góp.'],
};
/** A starting outline for each kind, so nobody faces an empty page. */
const OUTLINE: Record<Kind, [string, string]> = {
  article: ['', ''],
  announcement: ['# Tóm tắt\n\nMột đoạn: điều gì thay đổi và từ khi nào.\n\n# Chi tiết\n\n- \n\n# Điều này có nghĩa gì với bạn\n\n\n# Liên hệ\n\nCâu hỏi xin gửi qua trang Liên hệ.\n', '# Summary\n\nOne paragraph: what changes, and from when.\n\n# Details\n\n- \n\n# What this means for you\n\n\n# Contact\n\nQuestions are welcome through the Contact page.\n'],
  product: ['# Sản phẩm là gì\n\n\n# Giải quyết vấn đề gì\n\n\n# Có gì trong bản này\n\n- \n\n# Dùng thử\n\n```console\n$ \n```\n\n# Việc tiếp theo\n\n- [ ] \n\n# Người thực hiện\n\n', '# What it is\n\n\n# The problem it solves\n\n\n# What is in this release\n\n- \n\n# Try it\n\n```console\n$ \n```\n\n# What comes next\n\n- [ ] \n\n# Who built it\n\n'],
  solution: ['# Vấn đề\n\n\n# Cách tiếp cận\n\n\n# Lời giải\n\n```text\n(sơ đồ hoặc mã)\n```\n\n# Kết quả và giới hạn\n\n\n# Điều học được\n\n', '# The problem\n\n\n# The approach\n\n\n# The solution\n\n```text\n(diagram or code)\n```\n\n# Results and limits\n\n\n# What I learned\n\n'],
  member: ['# Giới thiệu\n\n\n# Đang làm gì ở Noosforge\n\n\n# Lời nhắn\n\n', '# Introduction\n\n\n# Working on at Noosforge\n\n\n# A note\n\n'],
};
const KindTag = ({ k }: { k: Kind }) => <span className={`tag ${k}`}>{KINDS[k][0]}</span>;
function Create() {
  return <ul className="create">{(Object.keys(KINDS) as Kind[]).map((k) => <li key={k}><a href={`#/new/${k}`}><strong>{KINDS[k][0]}</strong><small>{KINDS[k][1]}</small></a></li>)}</ul>;
}
function Home({ me, n }: { me: Me; n?: Counts }) {
  const admin = me.user.role === 'admin';
  return <><div className="title"><h1>Xin chào, {me.user.name}</h1></div>
    {admin && n && <ul className="stats"><li><a href="#/inbox"><b>{n.messages}</b><span>Tin nhắn chưa xử lý</span></a></li><li><a href="#/posts"><b>{n.review}</b><span>Bài chờ duyệt</span></a></li><li><a href="#/posts"><b>{n.drafts}</b><span>Bản nháp</span></a></li><li><a href="#/members"><b>{n.hidden}</b><span>Thành viên đang ẩn</span></a></li></ul>}
    <h2>Viết gì hôm nay?</h2><p className="soft">Chọn loại bài. Mỗi loại có sẵn một dàn ý để bạn điền vào; bài của thành viên được quản trị viên duyệt trước khi lên website.</p><Create />
    <p><a href="#/posts">Xem tất cả bài viết</a></p></>;
}
function Posts({ me }: { me: Me }) {
  const { data, error, load } = useLoad<Row[]>('/posts'), [f, setF] = useState<Status | ''>(''), [k, setK] = useState<Kind | ''>('');
  if (!data) return <Wait error={error} retry={load} />;
  const rows = data.filter((r) => (!f || r.status === f) && (!k || r.kind === k)), n = data.filter((r) => r.status === 'review').length;
  return <><div className="title"><h1>Bài viết</h1><a className="button" href="#/">Viết bài mới</a></div>
    {me.user.role === 'admin' && n > 0 && f !== 'review' && <p className="tip">Có {n} bài đang chờ bạn duyệt. <button type="button" className="link" onClick={() => setF('review')}>Xem các bài này</button></p>}
    <div className="row"><label htmlFor="f">Trạng thái</label><select id="f" value={f} onChange={(e) => setF(e.target.value as Status | '')}><option value="">Tất cả</option>{Object.entries(STATUS).map(([x, v]) => <option key={x} value={x}>{v}</option>)}</select>
      <label htmlFor="k">Loại</label><select id="k" value={k} onChange={(e) => setK(e.target.value as Kind | '')}><option value="">Tất cả</option>{Object.entries(KINDS).map(([x, v]) => <option key={x} value={x}>{v[0]}</option>)}</select></div>
    {rows.length ? <div className="scroll"><table className="cards"><thead><tr><th>Tiêu đề</th><th>Loại</th><th>Trạng thái</th><th>Tác giả</th><th>Cập nhật</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="lead"><a href={`#/posts/${r.id}`}>{r.title_vi || r.title_en}</a>{!!r.pinned && <small>Đang ghim ở trang chủ</small>}</td><td><KindTag k={r.kind} /></td><td><span className={`status ${r.status}`}>{STATUS[r.status]}</span></td><td data-l="Tác giả">{r.author}</td><td className="num" data-l="Cập nhật">{when(r.updated_at)}</td></tr>)}</tbody></table></div>
      : <p className="soft">{f || k ? 'Không có bài nào khớp bộ lọc này.' : 'Chưa có bài viết nào. Hãy bắt đầu bằng một điều bạn vừa học được.'}</p>}</>;
}
/** Phones and small tablets: the sidebar becomes a menu and side panels fold. */
const narrow = matchMedia('(max-width: 60rem)');
const EMPTY: Post = { slug: '', title_vi: '', title_en: '', excerpt_vi: '', excerpt_en: '', body_vi: '', body_en: '', cover: '', tags: [], kind: 'article', project_id: '', pinned: false, status: 'draft', version: 1, can_edit: true };
function Editor({ id, me, kind = 'article' }: { id: string; me: Me; kind?: Kind }) {
  const isNew = id === 'new', [p, setP] = useState<Post | undefined>(isNew ? { ...EMPTY, kind, body_vi: OUTLINE[kind][0], body_en: OUTLINE[kind][1] } : undefined), [error, setError] = useState('');
  const names = useLoad<{ id: string; name: string }[]>('/project-names');
  const [l, setL] = useState<'vi' | 'en'>('vi'), [html, setHtml] = useState<string>(), [autoSlug, setAuto] = useState(isNew), [tags, setTags] = useState(''), [changed, setChanged] = useState(false), s = useSave(), body = useRef<HTMLTextAreaElement>(null);
  const load = useCallback(() => { if (!isNew) api<Post>(`/posts/${id}`).then((x) => { setP(x); setTags(x.tags.join(', ')); setError(''); }, (e) => setError(msg(e))); }, [id, isNew]);
  useEffect(load, [load]);
  const text = p?.[`body_${l}`] ?? '';
  useEffect(() => { if (html === undefined) return; const t = setTimeout(() => api<{ html: string }>('/preview', 'POST', { text }).then((r) => setHtml(r.html), () => {}), 300); return () => clearTimeout(t); }, [text, html === undefined]);
  if (!p) return <Wait error={error} retry={load} />;
  const admin = me.user.role === 'admin', ro = !p.can_edit || s.busy;
  const mark = () => { dirty = true; setChanged(true); s.clear(); };
  const set = (k: keyof Post) => (v: string) => { mark(); setP((o) => ({ ...o!, [k]: v, ...(autoSlug && k.startsWith('title_') && (k === 'title_vi' || !o!.title_vi) && { slug: slugify(v) }) })); };
  const payload = () => ({ ...p, tags: tags.split(',').map((t) => t.trim()).filter(Boolean) });
  const store = async () => {
    if (isNew) { const r = await api<{ id: string }>('/posts', 'POST', payload()); dirty = false; setChanged(false); go(`/posts/${r.id}`); return { id: r.id, version: 1 }; }
    const r = await api<{ version: number }>(`/posts/${id}`, 'PUT', payload()); setP((o) => ({ ...o!, version: r.version })); setChanged(false); return { id, version: r.version };
  };
  const status = (st: Status, ok: string) => s.run(async () => {
    const cur = changed || isNew ? await store() : { id, version: p.version };
    const r = await api<{ version: number }>(`/posts/${cur.id}/status`, 'POST', { status: st, version: cur.version });
    setP((o) => ({ ...o!, status: st, version: r.version }));
  }, ok);
  const addImage = async (f?: File) => { if (f) await s.run(async () => {
    const at = body.current?.selectionStart ?? text.length, u = await upload(f);
    setP((o) => { const b = o![`body_${l}`]; return { ...o!, [`body_${l}`]: `${b.slice(0, at)}\n![Mô tả ảnh](${u})\n${b.slice(at)}` }; }); setChanged(true);
  }, 'Đã chèn ảnh. Nhớ sửa phần mô tả ảnh và lưu bài.').then((ok) => { if (ok) dirty = true; }); };
  return <form onSubmit={(e) => { e.preventDefault(); if (!ro) void s.run(store); }}>
    <p><a href="#/posts">Tất cả bài viết</a></p>
    <div className="title"><h1>{isNew ? `Viết: ${KINDS[p.kind][0]}` : p[`title_${l}`] || p.title_vi || p.title_en}</h1><KindTag k={p.kind} /><span className={`status ${p.status}`}>{STATUS[p.status]}</span></div>
    {!p.can_edit && <p className="tip">Bài đã xuất bản nên chỉ quản trị viên sửa được.</p>}
    <div className="tabs" role="group" aria-label="Ngôn ngữ đang sửa">{(['vi', 'en'] as const).map((x) => <button key={x} type="button" aria-pressed={l === x} onClick={() => setL(x)}>{x === 'vi' ? 'Tiếng Việt' : 'English'}</button>)}</div>
    <div className="editor"><div>
      <Field label="Tiêu đề" value={p[`title_${l}`]} onChange={set(`title_${l}`)} max={200} disabled={ro} />
      <Field label="Tóm tắt" hint="Một hoặc hai câu, hiện trong danh sách và khi chia sẻ link." value={p[`excerpt_${l}`]} onChange={set(`excerpt_${l}`)} area rows={2} max={400} disabled={ro} />
      <div className="field"><div className="row between"><label htmlFor="body">Nội dung</label><span className="row"><label className={`link file${ro ? ' off' : ''}`}>Chèn ảnh<input type="file" accept="image/png,image/jpeg,image/webp" disabled={ro} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void addImage(f); }} /></label><button type="button" className="link" aria-pressed={html !== undefined} onClick={() => setHtml(html === undefined ? '' : undefined)}>{html === undefined ? 'Xem trước' : 'Đóng xem trước'}</button></span></div>
        <div className={html === undefined ? '' : 'split'}><textarea id="body" ref={body} className="body" value={text} onChange={(e) => set(`body_${l}`)(e.target.value)} disabled={ro} aria-describedby="md" />
          {html !== undefined && <div className="preview" aria-label="Xem trước" dangerouslySetInnerHTML={{ __html: html || '<p>Chưa có nội dung.</p>' }} />}</div>
        <small id="md">Viết bằng Markdown: # mục lớn, ## mục nhỏ, **đậm**, [chữ](https://link), - danh sách, - [ ] việc cần làm, ```console cho khối lệnh, ```text cho sơ đồ, &gt; **Lưu ý:** cho ghi chú. Các mục lớn tự thành mục lục.</small></div>
    </div><aside><details className="setup" open={!narrow.matches || undefined}><summary>Thiết lập bài</summary><div>
      <div className="field"><label htmlFor="kind">Loại bài</label><select id="kind" value={p.kind} disabled={ro} onChange={(e) => set('kind')(e.target.value)}>{Object.entries(KINDS).map(([x, v]) => <option key={x} value={x}>{v[0]}</option>)}</select><small>{KINDS[p.kind][1]}</small></div>
      <div className="field"><label htmlFor="proj">Thuộc dự án</label><select id="proj" value={p.project_id} disabled={ro} onChange={(e) => set('project_id')(e.target.value)}><option value="">Không gắn dự án</option>{(names.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><small>Bài sẽ hiện ở trang của dự án đó.</small></div>
      {admin && <label className="check"><input type="checkbox" checked={p.pinned} disabled={ro} onChange={(e) => { mark(); setP((o) => ({ ...o!, pinned: e.target.checked })); }} />Ghim lên đầu trang chủ</label>}
      <Field label="Đường dẫn" hint={`${publicUrl}/vi/posts/${p.slug || '…'}`} value={p.slug} onChange={(v) => { setAuto(false); set('slug')(v); }} max={100} disabled={ro} />
      <Field label="Thẻ" hint="Cách nhau bằng dấu phẩy, tối đa 8 thẻ." value={tags} onChange={(v) => { mark(); setTags(v); }} disabled={ro} />
      <ImageField label="Ảnh bìa" value={p.cover} onChange={set('cover')} disabled={ro} />
      {p.status === 'published' && <p><a href={`${publicUrl}/${l}/posts/${p.slug}`} target="_blank" rel="noreferrer">Mở bài trên website</a></p>}
      {p.can_edit && !isNew && <p><button type="button" className="link danger" disabled={s.busy} onClick={() => { if (confirm('Xoá vĩnh viễn bài viết này? Không thể khôi phục.')) void s.run(async () => { await api(`/posts/${id}`, 'DELETE'); dirty = false; go('/posts'); }); }}>Xoá bài viết</button></p>}
    </div></details></aside></div>
    {p.can_edit && <div className="bar"><button className={admin || p.status === 'review' ? 'plain' : ''} disabled={s.busy}>{p.status === 'published' ? 'Lưu và cập nhật website' : 'Lưu'}</button>
      {!admin && p.status === 'draft' && <button type="button" className="plain" disabled={s.busy} onClick={() => status('review', 'Đã gửi. Quản trị viên sẽ đọc và duyệt bài.')}>Gửi duyệt</button>}
      {admin && p.status !== 'published' && <button type="button" disabled={s.busy} onClick={() => status('published', 'Đã xuất bản.')}>Xuất bản</button>}
      {p.status !== 'draft' && <button type="button" className="plain" disabled={s.busy} onClick={() => status('draft', p.status === 'published' ? 'Đã gỡ khỏi website.' : 'Đã chuyển về bản nháp.')}>{p.status === 'published' ? 'Gỡ khỏi website' : 'Chuyển về nháp'}</button>}
      {s.view}</div>}
  </form>;
}

/* ---------- Members, projects, site text, log ---------- */
function Edit<T extends object>({ item, path, method = 'PUT', done, children }: { item: T; path: string; method?: string; done: () => void; children: (v: T, set: (k: keyof T) => (x: never) => void) => ReactNode }) {
  const [v, setV] = useState(item), s = useSave();
  const submit = async (e: FormEvent) => { e.preventDefault(); if (await s.run(() => api(path, method, v))) done(); };
  return <form className="panel" onSubmit={submit}>{children(v, (k) => (x) => { dirty = true; s.clear(); setV((o) => ({ ...o, [k]: x })); })}
    <div className="row"><button disabled={s.busy}>Lưu</button><button type="button" className="plain" onClick={() => { if (leaveOk()) { dirty = false; done(); } }}>Đóng</button>{s.view}</div></form>;
}
const Check = ({ label, value, onChange }: { label: string; value: unknown; onChange: (v: boolean) => void }) => <label className="check"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
const Order = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => <Field label="Thứ tự" hint="Số nhỏ đứng trước." type="number" value={String(value)} onChange={(x) => onChange(Math.max(0, Math.trunc(Number(x)) || 0))} />;
type Setter = (x: never) => void;
const str = (f: Setter) => f as unknown as (v: string) => void;

function Members({ me }: { me: Me }) {
  const { data, error, load } = useLoad<Member[]>('/members'), [open, setOpen] = useState<number>(), [name, setName] = useState(''), s = useSave();
  if (!data) return <Wait error={error} retry={load} />;
  const add = (e: FormEvent) => { e.preventDefault(); void s.run(async () => { const r = await api<{ id: number }>('/members', 'POST', { name }); setName(''); load(); setOpen(r.id); }, 'Đã thêm. Hãy điền thông tin rồi bật hiển thị.'); };
  return <><div className="title"><h1>Thành viên</h1><a className="button plain" href="/api/auth/login">Đồng bộ từ GitHub</a></div>
    <p className="soft">Người có tài khoản trong tổ chức GitHub được đồng bộ mỗi khi quản trị viên đăng nhập. Người chưa có tài khoản GitHub có thể được thêm bằng tay ở dưới. Ai cũng được ẩn cho tới khi bạn bật hiển thị. Chỉ đăng thông tin cá nhân khi người đó đồng ý.</p>
    <form className="row" onSubmit={add}><label htmlFor="newm">Thêm thành viên bằng tay</label><input id="newm" className="grow" value={name} maxLength={100} placeholder="Họ và tên" onChange={(e) => setName(e.target.value)} /><button className="plain" disabled={s.busy || !name.trim()}>Thêm</button>{s.view}</form>
    {!data.length && <p className="soft">Chưa có ai trong danh sách. Hãy bấm "Đồng bộ từ GitHub".</p>}
    <ul className="list">{data.map((m) => <li key={m.github_id}><div className="item">{(m.photo || m.avatar || m.github) && <img src={m.photo || m.avatar || `https://github.com/${m.github}.png?size=96`} alt="" />}<div><strong>{m.name || m.login}</strong><small>{m.login ? `@${m.login}` : m.github ? `@${m.github}, thêm bằng tay` : 'Thêm bằng tay'}{m.role_vi && `, ${m.role_vi}`}</small></div>
      <span className={`status ${m.visible ? 'published' : 'draft'}`}>{!m.in_org ? 'Đã rời tổ chức' : m.visible ? 'Đang hiện' : 'Đang ẩn'}</span>{!!m.in_org && <button type="button" className="link" aria-expanded={open === m.github_id} onClick={() => { if (leaveOk()) { dirty = false; setOpen(open === m.github_id ? undefined : m.github_id); } }}>Sửa</button>}
      {m.github_id < 0 && <button type="button" className="link danger" onClick={() => { if (confirm(`Xoá ${m.name} khỏi danh sách thành viên?`)) void s.run(async () => { await api(`/members/${m.github_id}`, 'DELETE'); load(); }, 'Đã xoá.'); }}>Xoá</button>}</div>
      {open === m.github_id && <Edit item={{ ...m, visible: !!m.visible }} path={`/members/${m.github_id}`} done={() => { setOpen(undefined); load(); }}>{(v, set) => <><div className="two">
        <Field label="Tên hiển thị" value={v.name} onChange={str(set('name'))} max={100} /><ImageField label={m.login || v.github ? 'Ảnh (để trống thì dùng ảnh GitHub)' : 'Ảnh'} value={v.photo} onChange={str(set('photo'))} />
        <Field label="Vai trò (tiếng Việt)" value={v.role_vi} onChange={str(set('role_vi'))} max={100} /><Field label="Vai trò (tiếng Anh)" value={v.role_en} onChange={str(set('role_en'))} max={100} />
        <Field label="Lĩnh vực / đang xây (tiếng Việt)" hint="Một dòng ngắn, ví dụ: Rust, hệ phân tán." value={v.focus_vi} onChange={str(set('focus_vi'))} max={160} /><Field label="Lĩnh vực / đang xây (tiếng Anh)" hint="One short line, e.g. Rust, distributed systems." value={v.focus_en} onChange={str(set('focus_en'))} max={160} />
        <Field label="Ngành học (tiếng Việt)" hint="Ví dụ: An toàn thông tin." value={v.major_vi} onChange={str(set('major_vi'))} max={120} /><Field label="Ngành học (tiếng Anh)" hint="e.g. Information Security." value={v.major_en} onChange={str(set('major_en'))} max={120} />
        <Field label="Trường đại học (tiếng Việt)" value={v.school_vi} onChange={str(set('school_vi'))} max={160} /><Field label="Trường đại học (tiếng Anh)" value={v.school_en} onChange={str(set('school_en'))} max={160} />
        <Field label="Khoá / Class of" hint="Năm tốt nghiệp dự kiến hoặc tên khoá, ví dụ: 2027." value={v.class_of} onChange={str(set('class_of'))} max={20} />{m.github_id < 0 ? <Field label="Tài khoản GitHub" hint="Chỉ tên tài khoản, không kèm https://github.com/. Ảnh GitHub được dùng khi chưa có ảnh riêng." value={v.github} onChange={str(set('github'))} max={39} /> : <div className="field"><label>Tài khoản GitHub</label><p className="soft">@{m.login}, đồng bộ từ tổ chức.</p></div>}
        <Field label="Giới thiệu (tiếng Việt)" value={v.bio_vi} onChange={str(set('bio_vi'))} area max={600} /><Field label="Giới thiệu (tiếng Anh)" value={v.bio_en} onChange={str(set('bio_en'))} area max={600} />
        <Field label="Email (hiện công khai)" hint="Để trống nếu không muốn hiện." type="email" value={v.email} onChange={str(set('email'))} max={200} /><Field label="Website cá nhân" hint="Bắt đầu bằng https://" value={v.website} onChange={str(set('website'))} />
        <Field label="LinkedIn" hint="Bắt đầu bằng https://" value={v.linkedin} onChange={str(set('linkedin'))} /><Field label="Facebook" hint="Bắt đầu bằng https://" value={v.facebook} onChange={str(set('facebook'))} />
        <Field label="Link khác" hint="Bắt đầu bằng https://" value={v.link} onChange={str(set('link'))} /><Order value={v.position} onChange={set('position') as unknown as (n: number) => void} /></div><Check label="Hiện trên website" value={v.visible} onChange={set('visible') as unknown as (b: boolean) => void} /></>}</Edit>}</li>)}</ul></>;
}
function GalleryField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [state, setState] = useState(''), id = useId(), full = value.length >= 12;
  return <div className="field"><label htmlFor={id}>Ảnh chụp giao diện ({value.length}/12)</label>
    {value.length > 0 && <ul className="shots">{value.map((u, i) => <li key={u}><img className="thumb" src={u.startsWith('/img/') ? publicUrl + u : u} alt={`Ảnh ${i + 1}`} />
      <span className="row">{i > 0 && <button type="button" className="link" onClick={() => onChange(value.map((x, j) => (j === i - 1 ? u : j === i ? value[i - 1]! : x)))}>Đưa lên trước</button>}<button type="button" className="link danger" onClick={() => onChange(value.filter((_, j) => j !== i))}>Bỏ ảnh</button></span></li>)}</ul>}
    <input id={id} type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={state === 'up' || full} onChange={async (e) => {
      const files = [...(e.target.files ?? [])].slice(0, 12 - value.length); e.target.value = ''; if (!files.length) return; setState('up');
      const done: string[] = [];
      try { for (const f of files) done.push(await upload(f)); setState(''); } catch (x) { setState(msg(x)); }
      if (done.length) onChange([...value, ...done]);
    }} />
    <small>Ảnh thật của sản phẩm, dùng dữ liệu mẫu. Chọn được nhiều ảnh một lúc.</small>
    {state && <small role="status" className={state === 'up' ? '' : 'bad'}>{state === 'up' ? 'Đang tải ảnh lên…' : state}</small>}</div>;
}
function Contributors({ all, value, onChange }: { all: Member[]; value: Link[]; onChange: (v: Link[]) => void }) {
  const set = (id: number, k: 'role_vi' | 'role_en', x: string) => onChange(value.map((l) => (l.member_id === id ? { ...l, [k]: x } : l)));
  return <fieldset className="field"><legend>Người tham gia</legend>{!all.length && <small>Chưa có thành viên nào. Hãy thêm ở mục Thành viên.</small>}
    {all.map((m) => { const cur = value.find((l) => l.member_id === m.github_id); return <div key={m.github_id} className="pick">
      <Check label={`${m.name || m.login}${m.visible ? '' : ' (đang ẩn)'}`} value={!!cur} onChange={(on) => onChange(on ? [...value, { member_id: m.github_id, role_vi: '', role_en: '' }] : value.filter((l) => l.member_id !== m.github_id))} />
      {cur && <div className="two"><Field label="Vai trò trong dự án (tiếng Việt)" value={cur.role_vi} onChange={(x) => set(m.github_id, 'role_vi', x)} max={100} /><Field label="Vai trò trong dự án (tiếng Anh)" value={cur.role_en} onChange={(x) => set(m.github_id, 'role_en', x)} max={100} /></div>}</div>; })}</fieldset>;
}
const PROJECT_STATUS: [string, string][] = [['', 'Không ghi'], ['active', 'Đang phát triển'], ['prototype', 'Bản thử nghiệm'], ['research', 'Nghiên cứu'], ['paused', 'Tạm dừng']];
const NEW_PROJECT: Project = { id: '', name: '', summary_vi: '', summary_en: '', image: '', repo: '', site: '', body_vi: '', body_en: '', video: '', gallery: [], process_vi: '', process_en: '', status: '', stack: '', members: [], visible: true, position: 100 };
function Projects() {
  const { data, error, load } = useLoad<Project[]>('/projects'), people = useLoad<Member[]>('/members'), [open, setOpen] = useState<string>(), [err, setErr] = useState('');
  if (!data) return <Wait error={error} retry={load} />;
  const close = () => { setOpen(undefined); load(); }, toggle = (id: string) => { if (leaveOk()) { dirty = false; setOpen(open === id ? undefined : id); } };
  const form = (p: Project, isNew: boolean) => <Edit item={{ ...p, visible: !!p.visible }} path={isNew ? '/projects' : `/projects/${p.id}`} method={isNew ? 'POST' : 'PUT'} done={close}>{(v, set) => <><div className="two">
    {isNew && <Field label="Mã dự án" hint="Chữ thường không dấu, số, gạch ngang. Không đổi được sau này." value={v.id} onChange={str(set('id'))} max={60} />}<Field label="Tên" value={v.name} onChange={str(set('name'))} max={80} />
    <Field label="Mô tả ngắn (tiếng Việt)" value={v.summary_vi} onChange={str(set('summary_vi'))} area max={400} /><Field label="Mô tả ngắn (tiếng Anh)" value={v.summary_en} onChange={str(set('summary_en'))} area max={400} />
    <Field label="Link mã nguồn" hint="Để trống nếu mã nguồn không công khai." value={v.repo} onChange={str(set('repo'))} /><Field label="Link trang web hoặc bản demo" value={v.site} onChange={str(set('site'))} />
    <ImageField label="Ảnh bìa" value={v.image} onChange={str(set('image'))} /><Field label="Link video demo" hint="Link YouTube hoặc Vimeo. Hiện trên trang chi tiết dự án." value={v.video} onChange={str(set('video'))} />
    <div className="field"><label htmlFor={`st-${p.id}`}>Trạng thái</label><select id={`st-${p.id}`} value={v.status} onChange={(e) => str(set('status'))(e.target.value)}>{PROJECT_STATUS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
    <Field label="Công nghệ" hint="Cách nhau bằng dấu phẩy, ví dụ: Rust, QUIC, React." value={v.stack} onChange={str(set('stack'))} max={300} /></div>
    <GalleryField value={v.gallery} onChange={set('gallery') as unknown as (g: string[]) => void} />
    <div className="two"><Field label="Giới thiệu chi tiết (tiếng Việt)" hint="Markdown. Dự án là gì, cho ai, làm được gì." value={v.body_vi} onChange={str(set('body_vi'))} area rows={10} max={8000} /><Field label="Giới thiệu chi tiết (tiếng Anh)" hint="Markdown." value={v.body_en} onChange={str(set('body_en'))} area rows={10} max={8000} />
      <Field label="Quy trình xây dựng (tiếng Việt)" hint="Markdown. Kiến trúc, cách chạy, cách đóng góp." value={v.process_vi} onChange={str(set('process_vi'))} area rows={10} max={8000} /><Field label="Quy trình xây dựng (tiếng Anh)" hint="Markdown." value={v.process_en} onChange={str(set('process_en'))} area rows={10} max={8000} /></div>
    <Contributors all={(people.data ?? []).filter((m) => m.in_org)} value={v.members} onChange={set('members') as unknown as (l: Link[]) => void} />
    <div className="two"><Order value={v.position} onChange={set('position') as unknown as (n: number) => void} /><Check label="Hiện trên website" value={v.visible} onChange={set('visible') as unknown as (b: boolean) => void} /></div></>}</Edit>;
  return <><div className="title"><h1>Dự án</h1><button type="button" onClick={() => toggle('+')}>Thêm dự án</button></div>{err && <p className="alert" role="alert">{err}</p>}{open === '+' && form(NEW_PROJECT, true)}
    {!data.length && <p className="soft">Chưa có dự án nào.</p>}
    <ul className="list">{data.map((p) => <li key={p.id}><div className="item"><div><strong>{p.name}</strong><small>{p.summary_vi}</small><small>{p.gallery.length} ảnh · {p.members.length} người tham gia{p.video && ' · có video'}{!p.body_vi && !p.body_en && ' · chưa có giới thiệu chi tiết'}</small></div><span className={`status ${p.visible ? 'published' : 'draft'}`}>{p.visible ? 'Đang hiện' : 'Đang ẩn'}</span>
      {!!p.visible && <a href={`${publicUrl}/vi/projects/${p.id}`} target="_blank" rel="noreferrer">Xem trang</a>}<button type="button" className="link" aria-expanded={open === p.id} onClick={() => toggle(p.id)}>Sửa</button><button type="button" className="link danger" onClick={() => { if (confirm(`Xoá dự án ${p.name} khỏi website? Repo trên GitHub không bị ảnh hưởng.`)) api(`/projects/${p.id}`, 'DELETE').then(() => { setErr(''); load(); }, (e) => setErr(msg(e))); }}>Xoá</button></div>{open === p.id && form(p, false)}</li>)}</ul></>;
}
const KIND: Record<Message['kind'], string> = { general: 'Liên hệ chung', partner: 'Hợp tác', security: 'Báo lỗi bảo mật' };
function Inbox({ changed }: { changed: () => void }) {
  const { data, error, load } = useLoad<Message[]>('/messages'), [open, setOpen] = useState<string>(), [f, setF] = useState<Message['kind'] | ''>(''), s = useSave();
  if (!data) return <Wait error={error} retry={load} />;
  const act = (run: () => Promise<unknown>, ok: string) => void s.run(async () => { await run(); load(); changed(); }, ok);
  const rows = data.filter((m) => !f || m.kind === f), fresh = data.filter((m) => m.status === 'new').length;
  return <><div className="title"><h1>Hộp thư</h1>{s.view}</div>
    <p className="soft">Tin nhắn gửi từ trang Liên hệ của website. {fresh ? `Có ${fresh} tin chưa xử lý.` : 'Không có tin nào đang chờ.'} Tin nhắn tự xoá sau 12 tháng; hãy xoá sớm hơn khi đã xử lý xong.</p>
    <div className="row"><label htmlFor="mk">Loại</label><select id="mk" value={f} onChange={(e) => setF(e.target.value as Message['kind'] | '')}><option value="">Tất cả</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    {!rows.length && <p className="soft">Chưa có tin nhắn nào{f && ' thuộc loại này'}.</p>}
    <ul className="list">{rows.map((m) => <li key={m.id}><div className="item"><div><strong>{m.name}</strong><small>{m.email}{m.org && `, ${m.org}`}</small><small>{when(m.created_at)} · {m.lang === 'vi' ? 'tiếng Việt' : 'tiếng Anh'}</small></div>
      <span className={`status ${m.kind === 'security' ? 'danger' : 'review'}`}>{KIND[m.kind]}</span><span className={`status ${m.status === 'new' ? 'review' : 'published'}`}>{m.status === 'new' ? 'Chưa xử lý' : 'Đã xử lý'}</span>
      <button type="button" className="link" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? undefined : m.id)}>{open === m.id ? 'Thu gọn' : 'Đọc'}</button></div>
      {open === m.id && <div className="panel"><p className="message">{m.body}</p><div className="row">
        <a className="button plain" href={`mailto:${m.email}?subject=${encodeURIComponent('Re: Noosforge')}`}>Trả lời qua email</a>
        <button type="button" className="plain" disabled={s.busy} onClick={() => act(() => api(`/messages/${m.id}`, 'PUT', { status: m.status === 'new' ? 'handled' : 'new' }), 'Đã cập nhật.')}>{m.status === 'new' ? 'Đánh dấu đã xử lý' : 'Mở lại'}</button>
        <button type="button" className="link danger" disabled={s.busy} onClick={() => { if (confirm('Xoá vĩnh viễn tin nhắn này? Không thể khôi phục.')) act(() => api(`/messages/${m.id}`, 'DELETE'), 'Đã xoá.'); }}>Xoá</button></div></div>}</li>)}</ul></>;
}
function Settings() {
  const { data, setData, error, load } = useLoad<Record<string, string>>('/settings'), s = useSave();
  if (!data) return <Wait error={error} retry={load} />;
  const f = (k: string, label: string, max: number, area = false) => <Field label={label} value={data[k] ?? ''} onChange={(v) => { dirty = true; s.clear(); setData({ ...data, [k]: v }); }} max={max} area={area} rows={4} />;
  return <form onSubmit={(e) => { e.preventDefault(); void s.run(() => api('/settings', 'PUT', data), 'Đã lưu. Website cập nhật trong khoảng một phút.'); }}><h1>Nội dung trang</h1>
    <div className="two">{f('motto_vi', 'Phương châm (tiếng Việt)', 120)}{f('motto_en', 'Phương châm (tiếng Anh)', 120)}{f('intro_vi', 'Giới thiệu (tiếng Việt)', 800, true)}{f('intro_en', 'Giới thiệu (tiếng Anh)', 800, true)}{f('join_vi', 'Lời mời tham gia (tiếng Việt)', 800, true)}{f('join_en', 'Lời mời tham gia (tiếng Anh)', 800, true)}{f('email', 'Email liên hệ (hiện công khai, có thể để trống)', 200)}{f('form_url', 'Link Google Form đăng ký (https://, có thể để trống)', 500)}{f('facebook_url', 'Link Facebook (https://, có thể để trống)', 500)}{f('location_vi', 'Địa điểm (tiếng Việt, ví dụ: Việt Nam)', 120)}{f('location_en', 'Địa điểm (tiếng Anh, e.g. Vietnam)', 120)}</div>
    <div className="bar"><button disabled={s.busy}>Lưu</button>{s.view}</div></form>;
}
const ACTION: Record<string, string> = { login: 'Đăng nhập', 'post.create': 'Tạo bài', 'post.update': 'Sửa bài', 'post.delete': 'Xoá bài', 'post.draft': 'Chuyển bài về nháp', 'post.review': 'Gửi duyệt bài', 'post.published': 'Xuất bản bài', 'member.update': 'Sửa thành viên', 'member.create': 'Thêm thành viên', 'member.delete': 'Xoá thành viên', 'message.handled': 'Xử lý tin nhắn', 'message.new': 'Mở lại tin nhắn', 'message.delete': 'Xoá tin nhắn', 'project.create': 'Thêm dự án', 'project.update': 'Sửa dự án', 'project.delete': 'Xoá dự án', 'settings.update': 'Sửa nội dung trang' };
function Log() {
  const { data, error, load } = useLoad<{ at: string; login: string; action: string; target: string }[]>('/audit');
  if (!data) return <Wait error={error} retry={load} />;
  return <><h1>Nhật ký</h1><p className="soft">200 thao tác gần nhất.</p><div className="scroll"><table className="cards"><thead><tr><th>Việc</th><th>Người làm</th><th>Thời gian</th></tr></thead><tbody>{data.map((r, i) => <tr key={i}><td className="lead">{ACTION[r.action] ?? r.action}{r.target && <small>{r.target}</small>}</td><td data-l="Người làm">{r.login}</td><td className="num" data-l="Thời gian">{when(r.at)}</td></tr>)}</tbody></table></div></>;
}

/* ---------- Shell ---------- */
const LOGIN_ERR: Record<string, string> = { not_member: 'Tài khoản GitHub này chưa thuộc tổ chức Noosforge-Laboratory. Nếu bạn đã được mời, hãy chấp nhận lời mời trên GitHub rồi đăng nhập lại.', expired: 'Lần đăng nhập đã hết hạn. Hãy thử lại.', github: 'GitHub không phản hồi đúng. Hãy thử lại sau ít phút.', not_configured: 'Đăng nhập GitHub chưa được cấu hình trên máy chủ.' };
function Login({ error }: { error?: string }) {
  const q = new URLSearchParams(location.search).get('error') ?? '';
  return <main className="login"><span className="logo" aria-hidden="true" /><h1>Noosforge Admin</h1><p>Nơi thành viên Noosforge viết bài và quản lý website.</p>{(error || LOGIN_ERR[q]) && <p className="alert" role="alert">{error || LOGIN_ERR[q]}</p>}<a className="button" href="/api/auth/login">Đăng nhập bằng GitHub</a></main>;
}
function App() {
  const [me, setMe] = useState<Me | null>(), [n, setN] = useState<Counts>(), [err, setErr] = useState(''), [route, setRoute] = useState(location.hash.slice(1) || '/'), cur = useRef(location.hash), [menu, setMenu] = useState(false), body = useRef<HTMLElement>(null);
  useEffect(() => { setMenu(false); }, [route]);
  useEffect(() => { if (body.current) body.current.inert = menu; document.documentElement.classList.toggle('menu-open', menu); if (!menu) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [menu]);
  useEffect(() => { api<Me>('/me').then((m) => { setCsrf(m.csrf); publicUrl = m.publicUrl; setMe(m); }, (e: Error & { status?: number }) => { if (e.status !== 401) setErr(e.message); setMe(null); }); }, []);
  useEffect(() => { const h = () => { if (location.hash === cur.current) return; if (!leaveOk()) { history.replaceState(null, '', cur.current || '#/posts'); return; } dirty = false; cur.current = location.hash; setRoute(location.hash.slice(1) || '/'); scrollTo(0, 0); }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  const count = useCallback(() => { api<Counts>('/overview').then(setN, () => undefined); }, []);
  useEffect(() => { if (me?.user.role === 'admin') count(); }, [me, route, count]);
  if (me === undefined) return <p className="login soft" role="status">Đang tải…</p>;
  if (!me) return <Login error={err} />;
  const admin = me.user.role === 'admin', nav = [['/', 'Tổng quan'], ['/posts', 'Bài viết'], ...(admin ? [['/inbox', n?.messages ? `Hộp thư (${n.messages})` : 'Hộp thư'], ['/members', 'Thành viên'], ['/projects', 'Dự án'], ['/settings', 'Nội dung trang'], ['/log', 'Nhật ký']] : [])] as [string, string][];
  const id = route.match(/^\/posts\/([\w-]+)$/)?.[1], fresh = route.match(/^\/new\/(article|announcement|product|solution|member)$/)?.[1] as Kind | undefined;
  const page = fresh ? <Editor key={`new-${fresh}`} id="new" me={me} kind={fresh} /> : id ? <Editor key={id} id={id} me={me} /> : route === '/' ? <Home me={me} n={n} /> : admin && route === '/inbox' ? <Inbox changed={count} /> : admin && route === '/members' ? <Members me={me} /> : admin && route === '/projects' ? <Projects /> : admin && route === '/settings' ? <Settings /> : admin && route === '/log' ? <Log /> : <Posts me={me} />;
  const on = (h: string) => (h === '/' ? route === '/' : route.startsWith(h) || (h === '/posts' && route.startsWith('/new/')));
  return <div className="shell"><header><a className="brand" href="#/"><span className="logo" aria-hidden="true" />Noosforge</a><span className="here">{nav.find(([h]) => on(h))?.[1]}</span><button type="button" className={menu ? 'menu-btn x' : 'menu-btn'} aria-expanded={menu} aria-controls="drawer" aria-label={menu ? 'Đóng menu' : 'Mở menu'} onClick={() => setMenu(!menu)}><span /><span /></button>
    <div id="drawer" className={menu ? 'drawer open' : 'drawer'}><nav aria-label="Quản lý">{nav.map(([h, n]) => <a key={h} href={`#${h}`} aria-current={on(h) ? 'page' : undefined} onClick={() => setMenu(false)}>{n}</a>)}</nav>
    <div className="who"><a href={publicUrl} target="_blank" rel="noreferrer">Xem website</a><span>{me.user.name}<small>{admin ? 'Quản trị viên' : 'Thành viên'}</small></span><button type="button" className="link" onClick={() => { if (leaveOk()) { dirty = false; api('/auth/logout', 'POST').finally(() => location.assign('/')); } }}>Đăng xuất</button></div></div></header><main ref={body}>{page}</main></div>;
}
createRoot(document.getElementById('root')!).render(<App />);
