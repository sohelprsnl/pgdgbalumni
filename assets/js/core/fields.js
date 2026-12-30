/**
 * The single catalogue of profile fields and visibility categories.
 *
 * Forms, the privacy engine, CSV import/export and completion scoring all read
 * this file, so adding a field here adds it everywhere. The same category keys
 * are used by `member_visibility.category` in supabase/migrations.
 */

/**
 * Visibility categories. A category is the unit a member shares and the unit
 * the reciprocal rule compares.
 *   sensitive  needs its own recorded consent, and is never on by default
 *   on         default for a profile that is newly claimed or registered
 *   needs      only shows while this other category is shared as well
 *   switchOnly the viewer needs the switch on, but no entry of the own. Few people have a publication or an award,
 *              so otherwise almost nobody could see one
 * The full date of birth is in no category, so it never reaches another member as one value.
 */
export const CATEGORIES = [
  { key: 'photo', label: 'Profile picture', group: 'Personal', fields: ['photo'], on: true },
  { key: 'bio', label: 'Short biography', group: 'Personal', fields: ['bio'], on: true },
  { key: 'location', label: 'City and country', group: 'Personal', fields: ['city', 'country'], on: true },
  { key: 'gender', label: 'Gender', group: 'Personal', fields: ['gender'], sensitive: true },
  { key: 'birthday', label: 'Birthday (day and month)', group: 'Personal', fields: ['birthday'], sensitive: true },
  { key: 'birthYear', label: 'Birth year', group: 'Personal', fields: ['birthYear'], sensitive: true },
  { key: 'age', label: 'Age', group: 'Personal', fields: ['age'], sensitive: true, needs: 'birthYear' }, // the age gives the year away
  { key: 'address', label: 'Present address', group: 'Personal', fields: ['address'], sensitive: true },

  { key: 'batch', label: 'Program, batch, section and session', group: 'Academic', fields: ['program', 'batchNumber', 'section', 'session'], on: true },
  { key: 'academicDates', label: 'Course dates and institution', group: 'Academic', fields: ['startDate', 'completionDate', 'closingDate', 'institution'], on: true },
  { key: 'roll', label: 'Roll number', group: 'Academic', fields: ['rollNumber'], sensitive: true },
  { key: 'cgpa', label: 'CGPA', group: 'Academic', fields: ['cgpa'], sensitive: true },

  { key: 'education', label: 'Educational information', group: 'Education', fields: ['education'], on: true },
  { key: 'educationResult', label: 'Education results', group: 'Education', fields: [], sensitive: true, needs: 'education' }, // the results are inside `education`, see RESULT_FIELDS

  { key: 'company', label: 'Current company', group: 'Professional', fields: ['company'], on: true },
  { key: 'designation', label: 'Current designation', group: 'Professional', fields: ['designation'], on: true },
  { key: 'department', label: 'Department', group: 'Professional', fields: ['department'], on: true },
  { key: 'industry', label: 'Industry', group: 'Professional', fields: ['industry'], on: true },
  { key: 'employmentType', label: 'Employment type', group: 'Professional', fields: ['employmentType'], on: true },
  { key: 'previousJob', label: 'Previous and other jobs', group: 'Professional', fields: ['previousCompany', 'previousDesignation', 'moreJobs'], on: true },
  { key: 'experience', label: 'Total experience and joining date', group: 'Professional', fields: ['experienceYears', 'joiningDate'], on: true },
  { key: 'skills', label: 'Professional skills', group: 'Professional', fields: ['skills'], on: true },
  { key: 'summary', label: 'Professional summary', group: 'Professional', fields: ['summary'], on: true },
  { key: 'office', label: 'Office location and organisation', group: 'Professional', fields: ['officeLocation', 'organisationInfo'], on: true },
  { key: 'help', label: 'Help I offer and look for', group: 'Professional', fields: ['helpOffer', 'helpWanted'], on: true },

  { key: 'projects', label: 'Projects', group: 'Achievements', fields: ['projects'], on: true, switchOnly: true },
  { key: 'specialSkills', label: 'Special skills', group: 'Achievements', fields: ['specialSkills'], on: true, switchOnly: true },
  { key: 'certificates', label: 'Certificates and training', group: 'Achievements', fields: ['certificates'], on: true, switchOnly: true },
  { key: 'publications', label: 'Publications', group: 'Achievements', fields: ['publications'], on: true, switchOnly: true },
  { key: 'awards', label: 'Awards', group: 'Achievements', fields: ['awards'], on: true, switchOnly: true },

  { key: 'officialEmail', label: 'Official email', group: 'Contact', fields: ['officialEmail'], sensitive: true },
  { key: 'personalEmail', label: 'Personal email', group: 'Contact', fields: ['personalEmail'], sensitive: true },
  { key: 'mobile', label: 'Mobile number', group: 'Contact', fields: ['mobile'], sensitive: true },
  { key: 'officePhone', label: 'Office phone or mobile', group: 'Contact', fields: ['officePhone'], sensitive: true },
  { key: 'whatsapp', label: 'WhatsApp number', group: 'Contact', fields: ['whatsapp'], sensitive: true },
  { key: 'linkedin', label: 'LinkedIn profile', group: 'Contact', fields: ['linkedin'], on: true },
  { key: 'social', label: 'Facebook, Instagram and TikTok', group: 'Contact', fields: ['facebook', 'instagram', 'tiktok'], sensitive: true },
  { key: 'website', label: 'Portfolio and website', group: 'Contact', fields: ['portfolio', 'website'], on: true },
  { key: 'links', label: 'ORCID, Google Scholar and other links', group: 'Contact', fields: ['links'], on: true, switchOnly: true },
].map((c) => Object.freeze({ sensitive: false, on: false, switchOnly: false, ...c }));

/** The parts of a degree that belong to the category educationResult. */
export const RESULT_FIELDS = Object.freeze(['resultType', 'result', 'scale']);

export const CATEGORY = Object.freeze(Object.fromEntries(CATEGORIES.map((c) => [c.key, c])));

export const EMPLOYMENT_TYPES = [
  'Full-time', 'Part-time', 'Contract', 'Internship', 'Freelance', 'Business Owner', 'Entrepreneur',
];

/**
 * Field definitions. `fromBatch` fields are owned by the batch record, so the
 * administrator maintains them once per batch and members cannot contradict them.
 * `importable` fields can be the target of a CSV column.
 * `derived` fields are worked out and never edited directly: birthday and age from the date of birth
 * (never stored), the others from the list of jobs (core/history.js).
 */
const THIS_YEAR = new Date().getFullYear();
export const FIELDS = [
  { name: 'fullName', label: 'Full name', section: 'Personal', type: 'text', max: 100, required: true, importable: true, aliases: ['name', 'member name', 'student name'] },
  { name: 'photo', label: 'Profile picture', section: 'Personal', type: 'photo' },
  { name: 'bio', label: 'Short biography', section: 'Personal', type: 'textarea', max: 400, importable: true, aliases: ['biography', 'about'] },
  { name: 'dob', label: 'Date of birth', section: 'Personal', type: 'date', optional: true, importable: true, aliases: ['birth date', 'birthday'], hint: 'Hidden from other members. Under Settings you choose whether they see your birthday, birth year and age.' },
  { name: 'birthday', derived: true, optional: true, label: 'Birthday', section: 'Personal', type: 'birthday' },
  { name: 'birthYear', label: 'Birth year', section: 'Personal', type: 'number', min: THIS_YEAR - 100, maxValue: THIS_YEAR - 16, step: 1, optional: true, importable: true, aliases: ['year of birth', 'yob'], hint: 'Enough on its own, if you prefer not to give the full date.' },
  { name: 'age', derived: true, optional: true, label: 'Age', section: 'Personal', type: 'number' },
  { name: 'gender', label: 'Gender', section: 'Personal', type: 'select', options: ['Female', 'Male', 'Other', 'Prefer not to say'], optional: true, importable: true, aliases: ['sex'] },
  { name: 'address', label: 'Present address', section: 'Personal', type: 'text', max: 200, optional: true, importable: true, aliases: ['address'] },
  { name: 'city', list: 'city', label: 'City', section: 'Personal', type: 'text', max: 60, importable: true, aliases: ['district', 'town'] },
  { name: 'country', list: 'country', label: 'Country', section: 'Personal', type: 'text', max: 60, importable: true, aliases: [] },

  { name: 'program', label: 'Program', section: 'Academic', type: 'program', importable: true, aliases: ['project', 'program name', 'programme'] },
  { name: 'batchNumber', label: 'Batch number', section: 'Academic', type: 'batch', importable: true, aliases: ['batch', 'batch no'] },
  { name: 'section', label: 'Section', section: 'Academic', type: 'section', optional: true, hint: 'Such as 2. Only SEIP batches had sections.' },
  { name: 'session', label: 'Academic session', section: 'Academic', fromBatch: true },
  { name: 'startDate', label: 'Course starting date', section: 'Academic', type: 'date', fromBatch: true },
  { name: 'completionDate', label: 'Course completion date', section: 'Academic', type: 'date', fromBatch: true },
  { name: 'closingDate', label: 'Closing ceremony date', section: 'Academic', type: 'date', fromBatch: true },
  { name: 'institution', label: 'Institution', section: 'Academic', fromBatch: true },
  { name: 'rollNumber', label: 'Roll number', section: 'Academic', type: 'text', max: 30, optional: true, importable: true, aliases: ['roll', 'roll no', 'student id'] },
  { name: 'cgpa', label: 'CGPA', section: 'Academic', type: 'number', min: 0, maxValue: 4, step: 0.01, optional: true, importable: true, aliases: ['gpa', 'result'] },

  { name: 'education', label: 'Educational information', section: 'Education', type: 'education', optional: true },

  { name: 'jobs', label: 'Work history', section: 'Professional', type: 'jobs', optional: true },
  { name: 'moreJobs', label: 'Previous and other jobs', section: 'Professional', type: 'jobs', optional: true, derived: true },
  { name: 'company', derived: true, label: 'Current company', section: 'Professional', type: 'company', max: 200, importable: true, aliases: ['company name', 'organization', 'organisation', 'employer'] },
  { name: 'joiningDate', derived: true, optional: true, label: 'Joining date', section: 'Professional', type: 'month', importable: true, aliases: ['date of joining', 'joining month', 'joined'] },
  { name: 'designation', derived: true, label: 'Current designation', section: 'Professional', type: 'text', max: 200, importable: true, aliases: ['position', 'job title', 'title', 'current position', 'role', 'position or role', 'current position or role'] },
  { name: 'department', derived: true, label: 'Department', section: 'Professional', type: 'text', max: 100, importable: true, aliases: ['dept'] },
  { name: 'industry', derived: true, label: 'Industry', section: 'Professional', type: 'industry', importable: true, aliases: ['sector'] },
  { name: 'employmentType', derived: true, label: 'Employment type', section: 'Professional', type: 'select', options: EMPLOYMENT_TYPES, importable: true, aliases: ['job type'] },
  { name: 'experienceYears', derived: true, label: 'Total experience (years)', section: 'Professional', type: 'number', min: 0, maxValue: 60, step: 0.5, importable: true, aliases: ['experience', 'years of experience', 'total experience'] },
  { name: 'previousCompany', derived: true, label: 'Previous company', section: 'Professional', type: 'company', max: 100, optional: true, importable: true, aliases: ['past company', 'former company'] },
  { name: 'previousDesignation', derived: true, label: 'Previous designation', section: 'Professional', type: 'text', max: 100, optional: true, importable: true, aliases: ['past designation', 'former designation'] },
  { name: 'skills', list: 'skill', label: 'Professional skills', section: 'Professional', type: 'tags', max: 400, hint: 'Separate skills with commas', importable: true, aliases: ['skill', 'expertise'] },
  { name: 'summary', label: 'Professional summary', section: 'Professional', type: 'textarea', max: 1000, importable: true, aliases: ['profile summary'] },

  { name: 'officeLocation', list: 'office', label: 'Office location', section: 'Professional', type: 'text', max: 200, optional: true, importable: true, aliases: ['office', 'work location'] },
  { name: 'organisationInfo', label: 'About the organisation', section: 'Professional', type: 'textarea', max: 600, optional: true, importable: true, aliases: ['organisation description', 'organization description'] },
  { name: 'helpOffer', label: 'I can help with', section: 'Professional', type: 'textarea', max: 600, optional: true, importable: true, aliases: ['i can help you with'] },
  { name: 'helpWanted', label: 'I would like help with', section: 'Professional', type: 'textarea', max: 600, optional: true, importable: true, aliases: ['i expect your help in'] },

  { name: 'projects', label: 'Projects', section: 'Achievements', type: 'entries', optional: true }, // the lists of core/extras.js
  { name: 'specialSkills', label: 'Special skills', section: 'Achievements', type: 'entries', optional: true },
  { name: 'certificates', label: 'Certificates and training', section: 'Achievements', type: 'entries', optional: true },
  { name: 'publications', label: 'Publications', section: 'Achievements', type: 'entries', optional: true },
  { name: 'awards', label: 'Awards', section: 'Achievements', type: 'entries', optional: true },

  { name: 'officialEmail', label: 'Official email', section: 'Contact', type: 'email', max: 254, optional: true, importable: true, aliases: ['office email', 'work email'] },
  { name: 'personalEmail', label: 'Personal email', section: 'Contact', type: 'email', max: 254, importable: true, aliases: ['email', 'email address', 'e-mail', 'mail'] },
  { name: 'mobile', label: 'Primary mobile number', section: 'Contact', type: 'tel', max: 20, importable: true, aliases: ['mobile', 'phone', 'mobile number', 'phone number', 'contact number', 'cell'] },
  { name: 'officePhone', label: 'Office phone or mobile', section: 'Contact', type: 'tel', max: 40, optional: true, importable: true, aliases: ['office phone', 'office mobile', 'office number', 'office contact', 'work phone', 'work mobile', 'telephone'], hint: 'A landline or a mobile. An extension is fine, for example 02 5500 0000 ext. 12.' },
  { name: 'whatsapp', label: 'WhatsApp number', section: 'Contact', type: 'tel', max: 20, optional: true, importable: true, aliases: ['whatsapp'] },
  { name: 'whatsappStatus', label: 'Is this number on WhatsApp?', section: 'Contact', type: 'select', options: ['On WhatsApp', 'Not on WhatsApp'], blank: 'Not confirmed', optional: true },
  { name: 'linkedin', label: 'LinkedIn profile URL', section: 'Contact', type: 'url', max: 300, importable: true, aliases: ['linkedin', 'linkedin url'] },
  { name: 'facebook', label: 'Facebook profile URL', section: 'Contact', type: 'url', max: 300, optional: true, importable: true, aliases: ['facebook'] },
  { name: 'instagram', label: 'Instagram profile URL', section: 'Contact', type: 'url', max: 300, optional: true, importable: true, aliases: ['instagram'] },
  { name: 'tiktok', label: 'TikTok profile URL', section: 'Contact', type: 'url', max: 300, optional: true, importable: true, aliases: ['tiktok'] },
  { name: 'portfolio', label: 'Personal portfolio URL', section: 'Contact', type: 'url', max: 300, optional: true, importable: true, aliases: ['portfolio', 'personal portfolio'] },
  { name: 'website', label: 'Personal website URL', section: 'Contact', type: 'url', max: 300, optional: true, importable: true, aliases: ['website', 'personal website'] },
  { name: 'links', label: 'More links', section: 'Contact', type: 'entries', optional: true },
];

export const FIELD = Object.freeze(Object.fromEntries(FIELDS.map((f) => [f.name, f])));
export const SECTIONS = ['Personal', 'Academic', 'Professional', 'Achievements', 'Education', 'Contact'];
export const SECTION_TITLE = { Personal: 'About', Academic: 'Post Graduate Diploma in Garment Business (PGD-GB)', Education: 'Other education', Professional: 'Work', Achievements: 'Projects, special skills and awards', Contact: 'Contact' };

/** Fields a member may change on their own record. Batch changes go through an administrator. */
export const SELF_EDITABLE = FIELDS.filter((f) => !f.fromBatch && !f.derived && f.name !== 'batchNumber').map((f) => f.name);

/** Fields that count toward profile completion: everything not optional and not owned by the batch. */
export const COMPLETION_FIELDS = FIELDS.filter((f) => !f.optional && !f.fromBatch).map((f) => f.name);

export const isFilled = (v) => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && String(v).trim() !== '');

export function completion(member) {
  const missing = COMPLETION_FIELDS.filter((name) => !isFilled(member[name]));
  return {
    percent: Math.round(((COMPLETION_FIELDS.length - missing.length) / COMPLETION_FIELDS.length) * 100),
    missing: missing.map((name) => FIELD[name].label),
  };
}
