/** Policy pages. `{{email}}` and `{{contact}}` are filled in when the page is rendered. */
export type PolicyId = 'privacy' | 'disclosure' | 'conduct' | 'terms';
export const UPDATED = '2026-12-17';
type Doc = { title: string; lede: string; body: string };
export const POLICIES: Record<PolicyId, Doc> = {
  privacy: { title: 'Privacy', lede: 'What this website collects, why, and how to have it removed.', body: `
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
  disclosure: { title: 'Vulnerability disclosure policy', lede: 'How to tell us about a security problem in something Noosforge runs or publishes.', body: `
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
  conduct: { title: 'Code of conduct', lede: 'How we treat each other, in the repositories, in reviews and anywhere Noosforge meets.', body: `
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
  terms: { title: 'Terms of use', lede: 'The few rules that apply when you read this site or use what we publish.', body: `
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
};
