/**
 * The names that the shared lists start with, and how the menus group them. Pure data and functions.
 *
 * The lists themselves live in the database, where members add to them and administrators rename and
 * combine. The groups below only decide the order and the headings. A name that an administrator has
 * renamed is found through its other spelling, and one that was deleted is left out.
 */
import { findName, plainKey } from './names.js';
import { CLEAR_NAMES, INSTITUTES, SEARCH_NAMES } from './universities.js';

/* ---------- departments ---------- */

export const COMMON_DEPARTMENTS = ['Accounts & Finance', 'HR & Admin', 'IT', 'Commercial', 'Supply Chain & Procurement', 'Marketing & Sales', 'Production & Operations', 'Customer Service', 'Legal', 'Company Secretary & Regulatory Affairs', 'Research & Consultancy', 'Design & Creative', 'Security & Support Service',
  'Management / Executive Office', 'Business Development', 'Internal Audit', 'Learning & Development', 'Corporate Communications', 'Sustainability'];

/** Industry: [[heading, departments], …]. The buying house list was given by the owner, who works in a buying office. */
export const DEPARTMENTS = {
  'Apparel & Textile': [
    ['Buying house, liaison office', ['Merchandising', 'Planning', 'Development', 'Technical', 'Audit', 'Commercial', 'Lab', 'Production Merchandising', 'Quality Assurance', 'Sourcing', 'Production Engineering', 'R&D', 'R&D Fabric', 'Design', 'Social Compliance', 'Sustainability', 'Logistics & Shipping', 'Costing']],
    ['Factory', ['Merchandising', 'Design', 'Pattern Making & CAD', 'Sampling', 'Fabric Store & Sourcing', 'Trims & Accessories Store', 'Fabric Testing Lab', 'Production Planning & Control', 'Cutting', 'Sewing', 'Quality Control', 'Machine Maintenance', 'Washing', 'Finishing', 'Printing', 'Embroidery', 'Industrial Engineering', 'Shipping & Documentation', 'Knitting', 'Weaving', 'Dyeing', 'Spinning', 'Quality Assurance', 'Technical', 'Compliance', 'Fire & Life Safety', 'R&D', 'Utility & Engineering']],
  ],
  'Banking & Finance': [['Banking & Finance', ['Corporate Banking', 'Retail Banking', 'SME Banking', 'Treasury', 'Transaction Banking', 'Structured Finance', 'Offshore Banking', 'NRB Banking', 'Credit Risk Management', 'Trade Finance', 'Branch Operations', 'Card Operations', 'Anti-Money Laundering & Compliance', 'Recovery', 'Islamic Banking', 'Agriculture Banking']]],
  Marketing: [['Marketing', ['Media & Advertising', 'Event Management', 'Digital Marketing', 'Graphic Design', 'Brand', 'Market Research', 'Client Service', 'Public Relations', 'Content']]],
  Technology: [['Technology', ['Data Entry & BPO', 'Call Centre', 'Software Development', 'Quality Testing', 'Network & Infrastructure', 'Cyber Security', 'Data & Analytics', 'ERP & Business Systems', 'Product Management', 'Technical Support']]],
  'Supply Chain': [['Supply Chain', ['Procurement', 'Delivery', 'Warehouse & Inventory', 'Transport & Fleet', 'Import & Export', 'Customs Clearing & Forwarding', 'Demand Planning', 'Vendor Management']]],
  Education: [['Education', ['Teaching & Training', 'Academic Affairs', 'Admission', 'Examination', 'Research', 'Library', 'Student Affairs', 'Registrar Office']]],
  Government: [['Government', ['Administration', 'Planning', 'Accounts & Audit', 'Revenue & Tax', 'Customs', 'Textiles & Jute', 'Industries', 'Local Government', 'Law Enforcement', 'Defence']]],
  Entrepreneurship: [['Entrepreneurship', ['Own Business', 'Family Business', 'Start-up', 'Partnership', 'Freelance Work']]],
  Others: [],
  Pharmaceuticals: [['Pharmaceuticals', ['Production', 'Quality Control', 'Quality Assurance', 'R&D', 'Regulatory Affairs', 'Medical Services', 'Field Sales', 'Distribution']]],
  'Healthcare & Hospital': [['Healthcare & Hospital', ['Medical', 'Nursing', 'Diagnostic & Laboratory', 'Pharmacy', 'Patient Service', 'Hospital Administration']]],
  Telecommunication: [['Telecommunication', ['Network Operations', 'Radio & Transmission', 'Value Added Services', 'Enterprise Business', 'Customer Experience', 'Regulatory Affairs']]],
  'Construction & Real Estate': [['Construction & Real Estate', ['Civil Engineering', 'Architecture', 'Project Management', 'Electrical & Mechanical', 'Estimation & Billing', 'Land & Legal', 'Property Sales']]],
  'Other Manufacturing': [['Other Manufacturing', ['Production', 'Maintenance', 'Quality Control', 'Planning', 'Store & Inventory', 'Health & Safety', 'R&D']]],
  'Retail, Wholesale & Trading': [['Retail, Wholesale & Trading', ['Outlet Operations', 'Category & Buying', 'Visual Merchandising', 'Inventory', 'Import & Export', 'Distribution']]],
  'Food, Beverage & Agro': [['Food, Beverage & Agro', ['Production', 'Food Safety & Quality', 'Agriculture & Farming', 'Distribution', 'Trade Marketing', 'R&D']]],
  'Energy & Power': [['Energy & Power', ['Generation', 'Transmission & Distribution', 'Operation & Maintenance', 'Renewable Energy', 'Health & Safety']]],
  'NGO & Development': [['NGO & Development', ['Programme', 'Monitoring & Evaluation', 'Grants & Partnership', 'Field Operations', 'Research', 'Advocacy']]],
  'Hotel, Travel & Tourism': [['Hotel, Travel & Tourism', ['Front Office', 'Housekeeping', 'Food & Beverage', 'Kitchen', 'Reservation & Ticketing', 'Tour Operations']]],
  'E-commerce': [['E-commerce', ['Category', 'Seller Management', 'Fulfilment & Delivery', 'Digital Marketing', 'Customer Service', 'Product & Technology']]],
};
export const INDUSTRIES = Object.keys(DEPARTMENTS);

/* ---------- roles ---------- */

export const ROLES = [
  ['Merchandising and sourcing', ['Merchandiser', 'Merchandising Team Leader', 'Merchandising Manager', 'Fabric Merchandiser', 'Product Developer', 'Sourcing Specialist', 'Fabric Technologist', 'Garment Technologist']],
  ['Factory', ['Production Manager', 'Industrial Engineer', 'Production Planner', 'Pattern Maker & CAD', 'Sample Coordinator', 'Quality Inspector', 'Quality Manager', 'Washing Technologist', 'Maintenance Engineer', 'Store Manager']],
  ['Compliance', ['Social Compliance Officer', 'Sustainability Specialist', 'Auditor', 'Fire & Safety Officer']],
  ['Commercial and supply chain', ['Commercial Officer', 'Logistics Coordinator', 'Procurement Officer', 'Supply Chain Manager']],
  ['Business support', ['Accountant', 'Finance Manager', 'HR Officer', 'Admin Officer', 'IT Specialist', 'Software Developer', 'Data Analyst', 'Legal Officer']],
  ['Sales and marketing', ['Sales Executive', 'Marketing Executive', 'Brand Manager', 'Business Development Manager', 'Customer Service Officer']],
  ['Bank', ['Branch Officer', 'Credit Analyst', 'Relationship Manager', 'Trade Finance Officer']],
  ['Others', ['Teacher or Trainer', 'Researcher', 'Consultant', 'Designer', 'Project Manager', 'Government Officer', 'Doctor', 'Engineer']],
  ['Leadership', ['Business Owner', 'Managing Director or CEO', 'Director', 'General Manager', 'Country Manager', 'Department Head']],
];

/** Which role a job title points to. The first match counts, so the narrow ones come first. A person always confirms it. */
const ROLE_OF = [
  [/fabrics? merch/, 'Fabric Merchandiser'], [/(team lead|lead).*(merch)|merch.*(team lead|leader|lead\b)/, 'Merchandising Team Leader'], [/merch.*\b(manager|mgr|head)\b|\b(manager|mgr|head)\b.*merch/, 'Merchandising Manager'], [/\bmerch/, 'Merchandiser'],
  [/product develop/, 'Product Developer'], [/sourcing/, 'Sourcing Specialist'], [/fabric tech/, 'Fabric Technologist'], [/garments? tech/, 'Garment Technologist'],
  [/industrial eng|\bie\b/, 'Industrial Engineer'], [/planner|production planning/, 'Production Planner'], [/pattern|\bcad\b/, 'Pattern Maker & CAD'], [/\bsampl/, 'Sample Coordinator'], [/wash/, 'Washing Technologist'], [/maintenance/, 'Maintenance Engineer'],
  [/(quality|\bqa\b|\bqc\b).*\b(manager|head)\b|\b(manager|head)\b.*(quality|\bqa\b|\bqc\b)/, 'Quality Manager'], [/quality|\bqa\b|\bqc\b/, 'Quality Inspector'], [/production.*\b(manager|head)\b|\b(manager|head)\b.*production/, 'Production Manager'],
  [/fire/, 'Fire & Safety Officer'], [/sustainab/, 'Sustainability Specialist'], [/complian/, 'Social Compliance Officer'], [/\baudit/, 'Auditor'],
  [/commercial/, 'Commercial Officer'], [/logistic|shipping/, 'Logistics Coordinator'], [/procure|purchas/, 'Procurement Officer'], [/supply chain/, 'Supply Chain Manager'],
  [/account(s|ant)/, 'Accountant'], [/finance manager/, 'Finance Manager'], [/human resource|\bhr\b/, 'HR Officer'], [/software|programmer/, 'Software Developer'], [/data analyst/, 'Data Analyst'], [/\blegal\b|lawyer/, 'Legal Officer'],
  [/brand manager/, 'Brand Manager'], [/business develop/, 'Business Development Manager'], [/customer service/, 'Customer Service Officer'], [/\bsales\b/, 'Sales Executive'], [/marketing/, 'Marketing Executive'],
  [/relationship/, 'Relationship Manager'], [/credit analyst/, 'Credit Analyst'], [/lecturer|professor|teacher|trainer/, 'Teacher or Trainer'], [/research/, 'Researcher'], [/consultant/, 'Consultant'], [/design/, 'Designer'], [/project manager/, 'Project Manager'], [/\b(doctor|physician)\b/, 'Doctor'],
  [/founder|proprietor|\bowner\b/, 'Business Owner'], [/managing director|\bceo\b|chief executive/, 'Managing Director or CEO'], [/country (manager|head)/, 'Country Manager'], [/general manager|\b[ad]?gm\b/, 'General Manager'], [/director/, 'Director'], [/engineer/, 'Engineer'],
];
export function roleFor(designation) {
  const s = String(designation ?? '').toLowerCase().replace(/iz(?=[ei])/g, 'is').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return s.length < 2 ? '' : ROLE_OF.find(([test]) => test.test(s))?.[1] || '';
}

/* ---------- education ---------- */

export const LEVELS = ['Secondary', 'Higher secondary', 'Diploma', 'Bachelor', 'Postgraduate diploma', 'Master and above', 'Professional qualification'];
export const DEGREES = [
  ['Secondary', ['SSC', 'Dakhil', 'SSC (Vocational)', 'Dakhil (Vocational)', 'O Level', 'IGCSE']],
  ['Higher secondary', ['HSC', 'Alim', 'HSC (Vocational)', 'HSC (BMT)', 'A Level', 'IB Diploma']],
  ['Diploma', ['Diploma in Engineering', 'Diploma in Textile Engineering', 'Diploma in Agriculture', 'Diploma in Commerce', 'Diploma in Medical Technology', 'Diploma in Nursing', 'Diploma in Computer Science & Application', 'Diploma in Youth Development Work', 'Diploma']],
  ['Bachelor', ['BSc', 'BSc (Honours)', 'BSc (Pass)', 'BSc Engineering', 'BA', 'BA (Honours)', 'BA (Pass)', 'BSS', 'BSS (Honours)', 'BSS (Pass)', 'BBA', 'BBA (Professional)', 'BBS', 'BBS (Honours)', 'BBS (Pass)', 'BCom', 'BCom (Honours)', 'BCom (Pass)', 'LLB', 'LLB (Honours)',
    'BArch', 'BFA', 'BEd', 'BEd (Honours)', 'BPEd', 'BAgEd', 'BELT', 'MBBS', 'BDS', 'BSc Nursing', 'BPharm', 'BSc Agriculture', 'BSc Fisheries', 'DVM', 'Bachelor of Home Economics', 'Bachelor of Sports', 'Fazil', 'Fazil (Honours)']],
  ['Postgraduate diploma', ['Post Graduate Diploma', 'Post Graduate Diploma in Management', 'Post Graduate Diploma in Library & Information Science', 'Post Graduate Diploma in Medical Ultrasound', 'Diploma in Education']],
  ['Master and above', ['MSc', 'MS', 'MSc Engineering', 'MEng', 'MA', 'MSS', 'MBA', 'EMBA', 'Professional MBA', 'MBS', 'MCom', 'LLM', 'MEd', 'MFA', 'MArch', 'MPharm', 'MPH', 'MPA', 'Kamil', 'MPhil', 'MD', 'FCPS', 'DBA', 'PhD']],
  ['Professional qualification', ['Chartered Accountant (CA)', 'Cost & Management Accountant (CMA)', 'Chartered Secretary (CS)', 'ACCA', 'CIMA', 'CFA', 'CIPS']],
];
/** The full names, so that "Bachelor of Science" finds BSc. */
const DEGREE_NAMES = {
  'Secondary School Certificate': 'SSC', 'Higher Secondary Certificate': 'HSC', 'Ordinary Level': 'O Level', 'Advanced Level': 'A Level', 'International Baccalaureate Diploma': 'IB Diploma',
  'Bachelor of Science': 'BSc', 'Bachelor of Science (Honours)': 'BSc (Honours)', 'Bachelor of Science (Pass)': 'BSc (Pass)', 'BSc in Engineering': 'BSc Engineering', 'Bachelor of Engineering': 'BSc Engineering', 'Bachelor of Arts': 'BA', 'Bachelor of Arts (Honours)': 'BA (Honours)', 'Bachelor of Arts (Pass)': 'BA (Pass)',
  'Bachelor of Social Science': 'BSS', 'Bachelor of Social Science (Honours)': 'BSS (Honours)', 'Bachelor of Social Science (Pass)': 'BSS (Pass)', 'Bachelor of Business Administration': 'BBA', 'Bachelor of Business Studies': 'BBS', 'Bachelor of Business Studies (Honours)': 'BBS (Honours)', 'Bachelor of Business Studies (Pass)': 'BBS (Pass)',
  'Bachelor of Commerce': 'BCom', 'Bachelor of Commerce (Honours)': 'BCom (Honours)', 'Bachelor of Commerce (Pass)': 'BCom (Pass)', 'Bachelor of Laws': 'LLB', 'Bachelor of Law': 'LLB', 'Bachelor of Laws (Honours)': 'LLB (Honours)', 'Bachelor of Architecture': 'BArch', 'Bachelor of Fine Arts': 'BFA', 'Bachelor of Education': 'BEd',
  'Bachelor of Education (Honours)': 'BEd (Honours)', 'Bachelor of Physical Education': 'BPEd', 'Bachelor of Agricultural Education': 'BAgEd', 'Bachelor of English Language Teaching': 'BELT', 'Bachelor of Medicine and Bachelor of Surgery': 'MBBS', 'Bachelor of Dental Surgery': 'BDS', 'Bachelor of Nursing': 'BSc Nursing', 'Bachelor of Pharmacy': 'BPharm',
  'Bachelor of Science in Agriculture': 'BSc Agriculture', 'Bachelor of Science in Fisheries': 'BSc Fisheries', 'Doctor of Veterinary Medicine': 'DVM', 'Bachelor of Veterinary Medicine': 'DVM', PGD: 'Post Graduate Diploma', PGDM: 'Post Graduate Diploma in Management', DipEd: 'Diploma in Education',
  'Master of Science': 'MSc', 'MSc in Engineering': 'MSc Engineering', 'Master of Engineering': 'MEng', 'Master of Arts': 'MA', 'Master of Social Science': 'MSS', 'Master of Business Administration': 'MBA', 'Executive MBA': 'EMBA', 'Master of Business Studies': 'MBS', 'Master of Commerce': 'MCom', 'Master of Laws': 'LLM', 'Master of Education': 'MEd',
  'Master of Fine Arts': 'MFA', 'Master of Architecture': 'MArch', 'Master of Pharmacy': 'MPharm', 'Master of Public Health': 'MPH', 'Master of Public Administration': 'MPA', 'Master of Philosophy': 'MPhil', 'Doctor of Medicine': 'MD', 'Doctor of Business Administration': 'DBA', 'Doctor of Philosophy': 'PhD', Doctorate: 'PhD',
  CA: 'Chartered Accountant (CA)', 'Chartered Accountant': 'Chartered Accountant (CA)', CMA: 'Cost & Management Accountant (CMA)', 'Cost and Management Accountant': 'Cost & Management Accountant (CMA)', 'Chartered Secretary': 'Chartered Secretary (CS)',
};

const FULL_DEGREE = new Map(Object.entries(DEGREE_NAMES).map(([full, short]) => [plainKey(full), short]));

/** Other names that clearly mean one entry. They work next to the other spellings that are kept in the database. */
export const CLEAR = { institute: CLEAR_NAMES, degree: DEGREE_NAMES };
/** The entry that a value clearly means: by its spelling, or by a full or short name such as BUTEX. */
export function clearName(kind, names, aliases, value) {
  const hit = findName(kind, names, aliases, value), k = plainKey(value);
  if (hit || !k) return hit;
  const main = Object.entries(CLEAR[kind] || {}).find(([other]) => plainKey(other) === k)?.[1];
  return main && findName(kind, names, aliases, main);
}
/** Every other name for the search, as [other name, name]. A short name can belong to several universities. */
export const searchNames = (kind, aliases) => [...Object.entries(aliases || {}), ...(kind === 'institute' ? SEARCH_NAMES : Object.entries(CLEAR[kind] || {}))];
const LEVEL_OF = new Map(DEGREES.flatMap(([level, list]) => list.map((d) => [plainKey(d), level])));
/** The level of a degree in the list, or ''. For one that a member added, the member chooses it. */
export const levelOf = (degree) => LEVEL_OF.get(plainKey(degree)) || LEVEL_OF.get(plainKey(FULL_DEGREE.get(plainKey(degree)))) || '';
export const isSchool = (level) => level === LEVELS[0] || level === LEVELS[1];

export const BOARDS = ['Dhaka', 'Rajshahi', 'Cumilla', 'Jashore', 'Chattogram', 'Barishal', 'Sylhet', 'Dinajpur', 'Mymensingh', 'Madrasah', 'Technical', 'Bangladesh Open University', 'Cambridge', 'Pearson Edexcel', 'Other or foreign'];

const GENERAL_GROUPS = ['Science', 'Business Studies', 'Humanities'], MADRASAH_GROUPS = ['General', 'Science', 'Mujabbid'];
export const GROUPS = [...new Set([...GENERAL_GROUPS, ...MADRASAH_GROUPS])];
/** The groups of an exam. A school exam that a member added can have any of them. */
export function groupsFor(level, degree) {
  if (!isSchool(level)) return [];
  const d = plainKey(degree);
  if (d === 'dakhil' || d === 'alim') return MADRASAH_GROUPS;
  if (d === 'ssc' || d === 'hsc') return GENERAL_GROUPS;
  return LEVEL_OF.has(d) ? [] : GROUPS;
}

const SCHOOL_SUBJECTS = {
  ssc: {
    Science: ['Physics', 'Chemistry', 'Biology', 'Higher Mathematics'], 'Business Studies': ['Accounting', 'Finance & Banking', 'Business Entrepreneurship'], Humanities: ['History', 'Geography', 'Civics & Citizenship', 'Economics'],
    '': ['General Science', 'Agriculture Studies', 'Home Science', 'Music', 'ICT'],
  },
  hsc: {
    Science: ['Physics', 'Chemistry', 'Biology', 'Higher Mathematics'], 'Business Studies': ['Accounting', 'Business Organisation & Management', 'Finance, Banking & Insurance', 'Production Management & Marketing', 'Economics'],
    Humanities: ['Economics', 'Civics & Good Governance', 'Logic', 'Sociology', 'Social Work', 'History', 'Islamic History & Culture', 'Geography & Environment', 'Psychology'],
    '': ['Statistics', 'Home Science', 'Agricultural Studies', 'ICT'],
  },
};
/** The subjects to tick for an exam and a group. Bangla, English and other compulsory subjects are left out, because everyone has them. */
export function subjectsFor(degree, group) {
  const all = SCHOOL_SUBJECTS[plainKey(degree)];
  return all ? [...new Set([...(all[group] || []), ...all['']])] : [];
}
const SCHOOL_SET = new Set(Object.values(SCHOOL_SUBJECTS).flatMap((x) => Object.values(x).flat()));
/** Names of the school list are kept as they are and do not join the list of university subjects. */
export const isSchoolSubject = (name) => SCHOOL_SET.has(name);

export const SUBJECTS = [
  ['Textile and apparel', ['Textile Engineering', 'Textile Engineering & Management', 'Knitwear Engineering', 'Knitwear Manufacture & Technology', 'Apparel Merchandising & Management', 'Apparel Manufacturing & Technology', 'Fashion Design & Technology', 'Fashion Studies', 'Textile Science & Technology', 'Wet Process Engineering', 'Yarn Engineering', 'Fabric Engineering']],
  ['Business', ['Accounting', 'Finance', 'Finance & Banking', 'Banking & Insurance', 'Management', 'Management Information Systems', 'Marketing', 'International Business', 'Organization Strategy & Leadership', 'Tourism & Hospitality Management', 'Aviation Management', 'Business Administration', 'Human Resource Management', 'Supply Chain Management']],
  ['Engineering and technology', ['Computer Science & Engineering', 'Electrical & Electronic Engineering', 'Electronics & Communication Engineering', 'Industrial Engineering', 'Applied Chemistry & Chemical Engineering', 'Robotics & Mechatronics Engineering', 'Nuclear Engineering', 'Aeronautical & Aviation Science', 'Civil Engineering', 'Mechanical Engineering', 'Architecture']],
  ['Science', ['Physics', 'Applied Mathematics', 'Mathematics', 'Chemistry', 'Statistics', 'Theoretical Physics', 'Biomedical Physics & Technology', 'Environmental Science']],
  ['Life and earth science', ['Botany', 'Zoology', 'Microbiology', 'Biochemistry & Molecular Biology', 'Genetic Engineering & Biotechnology', 'Soil, Water & Environment', 'Fisheries', 'Psychology', 'Public Health', 'Geography & Environment', 'Geology', 'Oceanography', 'Meteorology', 'Disaster Science & Climate Resilience', 'Agriculture', 'Medicine']],
  ['Pharmacy', ['Pharmacy', 'Clinical Pharmacy & Pharmacology', 'Pharmaceutical Chemistry', 'Pharmaceutical Technology']],
  ['Social science', ['Economics', 'Political Science', 'International Relations', 'Sociology', 'Social Work', 'Anthropology', 'Public Administration', 'Mass Communication & Journalism', 'Development Studies', 'Criminology', 'Peace & Conflict Studies', 'Women & Gender Studies', 'Population Sciences', 'Home Economics']],
  ['Arts and law', ['Bangla', 'English', 'History', 'Philosophy', 'Islamic History & Culture', 'Islamic Studies', 'Arabic', 'Sanskrit', 'Pali & Buddhist Studies', 'Persian', 'Urdu', 'Linguistics', 'Information Science & Library Management', 'World Religions & Culture', 'Theatre & Performance Studies', 'Music', 'Law', 'Education']],
  ['Fine art', ['Fine Arts', 'Drawing & Painting', 'Graphic Design', 'Printmaking', 'Sculpture', 'Ceramic', 'Craft', 'Art History']],
];

/* ---------- results ---------- */

/** What is stored, and how it is called in the form. */
export const RESULT_TYPES = [['gpa5', 'GPA out of 5'], ['cgpa4', 'CGPA out of 4'], ['cgpa', 'CGPA, other scale'], ['division', 'Division'], ['class', 'Class'], ['percent', 'Percentage'], ['other', 'Other']];
export const RESULT_CHOICES = { division: ['First Division', 'Second Division', 'Third Division'], class: ['First Class', 'Second Class', 'Third Class'] };
export const RESULT_RANGE = { gpa5: [1, 5], cgpa4: [0, 4], percent: [0, 100] };

/** The kind of result an entry most likely has. Grades replaced the divisions for SSC in 2001 and for HSC in 2003. Only a suggestion. */
export function likelyResult({ level, degree, year }) {
  const d = plainKey(degree), y = Number(year) || 0;
  if (['olevel', 'alevel', 'igcse', 'ibdiploma'].includes(d)) return 'other';
  if (isSchool(level)) return y && y <= (level === LEVELS[0] ? 2000 : 2002) ? 'division' : 'gpa5';
  return !level || level === LEVELS.at(-1) ? '' : 'cgpa4';
}

/* ---------- groups for the menus ---------- */

/** Puts the names of a list under headings. Each name appears once, and whatever has no heading comes last. */
export function grouped(kind, sections, lists, rest) {
  const names = lists.shared?.[kind] || [], aliases = lists.aliases?.[kind], used = new Set();
  const take = (list) => list.map((n) => findName(kind, names, aliases, n)).filter((n) => n && !used.has(n) && used.add(n));
  const out = sections.map(([label, list]) => ({ label, names: take(list) }));
  out.push({ label: rest, names: names.filter((n) => !used.has(n)).sort((a, b) => a.localeCompare(b, 'en')) });
  return out.filter((g) => g.names.length);
}

/** Departments of the industry first, then those of every company, then the rest. `lists.departmentIndustries` holds what members added: { department: [industry] }. */
export function departmentGroups(lists, industry = '') {
  const renamed = Object.entries(lists.aliases?.industry || {}), links = Object.entries(lists.departmentIndustries || {});
  const key = industry in DEPARTMENTS ? industry : renamed.find(([other, main]) => main === industry && other in DEPARTMENTS)?.[0];
  const common = ['In every company', COMMON_DEPARTMENTS];
  if (!industry) return grouped('department', [...Object.values(DEPARTMENTS)[0], common, ...Object.values(DEPARTMENTS).slice(1).flat()], lists, 'More departments');
  const own = (DEPARTMENTS[key] || []).map(([label, list]) => [label, [...list]]), added = links.filter(([, list]) => list.includes(industry)).map(([name]) => name);
  if (added.length) own.push(['Added by members', added]);
  return grouped('department', [...own, common], lists, 'Other departments');
}
export const roleGroups = (lists) => grouped('position', ROLES, lists, 'More roles');
export const degreeGroups = (lists, level = '') => grouped('degree', [...DEGREES].sort((a, b) => (b[0] === level) - (a[0] === level)), lists, 'More degrees');
export const instituteGroups = (lists) => grouped('institute', INSTITUTES, lists, 'More institutes');
export const subjectGroups = (lists) => grouped('subject', SUBJECTS, lists, 'More subjects');

/** Everything a list starts with. backend/lists.js adds what is missing, once. */
export const STARTING = {
  industry: INDUSTRIES,
  department: [...new Set([...COMMON_DEPARTMENTS, ...Object.values(DEPARTMENTS).flat().flatMap(([, list]) => list)])],
  position: ROLES.flatMap(([, list]) => list),
  degree: DEGREES.flatMap(([, list]) => list),
  institute: INSTITUTES.flatMap(([, list]) => list),
  subject: SUBJECTS.flatMap(([, list]) => list),
  group: GROUPS,
  board: BOARDS,
};
/** The industries of a department from the lists above, for the database. */
export const industriesOf = (department) => INDUSTRIES.filter((i) => DEPARTMENTS[i].some(([, list]) => list.includes(department)));
