import { renderHero } from './hero.js';
import { renderWork } from './work.js';
import { renderSkills } from './skills.js';
import { renderExperience } from './experience.js';
import { renderContact } from './contact.js';

// Section registry. The order and visibility come from site.json "layout".
export const SECTIONS = {
  hero: renderHero,
  work: renderWork,
  skills: renderSkills,
  experience: renderExperience,
  contact: renderContact,
};
