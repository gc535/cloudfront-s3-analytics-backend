const { LATEST_VERSION } = require('../constants');
const { buildResponse } = require('../../lib/response_base');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { aggregateDailyDigestsToMonthly } = require('../../lib/analyzer/v1/aggregator');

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

const getMonthStartDate = (date) => {
  const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
  monthStart.setHours(0, 0, 0, 0);
  return monthStart;
};

const loadDailyDigest = async (dateStr) => {
  // Normalize DIGEST_PREFIX to ensure proper path construction
  const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
  try {
    const getCommand = new GetObjectCommand({
      Bucket: LOG_BUCKET,
      Key: `${normalizedDigestPrefix}daily/${dateStr}_v_${LATEST_VERSION}.json`
    });
    const response = await s3Client.send(getCommand);
    return JSON.parse(await response.Body.transformToString());
  } catch (error) {
    console.log(`[INFO]: No daily digest found for ${dateStr}`);
    return null;
  }
};


const saveMonthlyDigest = async (monthEndStr, digest) => {
  // Normalize DIGEST_PREFIX to ensure proper path construction
  const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
  const putCommand = new PutObjectCommand({
    Bucket: LOG_BUCKET,
    Key: `${normalizedDigestPrefix}monthly/${monthEndStr}_v_${LATEST_VERSION}.json`,
    Body: JSON.stringify(digest),
    ContentType: 'application/json'
  });

  await s3Client.send(putCommand);
};

exports.handler = async (event) => {
  try {

    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() - 1);
    targetDate.setHours(23, 59, 59, 999);
    
    const monthStartDate = getMonthStartDate(targetDate);
    const monthStartStr = monthStartDate.toISOString().split('T')[0];
    const monthEndDate = getMonthEndDate(targetDate);
    const monthEndStr = monthEndDate.toISOString().split('T')[0];
    
    console.log(`Processing monthly data from ${monthStartStr} to ${targetDate.toISOString().split('T')[0]} (month ending ${monthEndStr})`);
    
    const dailyDigests = [];
    const missingDates = [];
    for (let d = new Date(monthStartDate); d <= targetDate; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dailyDigest = await loadDailyDigest(dateStr);
      if (dailyDigest !== null) {
        dailyDigests.push(dailyDigest);
      } else {
        missingDates.push(dateStr);
      }
    }
    
    if (dailyDigests.length === 0) {
      console.log(`[WARN]: No daily data found for month ${monthStartStr} to ${targetDate.toISOString().split('T')[0]}`);
      return buildResponse(200, {
        message: `No daily data found for month ${monthStartStr} to ${targetDate.toISOString().split('T')[0]}`,
        entriesProcessed: 0
      });
    }
    else {
      console.log(`[INFO]: Processing ${dailyDigests.length} daily digests...`);
    }
    
    const monthlyDigest = aggregateDailyDigestsToMonthly(dailyDigests);
    
    if (missingDates.length > 0) {
      monthlyDigest.missingDates = missingDates.sort();
    }
    
    monthlyDigest.timestamp = monthEndDate.toISOString();
    await saveMonthlyDigest(monthEndStr, monthlyDigest);
    
    return buildResponse(200, {
      message: `Monthly analytics generated for month ending ${monthEndStr}`,
      entriesProcessed: dailyDigests.length,
      monthRange: { start: monthStartStr, end: monthEndStr },
      sourceData: 'daily'
    });

  } catch (error) {
    console.error('Error processing monthly analytics:', error);
    return buildResponse(500, { error: error.message });
  }
};

