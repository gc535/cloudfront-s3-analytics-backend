const { BOT_PATTERNS } = require('./constants');
const { isPageView } = require('./filter');
const { gunzip } = require('zlib');
const { promisify } = require('util');
const gunzipAsync = promisify(gunzip);

const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({});
const LOG_BUCKET = process.env.LOG_BUCKET;

const parseUtmParams = (url) => {
  try {
    const parsedUrl = new URL(url);
    const params = parsedUrl.searchParams;
    return {
      source: params.get('utm_source') || null,
      medium: params.get('utm_medium') || null,
      campaign: params.get('utm_campaign') || null,
      content: params.get('utm_content') || null,
      term: params.get('utm_term') || null
    };
  } catch (e) {
    return null;
  }
};

const parseUserAgent = (userAgent) => {
  const ua = decodeURIComponent(userAgent).toLowerCase();
  
  // Device detection
  let device = 'desktop';
  if (ua.includes('mobile')) device = 'mobile';
  else if (ua.includes('tablet')) device = 'tablet';

  // OS detection
  let os = 'other';
  if (ua.includes('iphone') || ua.includes('ipad') || ua.includes('ios')) os = 'ios';
  else if (ua.includes('android')) os = 'android';
  else if (ua.includes('windows')) os = 'windows';
  else if (ua.includes('mac os')) os = 'macos';

  // Browser detection
  let browser = 'other';
  if (ua.includes('instagram')) browser = 'instagram';
  else if (ua.includes('facebook')) browser = 'facebook';
  else if (ua.includes('chrome')) browser = 'chrome';
  else if (ua.includes('safari') && !ua.includes('chrome')) browser = 'safari';
  else if (ua.includes('firefox')) browser = 'firefox';
  else if (ua.includes('edge')) browser = 'edge';

  return { device, os, browser };
};

const isBot = (userAgent) => {
  const ua = decodeURIComponent(userAgent).toLowerCase();
  
  // Check if it's a bot
  const isSearchBot = BOT_PATTERNS.SEARCH_BOTS.some(pattern => 
    ua.includes(pattern)
  );
  
  const isGoodBot = BOT_PATTERNS.GOOD_BOTS.some(pattern => 
    ua.includes(pattern)
  );

  return {
    isBot: isSearchBot || isGoodBot,
    type: isGoodBot ? 'good_bot' : (isSearchBot ? 'search_bot' : null)
  };
};

const parseLogLine = (line) => {
  if (line.startsWith('#')) return null;
  const fields = line.split('\t');
  if (fields.length < 33) return null; // CloudFront logs have 33 fields as per header
  
  try {
    const baseData = {
      date: fields[0],
      time: fields[1],
      edge_location: fields[2],
      bytes_sent: parseInt(fields[3]),
      ip: fields[4],
      method: fields[5],
      host: fields[6],
      uri: decodeURIComponent(fields[7]),
      status: parseInt(fields[8]),
      referer: decodeURIComponent(fields[9]),
      userAgent: fields[10],
      query: decodeURIComponent(fields[11]),
      timeTaken: parseFloat(fields[18]),
      protocol: fields[16],
      contentType: fields[30]
    };
  
    const botCheck = isBot(baseData.userAgent);
    if (botCheck.isBot) return null;
  
    // Determine if it's a page view using the filter module
    const validPageView = isPageView(baseData);
    if (!validPageView) return null;
  
    // Parse user agent
    const uaInfo = parseUserAgent(baseData.userAgent);
  
    // Parse UTM parameters if referer exists
    const utmParams = parseUtmParams(baseData.referer);
  
    return {
      ...baseData,
      ...uaInfo,
      utmParams,
    };
  } catch (e) {
    console.error('Error parsing log line:', e);
    return null;
  }
};


exports.parseLogFiles = async (logFiles, dateStr) => {
  const logEntries = [];
  const success = [];
  const failed = [];

  for (const file of logFiles) {
    console.log(`processing file: ${file.Key}`);
    const getCommand = new GetObjectCommand({
      Bucket: LOG_BUCKET,
      Key: file.Key
    });

    const response = await s3Client.send(getCommand);
    const buffer = await response.Body.transformToByteArray();
    const unzipped = await gunzipAsync(buffer);
    const lines = unzipped.toString().split('\n');

    for (const line of lines) {
      const entry = parseLogLine(line);
      if (entry) {
        logEntries.push(entry);
        // Categorize page views by success/failure based on status code
        // Success: 2xx (success) and 3xx (redirects)
        // Failed: 4xx (client errors) and 5xx (server errors)
        if (entry.status >= 200 && entry.status < 400) {
          success.push(line);
        } else {
          failed.push(line);
        }
      }
    }
  }

  console.log(`processed ${logEntries.length} valid entries from ${logFiles.length} files on date: ${dateStr}`);

  return { logEntries, success, failed };
};
