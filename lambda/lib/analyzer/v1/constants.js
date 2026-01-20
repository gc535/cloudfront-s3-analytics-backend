
const SOCIAL_PLATFORMS = {
  'instagram.com': 'Instagram',
  'facebook.com': 'Facebook',
  'twitter.com': 'Twitter',
  'x.com': 'Twitter',
  'youtube.com': 'YouTube',
  'reddit.com': 'Reddit',
  'linkedin.com': 'LinkedIn',
  't.co': 'Twitter', // Twitter's URL shortener
  'fb.me': 'Facebook', // Facebook's URL shortener
  'pin.it': 'Pinterest', // Pinterest's URL shortener
  'producthunt.com': 'ProductHunt',
  'hn.algolia.com': 'HackerNews',
  'news.ycombinator.com': 'HackerNews',
  'medium.com': 'Medium',
  'dev.to': 'DevTo',
  'indiegogo.com': 'Indiegogo',
  'kickstarter.com': 'Kickstarter',
  'tiktok.com': 'TikTok',
  'discord.com': 'Discord',
  'slack.com': 'Slack'
};

const SEARCH_ENGINES = {
  'google': 'Google',
  'bing.com': 'Bing',
  'yahoo.com': 'Yahoo',
  'duckduckgo.com': 'DuckDuckGo',
  'baidu.com': 'Baidu',
  'yandex.com': 'Yandex',
  'ecosia.org': 'Ecosia'
};

const TECH_PLATFORMS = {
  'github.com': 'GitHub',
  'gitlab.com': 'GitLab',
  'stackoverflow.com': 'StackOverflow',
  'netlify.com': 'Netlify',
  'vercel.com': 'Vercel',
  'heroku.com': 'Heroku'
};

// Add bot detection patterns
const BOT_PATTERNS = {
  SEARCH_BOTS: [
    // Search engine bots
    'googlebot',
    'bingbot',
    'yandexbot',
    'duckduckbot',
    'baiduspider',
    'yahoo! slurp',
    'applebot',
    'slurp',
    'msnbot',
    'teoma',
    'alexa',
    'archive.org_bot',
    'ia_archiver',
    // Social media bots
    'twitterbot',
    'facebookexternalhit',
    'facebot',
    'linkedinbot',
    'whatsapp',
    'telegrambot',
    'slackbot',
    'discordbot',
    'pinterestbot',
    'redditbot',
    // Generic bot signatures
    'bot',
    'spider',
    'crawler',
    'scraper',
    'scraping',
    // Monitoring bots
    'pingdom',
    'uptimerobot',
    'statuscake',
    'newrelic',
    'datadoghq',
    'google-structured-data-testing-tool',
    // Security scanners
    'nessus',
    'qualysguard',
    'scanalert',
    'nikto',
    'nmap',
    'masscan',
    'openvas',
    'acunetix',
    // SEO/Analytics tools
    'semrush',
    'ahrefs',
    'majestic',
    'moz.com',
    'screaming frog',
    'serpstat',
    // Development tools
    'postman',
    'insomnia',
    'curl/',
    'wget/',
    'python-requests',
    'apache-httpclient',
    'java/',
    'node-fetch',
    'axios/',
    'go-http-client',
    'okhttp',
    'httpx',
    // AI scrapers
    'gptbot',
    'chatgpt',
    'claude-web',
    'anthropic-ai',
    'bard',
    'cohere-ai',
    'perplexity',
    'youbot',
    'ccbot',
    'omgilibot',
    'bytespider',  // ByteDance/TikTok
    'petalbot',    // Huawei
    // Aggressive crawlers
    'ahrefsbot',
    'semrushbot',
    'dotbot',
    'rogerbot',
    'exabot',
    'serpstatbot',
    'mj12bot',
    'blexbot',
    'dataprovider',
    'megaindex',
    // Misc
    'headless',
    'phantom',
    'selenium',
    'puppeteer',
    'playwright'
  ],
  // Known good bots we might want to track separately
  GOOD_BOTS: [
    'chrome-lighthouse',
    'google page speed',
    'gtmetrix',
    'pingdom'
  ]
};

module.exports = { 
  SOCIAL_PLATFORMS, 
  SEARCH_ENGINES, 
  TECH_PLATFORMS, 
  BOT_PATTERNS 
};
