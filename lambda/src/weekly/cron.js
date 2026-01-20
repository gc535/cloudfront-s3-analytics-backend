const { LATEST_VERSION } = require('../constants');
const { buildResponse } = require('../../lib/response_base');
const { S3Client, GetObjectCommand, PutObjectCommand } = require('@aws-sdk/client-s3');
const { aggregateDailyDigestsToWeekly } = require('../../lib/analyzer/v1/aggregator');

const s3Client = new S3Client({});
const LOG_BUCKET = process.env.LOG_BUCKET;
const DIGEST_PREFIX = process.env.DIGEST_PREFIX;

// Helper function to normalize prefix: ensures it ends with '/' if not empty
const normalizePrefix = (prefix) => {
  if (!prefix) return prefix;
  return prefix.endsWith('/') ? prefix : `${prefix}/`;
};

const getWeekEndDate = (date) => {

  const weekEnd = new Date(date);
  const dayOfWeek = weekEnd.getDay();
  const daysToAdd = 6 - dayOfWeek;
  weekEnd.setDate(weekEnd.getDate() + daysToAdd);
  weekEnd.setHours(23, 59, 59, 999);
  return weekEnd;
};

const getWeekStartDate = (date) => {
  const weekStart = new Date(date);
  const dayOfWeek = weekStart.getDay();
  weekStart.setDate(weekStart.getDate() - dayOfWeek);
  weekStart.setHours(0, 0, 0, 0);
  return weekStart;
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


const saveWeeklyDigest = async (weekEndStr, digest) => {
  // Normalize DIGEST_PREFIX to ensure proper path construction
  const normalizedDigestPrefix = normalizePrefix(DIGEST_PREFIX);
  const putCommand = new PutObjectCommand({
    Bucket: LOG_BUCKET,
    Key: `${normalizedDigestPrefix}weekly/${weekEndStr}_v_${LATEST_VERSION}.json`,
    Body: JSON.stringify(digest),
    ContentType: 'application/json'
  });

  await s3Client.send(putCommand);
};

exports.handler = async (event) => {
  try {

    const targetDate = new Date();
    //const targetDate = new Date("2025-10-28");
    targetDate.setDate(targetDate.getDate() - 1);
    targetDate.setHours(23, 59, 59, 999);
    
    // Find the start date (Sunday of current week)
    const weekStartDate = getWeekStartDate(targetDate);
    const weekStartStr = weekStartDate.toISOString().split('T')[0];
    const weekEndDate = getWeekEndDate(targetDate);
    const weekEndStr = weekEndDate.toISOString().split('T')[0];
    
    console.log(`Processing weekly data from ${weekStartStr} to ${targetDate.toISOString().split('T')[0]} (week ending ${weekEndStr})`);
    
    const dailyDigests = [];
    const missingDates = [];
    for (let d = new Date(weekStartDate); d <= targetDate; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const dailyDigest = await loadDailyDigest(dateStr);
      if (dailyDigest !== null) {
        dailyDigests.push(dailyDigest);
      } else {
        missingDates.push(dateStr);
      }
    }
    
    if (dailyDigests.length === 0) {
      console.log(`[WARN]: No daily data found for week ${weekStartStr} to ${targetDate.toISOString().split('T')[0]}`);
      return buildResponse(200, {
        message: `No daily data found for week ${weekStartStr} to ${targetDate.toISOString().split('T')[0]}`,
        entriesProcessed: 0
      });
    }
    else {
      console.log(`[INFO]: Processing ${dailyDigests.length} daily digests...`);
    }
    
    const weeklyDigest = aggregateDailyDigestsToWeekly(dailyDigests);
    
    if (missingDates.length > 0) {
      weeklyDigest.missingDates = missingDates.sort();
    }
    
    weeklyDigest.timestamp = weekEndDate.toISOString();
    await saveWeeklyDigest(weekEndStr, weeklyDigest);
    
    return buildResponse(200, {
      message: `Weekly analytics generated for week ending ${weekEndStr}`,
      entriesProcessed: dailyDigests.length,
      weekRange: { start: weekStartStr, end: weekEndStr }
    });

  } catch (error) {
    console.error('Error processing weekly analytics:', error);
    return buildResponse(500, { error: error.message });
  }
};

