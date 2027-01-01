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

const STATUS: Record<Status, string> = { draft: 'Draft', review: 'In review', published: 'Published' };
const when = (s: string) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(s));
const slugify = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80).replace(/-$/, '');
const go = (h: string) => { location.hash = h; };
const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* Unsaved work: asked about once, for links inside the app and for closing the tab. */
let dirty = false;
const leaveOk = () => !dirty || confirm('You have unsaved changes. Leave and lose them?');
addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

function useLoad<T>(path: string) {
  const [data, setData] = useState<T>(), [error, setError] = useState('');
  const load = useCallback(() => { setError(''); api<T>(path).then(setData, (e) => setError(msg(e))); }, [path]);
  useEffect(load, [load]);
  return { data, setData, error, load };
}
const Wait = ({ error, retry }: { error: string; retry: () => void }) => error ? <p className="alert" role="alert">{error} <button type="button" className="link" onClick={retry}>Try again</button></p> : <p className="soft" role="status">Loading…</p>;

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
    }} />{value && !disabled && <button type="button" className="link" onClick={() => onChange('')}>Remove picture</button>}</div>
    {state && <small role="status" className={state === 'up' ? '' : 'bad'}>{state === 'up' ? 'Uploading…' : state}</small>}</div>;
}
function useSave() {
  const [note, setNote] = useState<{ ok: boolean; text: string }>(), [busy, setBusy] = useState(false);
  const run = async (f: () => Promise<unknown>, ok = 'Saved.') => { setBusy(true); setNote(undefined); try { await f(); dirty = false; setNote({ ok: true, text: ok }); return true; } catch (e) { setNote({ ok: false, text: msg(e) }); return false; } finally { setBusy(false); } };
  return { busy, run, clear: () => setNote(undefined), view: <span role="status" className={note?.ok ? 'good' : 'bad'}>{note?.text}</span> };
}
let publicUrl = '';

/* ---------- Posts ---------- */
const KINDS: Record<Kind, [string, string]> = {
  article: ['Article', 'Technical posts, notes, long guides.'],
  announcement: ['Announcement', 'Official news of Noosforge: changes, events, calls for members.'],
  product: ['New product', 'A launch or a large update of a project.'],
  solution: ['Solution', 'A member shows how they solved one specific problem.'],
  member: ['Member news', 'Introduces a new member or thanks somebody for their work.'],
};
/** A starting outline for each kind, so nobody faces an empty page. */
const OUTLINE: Record<Kind, string> = {
  article: '',
  announcement: '# Summary\n\nOne paragraph: what changes, and from when.\n\n# Details\n\n- \n\n# What this means for you\n\n\n# Contact\n\nQuestions are welcome through the Contact page.\n',
  product: '# What it is\n\n\n# The problem it solves\n\n\n# What is in this release\n\n- \n\n# Try it\n\n```console\n$ \n```\n\n# What comes next\n\n- [ ] \n\n# Who built it\n\n',
  solution: '# The problem\n\n\n# The approach\n\n\n# The solution\n\n```text\n(diagram or code)\n```\n\n# Results and limits\n\n\n# What I learned\n\n',
  member: '# Introduction\n\n\n# Working on at Noosforge\n\n\n# A note\n\n',
};
const KindTag = ({ k }: { k: Kind }) => <span className={`tag ${k}`}>{KINDS[k][0]}</span>;
function Create() {
  return <ul className="create">{(Object.keys(KINDS) as Kind[]).map((k) => <li key={k}><a href={`#/new/${k}`}><strong>{KINDS[k][0]}</strong><small>{KINDS[k][1]}</small></a></li>)}</ul>;
}
function Home({ me, n }: { me: Me; n?: Counts }) {
  const admin = me.user.role === 'admin';
  return <><div className="title"><h1>Hello, {me.user.name}</h1></div>
    {admin && n && <ul className="stats"><li><a href="#/inbox"><b>{n.messages}</b><span>Messages to handle</span></a></li><li><a href="#/posts"><b>{n.review}</b><span>Posts to review</span></a></li><li><a href="#/posts"><b>{n.drafts}</b><span>Draft</span></a></li><li><a href="#/members"><b>{n.hidden}</b><span>Hidden members</span></a></li></ul>}
    <h2>What do you want to write?</h2><p className="soft">Pick a kind of post. Each comes with an outline to fill in. Posts by members are reviewed by an admin before they go live. Please write in English.</p><Create />
    <p><a href="#/posts">See all posts</a></p></>;
}
function Posts({ me }: { me: Me }) {
  const { data, error, load } = useLoad<Row[]>('/posts'), [f, setF] = useState<Status | ''>(''), [k, setK] = useState<Kind | ''>('');
  if (!data) return <Wait error={error} retry={load} />;
  const rows = data.filter((r) => (!f || r.status === f) && (!k || r.kind === k)), n = data.filter((r) => r.status === 'review').length;
  return <><div className="title"><h1>Posts</h1><a className="button" href="#/">Write a post</a></div>
    {me.user.role === 'admin' && n > 0 && f !== 'review' && <p className="tip">{n} waiting for your review. <button type="button" className="link" onClick={() => setF('review')}>Show them</button></p>}
    <div className="row"><label htmlFor="f">Status</label><select id="f" value={f} onChange={(e) => setF(e.target.value as Status | '')}><option value="">All</option>{Object.entries(STATUS).map(([x, v]) => <option key={x} value={x}>{v}</option>)}</select>
      <label htmlFor="k">Kind</label><select id="k" value={k} onChange={(e) => setK(e.target.value as Kind | '')}><option value="">All</option>{Object.entries(KINDS).map(([x, v]) => <option key={x} value={x}>{v[0]}</option>)}</select></div>
    {rows.length ? <div className="scroll"><table className="cards"><thead><tr><th>Title</th><th>Kind</th><th>Status</th><th>Author</th><th>Updated</th></tr></thead><tbody>{rows.map((r) => <tr key={r.id}><td className="lead"><a href={`#/posts/${r.id}`}>{r.title_en || r.title_vi}</a>{!!r.pinned && <small>Pinned on the home page</small>}</td><td><KindTag k={r.kind} /></td><td><span className={`status ${r.status}`}>{STATUS[r.status]}</span></td><td data-l="Author">{r.author}</td><td className="num" data-l="Updated">{when(r.updated_at)}</td></tr>)}</tbody></table></div>
      : <p className="soft">{f || k ? 'No post matches this filter.' : 'No posts yet. Start with something you have just learned.'}</p>}</>;
}
/** Phones and small tablets: the sidebar becomes a menu and side panels fold. */
const narrow = matchMedia('(max-width: 60rem)');
const EMPTY: Post = { slug: '', title_vi: '', title_en: '', excerpt_vi: '', excerpt_en: '', body_vi: '', body_en: '', cover: '', tags: [], kind: 'article', project_id: '', pinned: false, status: 'draft', version: 1, can_edit: true };
function Editor({ id, me, kind = 'article' }: { id: string; me: Me; kind?: Kind }) {
  const isNew = id === 'new', [p, setP] = useState<Post | undefined>(isNew ? { ...EMPTY, kind, body_en: OUTLINE[kind] } : undefined), [error, setError] = useState('');
  const names = useLoad<{ id: string; name: string }[]>('/project-names');
  const [html, setHtml] = useState<string>(), [autoSlug, setAuto] = useState(isNew), [tags, setTags] = useState(''), [changed, setChanged] = useState(false), s = useSave(), body = useRef<HTMLTextAreaElement>(null);
  const load = useCallback(() => { if (!isNew) api<Post>(`/posts/${id}`).then((x) => { setP(x); setTags(x.tags.join(', ')); setError(''); }, (e) => setError(msg(e))); }, [id, isNew]);
  useEffect(load, [load]);
  const text = p?.body_en ?? '';
  useEffect(() => { if (html === undefined) return; const t = setTimeout(() => api<{ html: string }>('/preview', 'POST', { text }).then((r) => setHtml(r.html), () => {}), 300); return () => clearTimeout(t); }, [text, html === undefined]);
  if (!p) return <Wait error={error} retry={load} />;
  const admin = me.user.role === 'admin', ro = !p.can_edit || s.busy;
  const mark = () => { dirty = true; setChanged(true); s.clear(); };
  const set = (k: keyof Post) => (v: string) => { mark(); setP((o) => ({ ...o!, [k]: v, ...(autoSlug && k === 'title_en' && { slug: slugify(v) }) })); };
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
    setP((o) => { const b = o!.body_en; return { ...o!, body_en: `${b.slice(0, at)}\n![What the picture shows](${u})\n${b.slice(at)}` }; }); setChanged(true);
  }, 'Picture added. Describe what it shows, then save.').then((ok) => { if (ok) dirty = true; }); };
  return <form onSubmit={(e) => { e.preventDefault(); if (!ro) void s.run(store); }}>
    <p><a href="#/posts">All posts</a></p>
    <div className="title"><h1>{isNew ? `Write: ${KINDS[p.kind][0]}` : p.title_en || p.title_vi}</h1><KindTag k={p.kind} /><span className={`status ${p.status}`}>{STATUS[p.status]}</span></div>
    {!p.can_edit && <p className="tip">This post is live, so only an admin can change it.</p>}
    <div className="editor"><div>
      <Field label="Title" value={p.title_en} onChange={set('title_en')} max={200} disabled={ro} />
      <Field label="Summary" hint="One or two sentences, shown in lists and when the link is shared." value={p.excerpt_en} onChange={set('excerpt_en')} area rows={2} max={400} disabled={ro} />
      <div className="field"><div className="row between"><label htmlFor="body">Text</label><span className="row"><label className={`link file${ro ? ' off' : ''}`}>Add a picture<input type="file" accept="image/png,image/jpeg,image/webp" disabled={ro} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void addImage(f); }} /></label><button type="button" className="link" aria-pressed={html !== undefined} onClick={() => setHtml(html === undefined ? '' : undefined)}>{html === undefined ? 'Preview' : 'Close preview'}</button></span></div>
        <div className={html === undefined ? '' : 'split'}><textarea id="body" ref={body} className="body" value={text} onChange={(e) => set('body_en')(e.target.value)} disabled={ro} aria-describedby="md" />
          {html !== undefined && <div className="preview" aria-label="Preview" dangerouslySetInnerHTML={{ __html: html || '<p>Nothing written yet.</p>' }} />}</div>
        <small id="md">Markdown: # section, ## smaller section, **bold**, [text](https://link), - list, - [ ] to do, ```console for commands, ```text for diagrams, &gt; **Note:** for a note. Sections become the table of contents.</small></div>
    </div><aside><details className="setup" open={!narrow.matches || undefined}><summary>Settings of this post</summary><div>
      <div className="field"><label htmlFor="kind">Kind</label><select id="kind" value={p.kind} disabled={ro} onChange={(e) => set('kind')(e.target.value)}>{Object.entries(KINDS).map(([x, v]) => <option key={x} value={x}>{v[0]}</option>)}</select><small>{KINDS[p.kind][1]}</small></div>
      <div className="field"><label htmlFor="proj">Project</label><select id="proj" value={p.project_id} disabled={ro} onChange={(e) => set('project_id')(e.target.value)}><option value="">No project</option>{(names.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><small>The post also shows on the page of that project.</small></div>
      {admin && <label className="check"><input type="checkbox" checked={p.pinned} disabled={ro} onChange={(e) => { mark(); setP((o) => ({ ...o!, pinned: e.target.checked })); }} />Pin to the top of the home page</label>}
      <Field label="Address" hint={`${publicUrl}/en/posts/${p.slug || '…'}`} value={p.slug} onChange={(v) => { setAuto(false); set('slug')(v); }} max={100} disabled={ro} />
      <Field label="Tags" hint="Separated by commas, 8 at most." value={tags} onChange={(v) => { mark(); setTags(v); }} disabled={ro} />
      <ImageField label="Cover picture" value={p.cover} onChange={set('cover')} disabled={ro} />
      {p.status === 'published' && <p><a href={`${publicUrl}/en/posts/${p.slug}`} target="_blank" rel="noreferrer">Open it on the website</a></p>}
      {p.can_edit && !isNew && <p><button type="button" className="link danger" disabled={s.busy} onClick={() => { if (confirm('Delete this post for good? It cannot be restored.')) void s.run(async () => { await api(`/posts/${id}`, 'DELETE'); dirty = false; go('/posts'); }); }}>Delete post</button></p>}
    </div></details></aside></div>
    {p.can_edit && <div className="bar"><button className={admin || p.status === 'review' ? 'plain' : ''} disabled={s.busy}>{p.status === 'published' ? 'Save and update the website' : 'Save'}</button>
      {!admin && p.status === 'draft' && <button type="button" className="plain" disabled={s.busy} onClick={() => status('review', 'Sent. An admin will read it.')}>Send for review</button>}
      {admin && p.status !== 'published' && <button type="button" disabled={s.busy} onClick={() => status('published', 'Published.')}>Publish</button>}
      {p.status !== 'draft' && <button type="button" className="plain" disabled={s.busy} onClick={() => status('draft', p.status === 'published' ? 'Taken off the website.' : 'Back to draft.')}>{p.status === 'published' ? 'Take off the website' : 'Back to draft'}</button>}
      {s.view}</div>}
  </form>;
}

/* ---------- Members, projects, site text, log ---------- */
function Edit<T extends object>({ item, path, method = 'PUT', done, children }: { item: T; path: string; method?: string; done: () => void; children: (v: T, set: (k: keyof T) => (x: never) => void) => ReactNode }) {
  const [v, setV] = useState(item), s = useSave();
  const submit = async (e: FormEvent) => { e.preventDefault(); if (await s.run(() => api(path, method, v))) done(); };
  return <form className="panel" onSubmit={submit}>{children(v, (k) => (x) => { dirty = true; s.clear(); setV((o) => ({ ...o, [k]: x })); })}
    <div className="row"><button disabled={s.busy}>Save</button><button type="button" className="plain" onClick={() => { if (leaveOk()) { dirty = false; done(); } }}>Close</button>{s.view}</div></form>;
}
const Check = ({ label, value, onChange }: { label: string; value: unknown; onChange: (v: boolean) => void }) => <label className="check"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
const Order = ({ value, onChange }: { value: number; onChange: (v: number) => void }) => <Field label="Order" hint="Small numbers come first." type="number" value={String(value)} onChange={(x) => onChange(Math.max(0, Math.trunc(Number(x)) || 0))} />;
type Setter = (x: never) => void;
const str = (f: Setter) => f as unknown as (v: string) => void;

function Members({ me }: { me: Me }) {
  const { data, error, load } = useLoad<Member[]>('/members'), [open, setOpen] = useState<number>(), [name, setName] = useState(''), s = useSave();
  if (!data) return <Wait error={error} retry={load} />;
  const add = (e: FormEvent) => { e.preventDefault(); void s.run(async () => { const r = await api<{ id: number }>('/members', 'POST', { name }); setName(''); load(); setOpen(r.id); }, 'Added. Fill in the profile, then switch it on.'); };
  return <><div className="title"><h1>Members</h1><a className="button plain" href="/api/auth/login">Sync from GitHub</a></div>
    <p className="soft">Members of the GitHub organisation are synced each time an admin signs in. People without a GitHub account can be added by hand below. Everybody is hidden until you switch them on. Publish personal details only if that person agrees.</p>
    <form className="row" onSubmit={add}><label htmlFor="newm">Add a member by hand</label><input id="newm" className="grow" value={name} maxLength={100} placeholder="Full name" onChange={(e) => setName(e.target.value)} /><button className="plain" disabled={s.busy || !name.trim()}>Add</button>{s.view}</form>
    {!data.length && <p className="soft">Nobody here yet. Press "Sync from GitHub".</p>}
    <ul className="list">{data.map((m) => <li key={m.github_id}><div className="item">{(m.photo || m.avatar || m.github) && <img src={m.photo || m.avatar || `https://github.com/${m.github}.png?size=96`} alt="" />}<div><strong>{m.name || m.login}</strong><small>{m.login ? `@${m.login}` : m.github ? `@${m.github}, added by hand` : 'Added by hand'}{m.role_en && `, ${m.role_en}`}</small></div>
      <span className={`status ${m.visible ? 'published' : 'draft'}`}>{!m.in_org ? 'Left the organisation' : m.visible ? 'Shown' : 'Hidden'}</span>{!!m.in_org && <button type="button" className="link" aria-expanded={open === m.github_id} onClick={() => { if (leaveOk()) { dirty = false; setOpen(open === m.github_id ? undefined : m.github_id); } }}>Edit</button>}
      {m.github_id < 0 && <button type="button" className="link danger" onClick={() => { if (confirm(`Remove ${m.name} from the members?`)) void s.run(async () => { await api(`/members/${m.github_id}`, 'DELETE'); load(); }, 'Deleted.'); }}>Delete</button>}</div>
      {open === m.github_id && <Edit item={{ ...m, visible: !!m.visible }} path={`/members/${m.github_id}`} done={() => { setOpen(undefined); load(); }}>{(v, set) => <><div className="two">
        <Field label="Name shown" value={v.name} onChange={str(set('name'))} max={100} /><ImageField label={m.login || v.github ? 'Picture (empty: the one from GitHub)' : 'Picture'} value={v.photo} onChange={str(set('photo'))} />
        <Field label="Role" value={v.role_en} onChange={str(set('role_en'))} max={100} />
        <Field label="Field, or what they are building" hint="One short line, e.g. Rust, distributed systems." value={v.focus_en} onChange={str(set('focus_en'))} max={160} />
        <Field label="Major" hint="e.g. Information Security." value={v.major_en} onChange={str(set('major_en'))} max={120} />
        <Field label="University" value={v.school_en} onChange={str(set('school_en'))} max={160} />
        <Field label="Class of" hint="Expected year of graduation, e.g. 2027." value={v.class_of} onChange={str(set('class_of'))} max={20} />{m.github_id < 0 ? <Field label="GitHub account" hint="Only the account name, without https://github.com/. The GitHub picture is used if there is no other one." value={v.github} onChange={str(set('github'))} max={39} /> : <div className="field"><label>GitHub account</label><p className="soft">@{m.login}, synced from the organisation.</p></div>}
        <Field label="About" value={v.bio_en} onChange={str(set('bio_en'))} area max={600} />
        <Field label="Email (public)" hint="Leave empty to show none." type="email" value={v.email} onChange={str(set('email'))} max={200} /><Field label="Personal website" hint="Starts with https://" value={v.website} onChange={str(set('website'))} />
        <Field label="LinkedIn" hint="Starts with https://" value={v.linkedin} onChange={str(set('linkedin'))} /><Field label="Facebook" hint="Starts with https://" value={v.facebook} onChange={str(set('facebook'))} />
        <Field label="Another link" hint="Starts with https://" value={v.link} onChange={str(set('link'))} /><Order value={v.position} onChange={set('position') as unknown as (n: number) => void} /></div><Check label="Show on the website" value={v.visible} onChange={set('visible') as unknown as (b: boolean) => void} /></>}</Edit>}</li>)}</ul></>;
}
function GalleryField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [state, setState] = useState(''), id = useId(), full = value.length >= 12;
  return <div className="field"><label htmlFor={id}>Screenshots ({value.length}/12)</label>
    {value.length > 0 && <ul className="shots">{value.map((u, i) => <li key={u}><img className="thumb" src={u.startsWith('/img/') ? publicUrl + u : u} alt={`Picture ${i + 1}`} />
      <span className="row">{i > 0 && <button type="button" className="link" onClick={() => onChange(value.map((x, j) => (j === i - 1 ? u : j === i ? value[i - 1]! : x)))}>Move up</button>}<button type="button" className="link danger" onClick={() => onChange(value.filter((_, j) => j !== i))}>Remove picture</button></span></li>)}</ul>}
    <input id={id} type="file" multiple accept="image/png,image/jpeg,image/webp" disabled={state === 'up' || full} onChange={async (e) => {
      const files = [...(e.target.files ?? [])].slice(0, 12 - value.length); e.target.value = ''; if (!files.length) return; setState('up');
      const done: string[] = [];
      try { for (const f of files) done.push(await upload(f)); setState(''); } catch (x) { setState(msg(x)); }
      if (done.length) onChange([...value, ...done]);
    }} />
    <small>Real pictures of the product, with sample data. You can pick several at once.</small>
    {state && <small role="status" className={state === 'up' ? '' : 'bad'}>{state === 'up' ? 'Uploading…' : state}</small>}</div>;
}
function Contributors({ all, value, onChange }: { all: Member[]; value: Link[]; onChange: (v: Link[]) => void }) {
  const set = (id: number, k: 'role_en', x: string) => onChange(value.map((l) => (l.member_id === id ? { ...l, [k]: x } : l)));
  return <fieldset className="field"><legend>Contributors</legend>{!all.length && <small>No members yet. Add them under Members.</small>}
    {all.map((m) => { const cur = value.find((l) => l.member_id === m.github_id); return <div key={m.github_id} className="pick">
      <Check label={`${m.name || m.login}${m.visible ? '' : ' (hidden)'}`} value={!!cur} onChange={(on) => onChange(on ? [...value, { member_id: m.github_id, role_vi: '', role_en: '' }] : value.filter((l) => l.member_id !== m.github_id))} />
      {cur && <div className="two"><Field label="Role in the project" value={cur.role_en} onChange={(x) => set(m.github_id, 'role_en', x)} max={100} /></div>}</div>; })}</fieldset>;
}
const PROJECT_STATUS: [string, string][] = [['', 'Not stated'], ['active', 'Active'], ['prototype', 'Prototype'], ['research', 'Research'], ['paused', 'Paused']];
const NEW_PROJECT: Project = { id: '', name: '', summary_vi: '', summary_en: '', image: '', repo: '', site: '', body_vi: '', body_en: '', video: '', gallery: [], process_vi: '', process_en: '', status: '', stack: '', members: [], visible: true, position: 100 };
function Projects() {
  const { data, error, load } = useLoad<Project[]>('/projects'), people = useLoad<Member[]>('/members'), [open, setOpen] = useState<string>(), [err, setErr] = useState('');
  if (!data) return <Wait error={error} retry={load} />;
  const close = () => { setOpen(undefined); load(); }, toggle = (id: string) => { if (leaveOk()) { dirty = false; setOpen(open === id ? undefined : id); } };
  const form = (p: Project, isNew: boolean) => <Edit item={{ ...p, visible: !!p.visible }} path={isNew ? '/projects' : `/projects/${p.id}`} method={isNew ? 'POST' : 'PUT'} done={close}>{(v, set) => <><div className="two">
    {isNew && <Field label="Project id" hint="Lower case letters, numbers and hyphens. Cannot be changed later." value={v.id} onChange={str(set('id'))} max={60} />}<Field label="Name" value={v.name} onChange={str(set('name'))} max={80} />
    <Field label="Short description" value={v.summary_en} onChange={str(set('summary_en'))} area max={400} />
    <Field label="Link to the source code" hint="Leave empty if it is not public." value={v.repo} onChange={str(set('repo'))} /><Field label="Link to the website or demo" value={v.site} onChange={str(set('site'))} />
    <ImageField label="Cover picture" value={v.image} onChange={str(set('image'))} /><Field label="Link to a demo video" hint="YouTube or Vimeo. Shown on the page of the project." value={v.video} onChange={str(set('video'))} />
    <div className="field"><label htmlFor={`st-${p.id}`}>Status</label><select id={`st-${p.id}`} value={v.status} onChange={(e) => str(set('status'))(e.target.value)}>{PROJECT_STATUS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></div>
    <Field label="Technology" hint="Separated by commas, e.g. Rust, QUIC, React." value={v.stack} onChange={str(set('stack'))} max={300} /></div>
    <GalleryField value={v.gallery} onChange={set('gallery') as unknown as (g: string[]) => void} />
    <div className="two"><Field label="Overview" hint="Markdown. What it is, for whom, and what it can do." value={v.body_en} onChange={str(set('body_en'))} area rows={10} max={8000} />
      <Field label="How it is built" hint="Markdown. Architecture, how to run it, how to contribute." value={v.process_en} onChange={str(set('process_en'))} area rows={10} max={8000} /></div>
    <Contributors all={(people.data ?? []).filter((m) => m.in_org)} value={v.members} onChange={set('members') as unknown as (l: Link[]) => void} />
    <div className="two"><Order value={v.position} onChange={set('position') as unknown as (n: number) => void} /><Check label="Show on the website" value={v.visible} onChange={set('visible') as unknown as (b: boolean) => void} /></div></>}</Edit>;
  return <><div className="title"><h1>Projects</h1><button type="button" onClick={() => toggle('+')}>Add a project</button></div>{err && <p className="alert" role="alert">{err}</p>}{open === '+' && form(NEW_PROJECT, true)}
    {!data.length && <p className="soft">No projects yet.</p>}
    <ul className="list">{data.map((p) => <li key={p.id}><div className="item"><div><strong>{p.name}</strong><small>{p.summary_en}</small><small>{p.gallery.length} pictures · {p.members.length} contributors{p.video && ' · video'}{!p.body_en && ' · no overview yet'}</small></div><span className={`status ${p.visible ? 'published' : 'draft'}`}>{p.visible ? 'Shown' : 'Hidden'}</span>
      {!!p.visible && <a href={`${publicUrl}/en/projects/${p.id}`} target="_blank" rel="noreferrer">Open page</a>}<button type="button" className="link" aria-expanded={open === p.id} onClick={() => toggle(p.id)}>Edit</button><button type="button" className="link danger" onClick={() => { if (confirm(`Delete the project ${p.name} from the website? The repository on GitHub is not touched.`)) api(`/projects/${p.id}`, 'DELETE').then(() => { setErr(''); load(); }, (e) => setErr(msg(e))); }}>Delete</button></div>{open === p.id && form(p, false)}</li>)}</ul></>;
}
const KIND: Record<Message['kind'], string> = { general: 'General', partner: 'Partnership', security: 'Security report' };
function Inbox({ changed }: { changed: () => void }) {
  const { data, error, load } = useLoad<Message[]>('/messages'), [open, setOpen] = useState<string>(), [f, setF] = useState<Message['kind'] | ''>(''), s = useSave();
  if (!data) return <Wait error={error} retry={load} />;
  const act = (run: () => Promise<unknown>, ok: string) => void s.run(async () => { await run(); load(); changed(); }, ok);
  const rows = data.filter((m) => !f || m.kind === f), fresh = data.filter((m) => m.status === 'new').length;
  return <><div className="title"><h1>Inbox</h1>{s.view}</div>
    <p className="soft">Messages sent from the Contact page. {fresh ? `${fresh} still to handle.` : 'Nothing is waiting.'} They are deleted after 12 months; delete them earlier once they are dealt with.</p>
    <div className="row"><label htmlFor="mk">Kind</label><select id="mk" value={f} onChange={(e) => setF(e.target.value as Message['kind'] | '')}><option value="">All</option>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
    {!rows.length && <p className="soft">No messages{f && ' of this kind'} yet.</p>}
    <ul className="list">{rows.map((m) => <li key={m.id}><div className="item"><div><strong>{m.name}</strong><small>{m.email}{m.org && `, ${m.org}`}</small><small>{when(m.created_at)}{m.lang === 'vi' && ' · in Vietnamese'}</small></div>
      <span className={`status ${m.kind === 'security' ? 'danger' : 'review'}`}>{KIND[m.kind]}</span><span className={`status ${m.status === 'new' ? 'review' : 'published'}`}>{m.status === 'new' ? 'To handle' : 'Handled'}</span>
      <button type="button" className="link" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? undefined : m.id)}>{open === m.id ? 'Close' : 'Read'}</button></div>
      {open === m.id && <div className="panel"><p className="message">{m.body}</p><div className="row">
        <a className="button plain" href={`mailto:${m.email}?subject=${encodeURIComponent('Re: Noosforge')}`}>Reply by email</a>
        <button type="button" className="plain" disabled={s.busy} onClick={() => act(() => api(`/messages/${m.id}`, 'PUT', { status: m.status === 'new' ? 'handled' : 'new' }), 'Updated.')}>{m.status === 'new' ? 'Mark as handled' : 'Reopen'}</button>
        <button type="button" className="link danger" disabled={s.busy} onClick={() => { if (confirm('Delete this message for good? It cannot be restored.')) act(() => api(`/messages/${m.id}`, 'DELETE'), 'Deleted.'); }}>Delete</button></div></div>}</li>)}</ul></>;
}
function Settings() {
  const { data, setData, error, load } = useLoad<Record<string, string>>('/settings'), s = useSave();
  if (!data) return <Wait error={error} retry={load} />;
  const f = (k: string, label: string, max: number, area = false) => <Field label={label} value={data[k] ?? ''} onChange={(v) => { dirty = true; s.clear(); setData({ ...data, [k]: v }); }} max={max} area={area} rows={4} />;
  return <form onSubmit={(e) => { e.preventDefault(); void s.run(() => api('/settings', 'PUT', data), 'Saved. The website updates within about a minute.'); }}><h1>Site text</h1>
    <div className="two">{f('motto_en', 'Motto', 120)}{f('intro_en', 'Introduction', 800, true)}{f('join_en', 'Invitation to join', 800, true)}{f('email', 'Contact email (public, may be empty)', 200)}{f('form_url', 'Google Form to apply (https://, may be empty)', 500)}{f('facebook_url', 'Facebook link (https://, may be empty)', 500)}{f('location_en', 'Location, e.g. Vietnam', 120)}</div>
    <div className="bar"><button disabled={s.busy}>Save</button>{s.view}</div></form>;
}
const ACTION: Record<string, string> = { login: 'Signed in', 'post.create': 'Created a post', 'post.update': 'Changed a post', 'post.delete': 'Deleted a post', 'post.draft': 'Moved a post back to draft', 'post.review': 'Sent a post for review', 'post.published': 'Published a post', 'member.update': 'Changed a member', 'member.create': 'Added a member', 'member.delete': 'Deleted a member', 'message.handled': 'Handled a message', 'message.new': 'Reopened a message', 'message.delete': 'Deleted a message', 'project.create': 'Added a project', 'project.update': 'Changed a project', 'project.delete': 'Deleted a project', 'settings.update': 'Changed the site text' };
function Log() {
  const { data, error, load } = useLoad<{ at: string; login: string; action: string; target: string }[]>('/audit');
  if (!data) return <Wait error={error} retry={load} />;
  return <><h1>Log</h1><p className="soft">The latest 200 actions.</p><div className="scroll"><table className="cards"><thead><tr><th>Action</th><th>By</th><th>Time</th></tr></thead><tbody>{data.map((r, i) => <tr key={i}><td className="lead">{ACTION[r.action] ?? r.action}{r.target && <small>{r.target}</small>}</td><td data-l="By">{r.login}</td><td className="num" data-l="Time">{when(r.at)}</td></tr>)}</tbody></table></div></>;
}

/* ---------- Shell ---------- */
const LOGIN_ERR: Record<string, string> = { not_member: 'This GitHub account is not in the organisation Noosforge-Laboratory. If you were invited, accept the invitation on GitHub and sign in again.', expired: 'This sign-in has expired. Try again.', github: 'GitHub did not answer as expected. Try again in a few minutes.', not_configured: 'GitHub sign-in is not set up on the server.' };
function Login({ error }: { error?: string }) {
  const q = new URLSearchParams(location.search).get('error') ?? '';
  return <main className="login"><span className="logo" aria-hidden="true" /><h1>Noosforge Admin</h1><p>Where the members of Noosforge write posts and manage the website.</p>{(error || LOGIN_ERR[q]) && <p className="alert" role="alert">{error || LOGIN_ERR[q]}</p>}<a className="button" href="/api/auth/login">Sign in with GitHub</a></main>;
}
function App() {
  const [me, setMe] = useState<Me | null>(), [n, setN] = useState<Counts>(), [err, setErr] = useState(''), [route, setRoute] = useState(location.hash.slice(1) || '/'), cur = useRef(location.hash), [menu, setMenu] = useState(false), body = useRef<HTMLElement>(null);
  useEffect(() => { setMenu(false); }, [route]);
  useEffect(() => { if (body.current) body.current.inert = menu; document.documentElement.classList.toggle('menu-open', menu); if (!menu) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [menu]);
  useEffect(() => { api<Me>('/me').then((m) => { setCsrf(m.csrf); publicUrl = m.publicUrl; setMe(m); }, (e: Error & { status?: number }) => { if (e.status !== 401) setErr(e.message); setMe(null); }); }, []);
  useEffect(() => { const h = () => { if (location.hash === cur.current) return; if (!leaveOk()) { history.replaceState(null, '', cur.current || '#/posts'); return; } dirty = false; cur.current = location.hash; setRoute(location.hash.slice(1) || '/'); scrollTo(0, 0); }; addEventListener('hashchange', h); return () => removeEventListener('hashchange', h); }, []);
  const count = useCallback(() => { api<Counts>('/overview').then(setN, () => undefined); }, []);
  useEffect(() => { if (me?.user.role === 'admin') count(); }, [me, route, count]);
  if (me === undefined) return <p className="login soft" role="status">Loading…</p>;
  if (!me) return <Login error={err} />;
  const admin = me.user.role === 'admin', nav = [['/', 'Overview'], ['/posts', 'Posts'], ...(admin ? [['/inbox', n?.messages ? `Inbox (${n.messages})` : 'Inbox'], ['/members', 'Members'], ['/projects', 'Projects'], ['/settings', 'Site text'], ['/log', 'Log']] : [])] as [string, string][];
  const id = route.match(/^\/posts\/([\w-]+)$/)?.[1], fresh = route.match(/^\/new\/(article|announcement|product|solution|member)$/)?.[1] as Kind | undefined;
  const page = fresh ? <Editor key={`new-${fresh}`} id="new" me={me} kind={fresh} /> : id ? <Editor key={id} id={id} me={me} /> : route === '/' ? <Home me={me} n={n} /> : admin && route === '/inbox' ? <Inbox changed={count} /> : admin && route === '/members' ? <Members me={me} /> : admin && route === '/projects' ? <Projects /> : admin && route === '/settings' ? <Settings /> : admin && route === '/log' ? <Log /> : <Posts me={me} />;
  const on = (h: string) => (h === '/' ? route === '/' : route.startsWith(h) || (h === '/posts' && route.startsWith('/new/')));
  return <div className="shell"><header><a className="brand" href="#/"><span className="logo" aria-hidden="true" />Noosforge</a><span className="here">{nav.find(([h]) => on(h))?.[1]}</span><button type="button" className={menu ? 'menu-btn x' : 'menu-btn'} aria-expanded={menu} aria-controls="drawer" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu(!menu)}><span /><span /></button>
    <div id="drawer" className={menu ? 'drawer open' : 'drawer'}><nav aria-label="Admin">{nav.map(([h, n]) => <a key={h} href={`#${h}`} aria-current={on(h) ? 'page' : undefined} onClick={() => setMenu(false)}>{n}</a>)}</nav>
    <div className="who"><a href={publicUrl} target="_blank" rel="noreferrer">Open the website</a><span>{me.user.name}<small>{admin ? 'Admin' : 'Member'}</small></span><button type="button" className="link" onClick={() => { if (leaveOk()) { dirty = false; api('/auth/logout', 'POST').finally(() => location.assign('/')); } }}>Sign out</button></div></div></header><main ref={body}>{page}</main></div>;
}
createRoot(document.getElementById('root')!).render(<App />);
