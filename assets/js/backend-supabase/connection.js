/**
 * Which Supabase project the site talks to. tools/build-online.ps1 fills in the values.
 * The publishable key is meant to be public: the database decides what each person may do.
 * A secret key never belongs in this folder.
 */
export const PROJECT_URL = 'https://fsbfbfxypsunrqpkahdz.supabase.co';
export const PUBLISHABLE_KEY = 'sb_publishable_KLS-H_-nzTTzT07GnFfvog_3yGu4GMT';
/**
 * The login for the reviewers of Google Play: { email, url, key }. It opens another project that holds invented people only,
 * so it does not exist in the database of the real members and no rule there has to hold it back. Empty: no such login.
 */
export const REVIEW = { email: 'google.review@sample.example', url: 'https://susdrvflyrtpuwvogdgn.supabase.co', key: 'sb_publishable_lfxT44kas_1NPcpIVNhENA_TMSHIa50' };
/** The public site key of Cloudflare Turnstile. Empty: no protection against robots. */
export const CAPTCHA_KEY = '0x4AAAAAAHD3zTUvRFPYQPhf';
