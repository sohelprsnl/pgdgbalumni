/**
 * The CV of a member: only the standard parts, and only details that the member shares.
 * Pure functions. The page (pages/admin/cv.js) and the Word file (core/docx.js) are both made from cvModel().
 */
import { CATEGORY, isFilled } from './fields.js';
import { batchName, displayValue } from './format.js';
import { boardText, jobPeriod, resultText, withoutResults } from './history.js';

/** The visibility categories that a CV uses. Everything else in a record stays out of it. */
export const CV_KEYS = ['photo', 'summary', 'designation', 'company', 'department', 'experience', 'previousJob', 'skills', 'batch', 'academicDates', 'cgpa', 'education', 'educationResult', 'location', 'mobile', 'officePhone', 'personalEmail', 'officialEmail', 'linkedin', 'website'];

/** Someone who never claimed the profile has shared nothing yet, so only the details that every new member shares at first are used. */
export const cvKeys = (shared, claimed) => CV_KEYS.filter((k) => (claimed ? shared.includes(k) : CATEGORY[k].on));

const join = (list, by = ', ') => list.filter(Boolean).join(by);
const web = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** { name, title, contact: [text], photo, sections: [{ title, text: [paragraph], items: [{ title, when, lines }] }] }. Empty parts are left out. */
export function cvModel(m, keys) {
  const has = (k) => keys.includes(k), take = (k, v) => (has(k) && isFilled(v) ? v : '');
  const now = m.jobs?.[0]?.current ? m.jobs[0] : null;
  const current = now && { company: take('company', now.company), designation: take('designation', now.designation), department: take('department', now.department), current: true, start: take('experience', now.start) };
  const jobs = [current, ...(has('previousJob') ? m.moreJobs || [] : [])].filter((j) => j && (j.company || j.designation)).map((j) => {
    const title = j.designation || j.company;
    return { title, when: jobPeriod(j), lines: [join([title !== j.company && j.company, j.department])].filter(Boolean) };
  });

  const years = has('academicDates') ? [...new Set([m.startDate, m.completionDate].filter(Boolean).map((d) => d.slice(0, 4)))].join(' to ') : '';
  const course = has('batch') && m.batchNumber ? [{
    title: 'Post Graduate Diploma in Garment Business (PGD-GB)', when: years,
    lines: [take('academicDates', m.institution), join([batchName(m.batchNumber), take('cgpa', m.cgpa) !== '' && `CGPA ${displayValue('cgpa', m.cgpa)} out of 4`])].filter(Boolean),
  }] : [];
  const degrees = (has('education') ? (has('educationResult') ? m.education || [] : withoutResults(m.education || [])) : []).map((e) => ({
    title: join([`${e.degree}${e.subject ? ` in ${e.subject}` : ''}`, e.group]), when: e.year ? String(e.year) : '', lines: [join([e.institute, boardText(e)]), resultText(e)].filter(Boolean),
  }));

  return {
    name: m.fullName, photo: take('photo', m.photo), title: join([current?.designation, current?.company]),
    contact: [take('mobile', m.mobile), take('officePhone', m.officePhone) && `Office ${m.officePhone}`, take('personalEmail', m.personalEmail) || take('officialEmail', m.officialEmail), has('location') && join([m.city, m.country]), ...[take('linkedin', m.linkedin), take('website', m.portfolio) || take('website', m.website)].filter(Boolean).map(web)].filter(Boolean),
    sections: [
      { title: 'Summary', text: [take('summary', m.summary)].filter(Boolean) },
      { title: 'Work experience', items: jobs },
      { title: 'Education', items: [...course, ...degrees] },
      { title: 'Skills', text: [join(take('skills', m.skills) || [])].filter(Boolean) },
    ].map((s) => ({ text: [], items: [], ...s })).filter((s) => s.text.length || s.items.length),
  };
}
