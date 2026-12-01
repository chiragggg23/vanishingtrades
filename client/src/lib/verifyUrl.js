/** The public page that checks a certificate code. */
export const verifyUrl = (code, origin = window.location.origin) =>
  `${origin}/verify/${encodeURIComponent(code)}`;
