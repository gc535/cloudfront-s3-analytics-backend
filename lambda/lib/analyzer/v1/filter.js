const EXCLUDED_PATHS = [
  '/_next/',         // Next.js internal assets
  '/__next',         // Next.js build
  '/api/',           // API routes (not page views)
  '/static/',        // Static assets
  '/assets/',        // Asset directories (images, etc - not page views)
  '/.well-known/',   // Security/config files
  '/wp-admin',       // WordPress probes
  '/wp-login',       // WordPress probes
  '/admin',          // Generic admin probes
  '/phpmyadmin',     // Database admin probes
  '/xmlrpc',         // WordPress API probes
  '/wp-content',     // WordPress probes
  '/wp-includes',    // WordPress probes
  '/vendor/',        // PHP vendor directory probes
  '/node_modules/',  // Node modules (shouldn't be public)
  '/.env',           // Environment file probes
  '/.git',           // Git directory probes
  '/ecp/',           // Microsoft Exchange probes
  '/owa/',           // Outlook Web Access probes
  '/aspnet_client/', // ASP.NET probes
  '/cgi-bin/',       // CGI probes
  '/servlet/',       // Java servlet probes
];

const ATTACK_PATTERNS = [
  /\/\./,              // Hidden files (starts with dot after slash like /.git)
  /\.\./,              // Directory traversal attempts
  /%00/,               // Null byte injection
  /[<>'"]/,            // XSS attempts
  /select.*from/i,     // SQL injection attempts
  /union.*select/i,    // SQL injection attempts
  /eval\(/i,           // Code injection
  /base64_decode/i,    // Payload encoding
  /script>/i,          // XSS
];

const PAGE_VIEW_EXTENSIONS = ['html', 'htm'];

const SEO_CONFIG_FILES = [
  '/robots.txt',
  '/humans.txt',
  '/sitemap.xml',
  '/sitemap-index.xml',
  '/feed.xml',
  '/rss.xml',
  '/atom.xml',
];

const isExcludedPath = (uri) => {
  return EXCLUDED_PATHS.some(path => uri.includes(path.toLowerCase()));
};

const hasAttackPattern = (uri) => {
  return ATTACK_PATTERNS.some(pattern => pattern.test(uri));
};

const extractExtension = (uri) => {
  const extensionMatch = uri.match(/\.([a-z0-9]+)$/i);
  return {
    hasExtension: extensionMatch !== null,
    extension: extensionMatch ? extensionMatch[1].toLowerCase() : null
  };
};

const isPageViewExtension = (extension) => {
  return PAGE_VIEW_EXTENSIONS.includes(extension);
};

const isSeoConfigFile = (uri) => {
  return SEO_CONFIG_FILES.some(file => uri.endsWith(file));
};


// ============================================================================
// Main API Export
// ============================================================================

/**
 * Determine if a CloudFront log entry represents a legitimate page view
 * 
 * Uses a whitelist-based approach:
 * - Clean URLs (no extension) are page views
 * - HTML files (.html, .htm) are page views
 * - Everything else is filtered out
 * 
 */
const isPageView = (logData) => {
  
  const uri = logData.uri.toLowerCase();

  if (isExcludedPath(uri)) {
    return false;
  }
  
  if (hasAttackPattern(uri)) {
    return false;
  }
  
  const { hasExtension, extension } = extractExtension(uri);
  
  if (!hasExtension) {
    return true;
  }
  
  if (isPageViewExtension(extension)) {
    return true;
  }
  
  if (isSeoConfigFile(uri)) {
    return false;
  }
  
  return false;
};

module.exports = {
  isPageView,
};

