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

const getWeekEndDate = (date) => {
  // Get the Saturday (end of current week) for the given date
  // This could be today if it's Saturday, or a future date if it's Sunday-Friday
  const weekEnd = new Date(date);
  const dayOfWeek = weekEnd.getDay();
  const daysToAdd = 6 - dayOfWeek;
  weekEnd.setDate(weekEnd.getDate() + daysToAdd);
  weekEnd.setHours(23, 59, 59, 999);
  return weekEnd;
};

exports.handler = async (event) => {
  try {
    // Normalize DIGEST_PREFIX to ensure proper path construction
    const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
    
    const queryParams = event.queryStringParameters || {};

    // Default to 4 weeks, cap at 12 weeks, invalid input defaults to 12
    let weeks = parseInt(queryParams.weeks);
    if (isNaN(weeks) || weeks < 1) {
      weeks = queryParams.weeks !== undefined ? 12 : 4; // Invalid input -> 12, no input -> 4
    }
    weeks = Math.min(12, weeks);
    
    const weekEndDate = getWeekEndDate(new Date());
    
    const weeklyDigests = [];
    for (let i = 0; i < weeks; i++) {
      const targetWeekEndDate = new Date(weekEndDate);
      targetWeekEndDate.setDate(targetWeekEndDate.getDate() - (i * 7));
      const targetWeekEndDateStr = targetWeekEndDate.toISOString().split('T')[0];

      try {
        const getCommand = new GetObjectCommand({
          Bucket: LOG_BUCKET,
          Key: `${normalizedDigestPrefix}weekly/${targetWeekEndDateStr}_v_${LATEST_VERSION}.json`
        });

        const response = await s3Client.send(getCommand);
        const digest = JSON.parse(await response.Body.transformToString());
        weeklyDigests.push(digest);
      } catch (error) {
        console.log(`[WARN]: No weekly digest found for ${targetWeekEndDateStr}`);
      }
    }

    // Calculate time range
    const weekStartDate = new Date(weekEndDate);
    weekStartDate.setDate(weekStartDate.getDate() - ((weeks - 1) * 7));
    weekStartDate.setHours(0, 0, 0, 0);

    return buildResponse(200, {
      version: LATEST_VERSION, 
      timeRange: {
        start: weekStartDate.toISOString(),
        end: weekEndDate.toISOString()
      },
      weekly: weeklyDigests,
    });

  } catch (error) {
    console.error('Error fetching weekly data:', error);
    return buildResponse(500, { error: error.message });
  }
};








