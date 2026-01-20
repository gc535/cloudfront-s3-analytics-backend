const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');

const s3Client = new S3Client({});

/**
 * Domain configuration structure:
 * {
 *   domains: [
 *     {
 *       domain: "default",
 *       logBucket: "your-log-bucket",
 *       logPrefix: "cloudfront-website-logs/",
 *       cloudfrontDistributionId: "E31ALREDKYYBNC",
 *       digestPrefix: "digest/"
 *     },
 *     {
 *       domain: "site1",
 *       logBucket: "site1-log-bucket",
 *       logPrefix: "logs/cloudfront/",
 *       cloudfrontDistributionId: "E123EXAMPLE456",
 *       digestPrefix: "digest/"
 *     }
 *   ]
 * }
 */

/**
 * Load domain configuration from S3 or environment variables
 * @param {string} configBucket - S3 bucket containing domain config
 * @param {string} configKey - S3 key for domain config file
 * @returns {Promise<Array>} Array of domain configurations
 */
const loadDomainConfigFromS3 = async (configBucket, configKey) => {
  try {
    const getCommand = new GetObjectCommand({
      Bucket: configBucket,
      Key: configKey
    });

    const response = await s3Client.send(getCommand);
    const configText = await response.Body.transformToString();
    const config = JSON.parse(configText);
    
    if (!config.domains || !Array.isArray(config.domains)) {
      throw new Error('Invalid domain configuration: missing "domains" array');
    }
    
    return config.domains;
  } catch (error) {
    console.error(`[ERROR]: Failed to load domain config from s3://${configBucket}/${configKey}:`, error);
    throw error;
  }
};

/**
 * Get domain configuration from environment variables (fallback for single domain)
 * @returns {Array} Array with single domain configuration
 */
const getDomainConfigFromEnv = () => {
  const domain = process.env.DOMAIN || 'default';
  const logBucket = process.env.LOG_BUCKET;
  const logPrefix = process.env.LOG_PREFIX || '';
  const cloudfrontDistributionId = process.env.CLOUDFRONT_DISTRIBUTION_ID || 'E31ALREDKYYBNC';
  const digestPrefix = process.env.DIGEST_PREFIX || 'digest/';

  if (!logBucket) {
    throw new Error('LOG_BUCKET environment variable is required when not using S3 domain config');
  }

  return [{
    domain,
    logBucket,
    logPrefix,
    cloudfrontDistributionId,
    digestPrefix
  }];
};

/**
 * Load domain configurations
 * Priority:
 * 1. S3 config file (if DOMAIN_CONFIG_BUCKET and DOMAIN_CONFIG_KEY are set)
 * 2. Environment variables (fallback for single domain deployments)
 * @param {Object} event - Lambda event (may contain domain filter)
 * @returns {Promise<Array>} Array of domain configurations to process
 */
exports.loadDomainConfigs = async (event = {}) => {
  const configBucket = process.env.DOMAIN_CONFIG_BUCKET;
  const configKey = process.env.DOMAIN_CONFIG_KEY || 'domain-config.json';
  
  let allDomains = [];

  // Try to load from S3 first
  if (configBucket) {
    try {
      allDomains = await loadDomainConfigFromS3(configBucket, configKey);
      console.log(`[INFO]: Loaded ${allDomains.length} domain(s) from S3 config`);
    } catch (error) {
      console.warn(`[WARN]: Failed to load domain config from S3, falling back to env vars:`, error.message);
      allDomains = getDomainConfigFromEnv();
    }
  } else {
    // Fall back to environment variables
    console.log('[INFO]: Using domain configuration from environment variables');
    allDomains = getDomainConfigFromEnv();
  }

  // Filter by domain if specified in event
  if (event.domain) {
    const filteredDomains = allDomains.filter(d => d.domain === event.domain);
    if (filteredDomains.length === 0) {
      throw new Error(`Domain "${event.domain}" not found in configuration`);
    }
    return filteredDomains;
  }

  return allDomains;
};

/**
 * Validate domain configuration
 * @param {Object} domainConfig - Domain configuration object
 * @returns {Object} Validated domain configuration
 */
exports.validateDomainConfig = (domainConfig) => {
  const required = ['domain', 'logBucket'];
  const missing = required.filter(field => !domainConfig[field]);
  
  if (missing.length > 0) {
    throw new Error(`Invalid domain config: missing required fields: ${missing.join(', ')}`);
  }

  return {
    domain: domainConfig.domain,
    logBucket: domainConfig.logBucket,
    logPrefix: domainConfig.logPrefix || '',
    cloudfrontDistributionId: domainConfig.cloudfrontDistributionId || 'E31ALREDKYYBNC',
    digestPrefix: domainConfig.digestPrefix || 'digest/'
  };
};
