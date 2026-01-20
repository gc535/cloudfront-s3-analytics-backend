const { getAnalyzer } = require('../../lib/analyzer');
const { LATEST_VERSION } = require('../constants');

const { buildResponse } = require('../../lib/response_base');
const { S3Client, PutObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({});

const analyzer = getAnalyzer(LATEST_VERSION);
const LOG_BUCKET = process.env.LOG_BUCKET;
const LOG_PREFIX = process.env.LOG_PREFIX;
const DIGEST_PREFIX = process.env.DIGEST_PREFIX;
const CLOUDFRONT_DISTRIBUTION_ID = process.env.CLOUDFRONT_DISTRIBUTION_ID;

if (!CLOUDFRONT_DISTRIBUTION_ID) {
  throw new Error('CLOUDFRONT_DISTRIBUTION_ID environment variable is required');
}

// Helper function to normalize prefix: ensures it ends with '/' if not empty
const normalizePrefix = (prefix) => {
  if (!prefix) return prefix;
  return prefix.endsWith('/') ? prefix : `${prefix}/`;
};

const listLogFiles = async (dateStr) => {
  // Use prefix matching: CLOUDFRONT_ID.DATE (e.g., "E31ALREDKYYBNC.2025-03-27")
  // This matches all hourly log files for the date: "E31ALREDKYYBNC.2025-03-27-04.xxx.gz"
  // Normalize LOG_PREFIX to ensure proper path construction
  const normalizedLogPrefix = normalizePrefix(LOG_PREFIX);
  const prefix = `${normalizedLogPrefix}${CLOUDFRONT_DISTRIBUTION_ID}.${dateStr}`;
  console.log(`[INFO]:Listing log files with prefix: ${prefix}`);
  
  let matchedFiles = [];
  let continuationToken = undefined;
  let isTruncated = true;

  // Paginate through results using prefix-based listing
  while (isTruncated) {
    const listCommand = new ListObjectsV2Command({
      Bucket: LOG_BUCKET,
      Prefix: prefix,
      MaxKeys: 1000,
      ContinuationToken: continuationToken
    });

    const response = await s3Client.send(listCommand);
    
    if (response.Contents) {
      matchedFiles = matchedFiles.concat(response.Contents);
    }
    
    isTruncated = response.IsTruncated || false;
    continuationToken = response.NextContinuationToken;
  }

  console.log(`[INFO]:Found ${matchedFiles.length} log files for date ${dateStr}`);
  
  return matchedFiles;
};

const saveDigest = async (dateStr, digest) => {
  // Normalize DIGEST_PREFIX to ensure proper path construction
  const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
  const putCommand = new PutObjectCommand({
    Bucket: LOG_BUCKET,
    Key: `${normalizedDigestPrefix}daily/${dateStr}_v_${LATEST_VERSION}.json`,
    Body: JSON.stringify(digest),
    ContentType: 'application/json'
  });

  await s3Client.send(putCommand);
};

exports.handler = async (event) => {
  try {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - 1);  // get yesterday
    targetDate.setHours(23, 59, 59, 999);  // Reset time to 23:59:59.999
    const dateStr = targetDate.toISOString().split('T')[0];  // Get the date in YYYY-MM-DD format
    
    // List log files
    const logFiles = await listLogFiles(dateStr);
    
    // Parse log entries
    const { logEntries, success, failed } = await analyzer.parseLogFiles(logFiles, dateStr);
    
    // Generate analytics
    const digest = analyzer.aggregateLogEntries(logEntries, success, failed);
    
    // Set timestamp to beginning of the day
    digest.timestamp = targetDate.toISOString();

    // Save analytics
    await saveDigest(dateStr, digest);

    return buildResponse(200, {
      message: `Analytics generated for ${dateStr}`,
      entriesProcessed: logEntries.length
    });

  } catch (error) {
    console.error('Error processing logs:', error);
    return buildResponse(500, { error: error.message });
  }
};
