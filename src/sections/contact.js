import { h, safeHref, text, list, isExternal } from '../core/dom.js';

const preview = () => document.documentElement.classList.contains('is-preview');

function renderForm(contact) {
  const f = contact.form || {};
  if (f.enabled === false || !contact.form) return null;

  const status = h('p', { class: 'form-status', role: 'status', 'aria-live': 'polite' });
  const name = h('input', { id: 'cf-name', name: 'name', type: 'text', required: true, maxlength: '100', autocomplete: 'name' });
  const email = h('input', { id: 'cf-email', name: 'email', type: 'email', required: true, maxlength: '200', autocomplete: 'email' });
  const message = h('textarea', { id: 'cf-message', name: 'message', required: true, maxlength: '4000', rows: '5' });
  // Honest visitors never see this field; bots fill it in and get silently dropped.
  const trap = h('input', { name: 'website', type: 'text', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
  const submit = h('button', { class: 'btn light', type: 'submit' }, text(f.submitLabel, 'Send message'));

  const form = h('form', {
    class: 'cform', novalidate: false,
    async onSubmit(e) {
      e.preventDefault();
      status.className = 'form-status';
      if (preview()) { status.textContent = 'Sending is switched off in the admin preview.'; return; }
      submit.disabled = true;
      submit.textContent = text(f.sendingLabel, 'Sending…');
      status.textContent = '';
      try {
        const res = await fetch(text(f.endpoint, '/api/contact'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: name.value, email: email.value, message: message.value, website: trap.value }),
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        status.classList.add('ok');
        status.textContent = text(f.successMessage, 'Thanks! Your message was sent.');
      } catch {
        status.classList.add('bad');
        status.textContent = text(f.errorMessage, 'The message could not be sent.');
      } finally {
        submit.disabled = false;
        submit.textContent = text(f.submitLabel, 'Send message');
      }
    },
  },
  h('div', { class: 'cf-row' },
    h('div', {}, h('label', { for: 'cf-name' }, text(f.nameLabel, 'Your name')), name),
    h('div', {}, h('label', { for: 'cf-email' }, text(f.emailLabel, 'Your email')), email)),
  h('div', {}, h('label', { for: 'cf-message' }, text(f.messageLabel, 'Message')), message),
  h('div', { class: 'cf-trap' }, trap),
  h('div', { class: 'cf-actions' }, submit, status));

  return h('div', { class: 'cform-wrap' }, f.heading ? h('h3', {}, text(f.heading)) : null, form);
}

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
            }, text(l.label))))),
        renderForm(contact))));
}
