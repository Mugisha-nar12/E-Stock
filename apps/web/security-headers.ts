/**
 * What the server that delivers the web app must send with every file.
 * The preview server sends them too, so the browser tests prove that the app works with them.
 */
export const securityHeaders = {
  'Content-Security-Policy': [
    "default-src 'self'",
    // Dialogs and menus add a style element to stop the page behind them from scrolling.
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; '),
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), geolocation=(), microphone=()',
};
