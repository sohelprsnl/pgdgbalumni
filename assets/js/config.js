/**
 * Product-wide constants. Anything an administrator can change at run time
 * lives in the `settings` record of the database instead (see backend/seed.js).
 */
export const APP = Object.freeze({
  name: 'PGD-GB IBA-DU Alumni Network',
  shortName: 'PGD-GB Alumni',
  tagline: 'Connect. Collaborate. Grow.',
  program: 'Post Graduate Diploma in Garment Business (PGD-GB)',
  institution: 'Institute of Business Administration (IBA), University of Dhaka',
  /** On the home page and in every footer. privacy.html, terms.html and delete-account.html have the same words. */
  independent: 'An independent site by graduates. Not an official site of IBA or the University of Dhaka.',
  version: '1.13.0',
  /** True while the simulated backend is in use. Drives every "demo" label in the UI. */
  demo: false,
});

/**
 * True only in the project folder on the owner's computer: it offers the check against the workbooks
 * in DATABASE. tools/build-website.ps1 sets it to false and leaves out the files behind it.
 */
export const LOCAL_CHECK = false;

/**
 * Who made the site, for the public footer. It does not say who is responsible: privacy.html does that.
 * The three plain pages have the same line by hand. Names and links only, no pictures.
 */
export const MAKERS = Object.freeze([
  { name: 'Md. Sohel Rana', site: 'sohelprsnl.com' },
  { name: 'Samia Afrin Nidhi', site: 'samianidhi.com' },
]);

/** The two programs are fixed. Each member chooses one in their own profile. */
export const PROGRAMS = Object.freeze(['SEIP', 'SICIP']);

/** Kinds of albums in the photo gallery. */
export const GALLERY_TYPES = Object.freeze({ classes: 'Classes and visits', events: 'Program events', alumni: 'Alumni get-togethers', moments: 'Batch moments' });

/** The card a new member photographs. Change the wording here if another card is accepted. */
export const ID_CARD = Object.freeze({ label: 'Photo of your PGD-GB student ID card' });

/** Raise the version when terms.html changes in a way that members have to accept again. */
export const TERMS = Object.freeze({ version: '2026-12-29' });

/** What members can report, why, and how an administrator can decide. */
export const REPORT_KINDS = Object.freeze({ member: 'Member', photo: 'Photo', post: 'Event or news' });
export const REPORT_REASONS = Object.freeze({
  harassment: 'Insults, threats or harassment', hate: 'Hate or discrimination', sexual: 'Sexual or violent content', child: 'Harm to a child',
  private: 'Shows private information without consent', false: 'False information or a fake identity', spam: 'Advertising or spam', illegal: 'Other illegal content', other: 'Something else',
});
export const REPORT_OUTCOMES = Object.freeze({ kept: 'No action needed', removed: 'Removed', deactivated: 'Account deactivated', handled: 'Handled another way' });

export const STATUS = Object.freeze({
  UNCLAIMED: 'unclaimed',
  PENDING_EMAIL: 'pending_email',
  PENDING_APPROVAL: 'pending_approval',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
  DEACTIVATED: 'deactivated',
});

export const STATUS_LABEL = Object.freeze({
  unclaimed: 'Unclaimed profile',
  pending_email: 'Email not verified',
  pending_approval: 'Awaiting approval',
  verified: 'Verified',
  rejected: 'Rejected',
  deactivated: 'Deactivated',
});

export const ROLE = Object.freeze({ MAIN: 'super_admin', MODERATOR: 'moderator', ADMIN_MEMBER: 'admin_member', MEMBER: 'member' });
export const ROLE_LABEL = Object.freeze({ super_admin: 'Main Admin', moderator: 'Moderator', admin_member: 'Admin Member', member: 'Member' });
/** The three admin levels, highest first. */
export const ADMIN_LEVELS = Object.freeze([ROLE.MAIN, ROLE.MODERATOR, ROLE.ADMIN_MEMBER]);

/**
 * What each level may do. This is the only place in the app to change it. The backend checks it
 * on every call, and the pages use it to leave out what a person cannot use. The database has
 * its own copy in private.can(), see supabase/migrations/0001_schema.sql: change both together.
 */
const ADMIN_MEMBER_CAN = ['view', 'registrations'];
const MODERATOR_CAN = [...ADMIN_MEMBER_CAN, 'claims', 'members', 'batches', 'lists', 'duplicates', 'gallery', 'posts', 'reports'];
export const PERMISSIONS = Object.freeze({
  super_admin: [...MODERATOR_CAN, 'deleteMembers', 'roles', 'import', 'export', 'settings', 'source', 'audit'],
  moderator: MODERATOR_CAN,
  admin_member: ADMIN_MEMBER_CAN,
  member: [],
});
export const can = (role, permission) => !!PERMISSIONS[role]?.includes(permission);

/** Details that only a level with the permission "members" sees in the admin panel, together with the results of other education. The database does the same in admin_member_records(). */
export const PRIVATE_FIELDS = Object.freeze(['dob', 'birthday', 'birthYear', 'age', 'gender', 'address', 'cgpa', 'facebook', 'instagram', 'tiktok']);

/** The short guide "Who does what" in the admin panel. Keep it in step with PERMISSIONS above. */
export const ROLE_GUIDE = Object.freeze({
  super_admin: {
    job: 'Has full access and gives the other roles.',
    does: ['Adds administrators, and changes or removes Moderators and Admin Members', 'Decides deletion requests and deletes records', 'Exports members to Excel and imports records', 'Changes the settings and reads the audit log', 'Can also do everything a Moderator does'],
    note: 'Only the owner and a protected Main Admin can remove another Main Admin. Have at least two Main Admins, so the site does not depend on one person.',
  },
  moderator: {
    job: 'Edits member records, photos, events and news.',
    does: ['Checks ID cards and decides registrations', 'Helps people who cannot claim their profile', 'Corrects, deactivates and reactivates members', 'Fills in batches, and tidies companies, lists and duplicates', 'Checks photos before they appear in the gallery', 'Posts events and news', 'Decides reports about members, photos and entries'],
    note: 'Cannot give roles, delete or export records, change the settings, or edit someone with an admin role.',
  },
  admin_member: {
    job: 'Checks new registrations.',
    does: ['Checks the ID card of each new registration', 'Approves or cancels it, or asks for a clearer photo', 'Looks up members and sends them a message'],
    note: 'Cannot edit or export. Private details such as birth date, results and address stay hidden.',
  },
});

export const LIMITS = Object.freeze({
  pageSize: 24,
  sessionHours: 8,
  otpMinutes: 10,
  otpAttempts: 5,
  otpPerHour: 5,
  studentIdPerHour: 5,
  /** How long the ID card photo stays after a cancelled registration. privacy.html, ui/id-card.js and the database name the same number. */
  idCardKeepDays: 30,
  loginAttempts: 5,
  loginLockMinutes: 5,
  imageMaxBytes: 5 * 1024 * 1024,
  /** Passport size, 35 x 45 mm at 300 dots per inch. Every profile picture is saved at exactly this size. */
  photoWidthPx: 413,
  photoHeightPx: 531,
  imageStoredBytes: 60 * 1024,
  idCardMaxBytes: 15 * 1024 * 1024,
  idCardSizePx: 1200,
  idCardMinPx: 300,
  idCardStoredBytes: 250 * 1024,
  photoMaxBytes: 25 * 1024 * 1024,
  photoStoredBytes: 2 * 1024 * 1024,
  photoSizePx: 1600,
  /** Photos are saved below these sizes, so the storage and the monthly traffic last. `photoSmallPx` is for lists of photos. */
  photoAimBytes: 400 * 1024,
  photoSmallPx: 480,
  photoMinPx: 480,
  photosPerRequest: 10,
  openPhotoRequests: 3,
  reportsPerDay: 10,
  csvMaxBytes: 5 * 1024 * 1024,
  csvMaxRows: 5000,
});
