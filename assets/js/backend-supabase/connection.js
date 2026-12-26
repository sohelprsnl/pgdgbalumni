/**
 * Which Supabase project the site talks to. tools/build-online.ps1 fills in the values.
 * The publishable key is meant to be public: the database decides what each person may do.
 * A secret key never belongs in this folder.
 */
export const PROJECT_URL = 'https://susdrvflyrtpuwvogdgn.supabase.co';
export const PUBLISHABLE_KEY = 'sb_publishable_lfxT44kas_1NPcpIVNhENA_TMSHIa50';
/** The public site key of Cloudflare Turnstile. Empty: no protection against robots. */
export const CAPTCHA_KEY = '';
