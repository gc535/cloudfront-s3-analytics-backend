const { LATEST_VERSION } = require('../constants');
const { buildResponse } = require('../../lib/response_base');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({});
const LOG_BUCKET = process.env.LOG_BUCKET;
const DIGEST_PREFIX = process.env.DIGEST_PREFIX;

// Helper function to normalize prefix: ensures it ends with '/' if not empty
const normalizePrefix = (prefix) => {
  if (!prefix) return prefix;
  return prefix.endsWith('/') ? prefix : `${prefix}/`;
};

exports.handler = async (event) => {
  try {
    // Normalize DIGEST_PREFIX to ensure proper path construction
    const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
    
    const queryParams = event.queryStringParameters || {};
    
    // Default to 7 days, cap at 14 days, invalid input defaults to 14
    let days = parseInt(queryParams.days);
    if (isNaN(days) || days < 1) {
      days = queryParams.days !== undefined ? 14 : 7; // Invalid input -> 14, no input -> 7
    }
    days = Math.min(14, days);
    
    const dailyDigests = [];

    // Get date range from yesterday
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - 1);
    endDate.setHours(0, 0, 0, 0);
    
    for (let i = 0; i < days; i++) {
      const date = new Date(endDate);
      date.setDate(date.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      try {
        const getCommand = new GetObjectCommand({
          Bucket: LOG_BUCKET,
          Key: `${normalizedDigestPrefix}daily/${dateStr}_v_${LATEST_VERSION}.json`
        });

        const response = await s3Client.send(getCommand);
        const digest = JSON.parse(await response.Body.transformToString());
        dailyDigests.push(digest);
      } catch (error) {
        console.log(`[WARN]: No digest found for ${dateStr}`);
      }
    }

    return buildResponse(200, {
      version: LATEST_VERSION, 
      timeRange: {
        start: new Date(endDate.getTime() - (days * 86400000)).toISOString(),
        end: endDate.toISOString()
      },
      daily: dailyDigests,
    });

  } catch (error) {
    console.error('Error fetching daily data:', error);
    return buildResponse(500, { error: error.message });
  }
};
