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

const getMonthEndDate = (date) => {
  const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
  monthEnd.setHours(23, 59, 59, 999);
  return monthEnd;
};

exports.handler = async (event) => {
  try {
    // Normalize DIGEST_PREFIX to ensure proper path construction
    const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
    
    const queryParams = event.queryStringParameters || {};
    
    // Default to 6 months, cap at 12 months, invalid input defaults to 12
    let months = parseInt(queryParams.months);
    if (isNaN(months) || months < 1) {
      months = queryParams.months !== undefined ? 12 : 6; // Invalid input -> 12, no input -> 6
    }
    months = Math.min(12, months);
    
    const monthEndDate = getMonthEndDate(new Date());
    
    const monthlyDigests = [];
    for (let i = 0; i < months; i++) {
      const targetMonth = new Date(monthEndDate.getFullYear(), monthEndDate.getMonth() - i, 1);
      const targetMonthEndDate = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0);
      const targetMonthEndDateStr = targetMonthEndDate.toISOString().split('T')[0];

      try {
        const getCommand = new GetObjectCommand({
          Bucket: LOG_BUCKET,
          Key: `${normalizedDigestPrefix}monthly/${targetMonthEndDateStr}_v_${LATEST_VERSION}.json`
        });

        const response = await s3Client.send(getCommand);
        const digest = JSON.parse(await response.Body.transformToString());
        monthlyDigests.push(digest);
      } catch (error) {
        console.log(`[WARN]: No monthly digest found for ${targetMonthEndDateStr}`);
      }
    }

    // Calculate time range
    const startMonth = new Date(monthEndDate.getFullYear(), monthEndDate.getMonth() - (months - 1), 1);
    const monthStartDate = new Date(startMonth.getFullYear(), startMonth.getMonth() + 1, 0);
    monthStartDate.setHours(0, 0, 0, 0);

    return buildResponse(200, {
      version: LATEST_VERSION, 
      timeRange: {
        start: monthStartDate.toISOString(),
        end: monthEndDate.toISOString()
      },
      monthly: monthlyDigests,
    });

  } catch (error) {
    console.error('Error fetching monthly data:', error);
    return buildResponse(500, { error: error.message });
  }
};








