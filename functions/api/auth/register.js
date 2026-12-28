import {json} from '../../_lib/auth.js';

// Password-based account creation is intentionally disabled.
// All new accounts must be created through the verified Google OAuth flow.
export async function onRequestPost() {
  return json({
    error: 'Create your account securely with Google. Password-based registration is disabled.'
  }, 405);
}
