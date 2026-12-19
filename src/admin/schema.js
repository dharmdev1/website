// Editor hints. The editor builds its forms from the JSON itself, so every field is editable.
// Hints only make some fields friendlier (dropdowns, sliders, long text, templates for new items).
// Keys are field paths; array positions are written as [].

const ROLE = [['dev', 'Developer'], ['design', 'Designer'], ['qa', 'QA']];
const ROLE_OR_NONE = [['', 'No color (plain text)'], ...ROLE];

export const FILES = [
  { id: 'site', label: 'Site and hero', help: 'Name, navigation, section order, hero text and the three role panels.' },
  { id: 'projects', label: 'Projects', help: 'Your work cards and the filter buttons.' },
  { id: 'skills', label: 'Skills', help: 'The three skill groups.' },
  { id: 'experience', label: 'Experience', help: 'Your timeline.' },
  { id: 'contact', label: 'Contact', help: 'Email, links and the closing message.' },
  { id: 'theme', label: 'Appearance', help: 'Colors, default light or dark mode and the 3D background.' },
];

export const BACKGROUNDS = [
  ['none', 'None'], ['network', 'Network'], ['particles', 'Particles'], ['waves', 'Waves'], ['starfield', 'Starfield'],
  ['knot', 'Wireframe knot'], ['galaxy', 'Galaxy'], ['matrix', 'Matrix rain'], ['terrain', 'Synthwave'],
  ['aurora', 'Aurora'], ['cubes', 'Cube city'], ['helix', 'DNA helix'], ['robot', 'Robot'], ['space', 'Space'],
];

export const HINTS = {
  site: {
    'meta.title': { label: 'Browser tab title' },
    'meta.description': { textarea: true, label: 'Search engine description' },
    'meta.language': { label: 'Language code', help: 'For example en, ne, hi.' },
    'brand.name': { label: 'Your name' },
    'nav': { template: { label: 'New link', href: '#work' } },
    'nav[].href': { help: 'Use #work to jump to a section, or a full https:// link.' },
    'layout': { template: { id: 'work', enabled: true }, label: 'Sections (order = page order)' },
    'layout[].id': { enum: [['hero', 'Hero'], ['work', 'Projects'], ['skills', 'Skills'], ['experience', 'Experience'], ['contact', 'Contact']] },
    'layout[].enabled': { label: 'Show this section' },
    'hero.headline': { template: { text: '', role: '' }, label: 'Headline pieces', help: 'The headline is built from pieces. Give a piece a role to color it.' },
    'hero.headline[].role': { enum: ROLE_OR_NONE, label: 'Color' },
    'hero.lead': { textarea: true },
    'hero.photo': { label: 'Your photo' },
    'hero.photo.enabled': { label: 'Show my photo' },
    'hero.photo.image': { image: true, label: 'Photo', help: 'Upload a square-ish portrait. It goes live when you publish.' },
    'hero.photo.alt': { label: 'Photo description (for screen readers)' },
    'hero.photo.size': { enum: [['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']], label: 'Size' },
    'hero.photo.shape': { enum: [['circle', 'Circle'], ['rounded', 'Rounded square']], label: 'Shape' },
    'hero.ctas': { template: { label: 'Button', href: '#contact', style: 'solid' }, label: 'Buttons' },
    'hero.ctas[].style': { enum: [['solid', 'Filled'], ['ghost', 'Outline']] },
    'hero.stats': { template: { value: '0', label: '' } },
    'hero.console.dev.code': { code: true, label: 'Code shown in the panel' },
    'hero.console.design.swatches': { template: { hex: '#888888' } },
    'hero.console.design.specimen.text': { textarea: true },
    'hero.console.qa.tests': { template: { status: 'pass', name: '', time: '0.0s' } },
    'hero.console.qa.tests[].status': { enum: [['pass', 'Pass'], ['fail', 'Fail']] },
    'hero.console.qa.bug': { textarea: true },
    'footer.text': { help: '{year} is replaced with the current year.' },
  },
  projects: {
    'filters': { template: { id: 'dev', label: 'Filter' }, help: 'Keep "all" first. Other ids must match a role: dev, design or qa.' },
    'items': {
      label: 'Projects',
      template: {
        title: 'New project', summary: '', roles: ['dev'], result: '', linkLabel: 'Case study →', href: '',
        thumb: { kind: 'browser', image: '', alt: '' },
      },
    },
    'items[].summary': { textarea: true },
    'items[].roles': { multi: ROLE, label: 'Roles I played' },
    'items[].href': { label: 'Link', help: 'Leave empty to hide the link.' },
    'items[].thumb.kind': { enum: [['browser', 'Browser window'], ['phone', 'Phone'], ['report', 'Test report'], ['system', 'Design system']], label: 'Drawn preview style' },
    'items[].thumb.image': { image: true, label: 'Image', help: 'For example assets/img/uploads/shot.png (or upload here). Leave empty to use the drawn preview.' },
    'note': { textarea: true },
  },
  skills: {
    'groups': { template: { role: 'dev', title: 'New group', blurb: '', items: [] } },
    'groups[].role': { enum: ROLE, label: 'Color' },
    'groups[].items': { label: 'Skills', template: '' },
  },
  experience: {
    'items': { template: { when: '', title: '', org: '', text: '' } },
    'items[].text': { textarea: true },
  },
  contact: {
    'text': { textarea: true },
    'email': { label: 'Email address' },
    'links': { template: { label: '', href: 'https://' } },
    'form': { label: 'Contact form (sends email to you)' },
    'form.enabled': { label: 'Show the contact form' },
    'form.endpoint': { label: 'Send address', help: 'Leave as /api/contact. The email goes to the address you set in Cloudflare (see README).' },
  },
  theme: {
    'defaultMode': { enum: [['dark', 'Dark'], ['light', 'Light'], ['system', 'Follow the visitor system']], label: 'Default mode', help: 'Visitors can still switch, and their choice is remembered.' },
    'allowToggle': { label: 'Show the light / dark button' },
    'colors.dev.light': { label: 'Developer color (light mode)' },
    'colors.dev.dark': { label: 'Developer color (dark mode)' },
    'colors.design.light': { label: 'Designer color (light mode)' },
    'colors.design.dark': { label: 'Designer color (dark mode)' },
    'colors.qa.light': { label: 'QA color (light mode)' },
    'colors.qa.dark': { label: 'QA color (dark mode)' },
    'background': { label: '3D background' },
    'background.type': {
      label: 'Style',
      enum: BACKGROUNDS,
    },
    'background.speed': { range: [0, 4, 0.1], label: 'Animation speed' },
    'background.density': { range: [0.2, 2.5, 0.1], label: 'Amount of objects' },
    'background.intensity': { range: [0, 1, 0.05], label: 'Brightness' },
    'background.interactive': { label: 'Reacts to the mouse' },
    'background.colors.dark.a': { label: 'Dark mode: main color' },
    'background.colors.dark.b': { label: 'Dark mode: second color' },
    'background.colors.light.a': { label: 'Light mode: main color' },
    'background.colors.light.b': { label: 'Light mode: second color' },
  },
};
