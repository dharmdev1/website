import { h, safeHref, text, list, isExternal } from '../core/dom.js';

export function renderContact({ contact }) {
  const email = text(contact.email).trim();
  const copyLabel = text(contact.copyLabel, 'Copy email');
  const copied = text(contact.copiedLabel, 'Copied');

  const copyBtn = h('button', {
    class: 'btn light',
    type: 'button',
    async onClick() {
      let ok = false;
      try { await navigator.clipboard.writeText(email); ok = true; } catch { /* fall through */ }
      copyBtn.textContent = ok ? copied : 'Select and copy';
      setTimeout(() => { copyBtn.textContent = copyLabel; }, 2000);
    },
  }, copyLabel);

  return h('section', { class: 'sec', id: 'contact' },
    h('div', { class: 'wrap' },
      h('div', { class: 'contact' },
        h('div', {},
          h('h2', {}, text(contact.heading)),
          contact.text ? h('p', {}, text(contact.text)) : null),
        h('div', {},
          email ? h('div', { class: 'mail' }, h('code', {}, email), copyBtn) : null,
          email && contact.mailLabel
            ? h('a', { class: 'mail-link', href: `mailto:${email}` }, text(contact.mailLabel))
            : null,
          h('div', { class: 'links' }, list(contact.links).map((l) =>
            h('a', {
              href: safeHref(l.href),
              ...(isExternal(l.href) ? { target: '_blank', rel: 'noopener noreferrer' } : {}),
            }, text(l.label))))))));
}
