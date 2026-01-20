# Analytics Backend

A generic analytics backend system for processing CloudFront logs and generating daily, weekly, and monthly analytics.

## Overview

This stack provides:
- **Daily Analytics**: Processes CloudFront logs daily and generates analytics digests
- **Weekly Analytics**: Aggregates daily analytics into weekly summaries
- **Monthly Analytics**: Aggregates daily analytics into monthly summaries
- **REST API**: HTTP endpoints to retrieve analytics data

## Deployment

### Prerequisites

1. AWS SAM CLI installed
2. Node.js and npm installed
3. AWS credentials configured

### Setup

1. Install dependencies:
```bash
cd ./lambda
npm install
cd ..
```

2. Deploy using SAM CLI:
```bash
sam build
sam deploy --guided
```

Or with parameters:
```bash
sam deploy \
  --parameter-overrides \
    LogBucketName=your-log-bucket \
    LogPrefix=cloudfront-logs/ \
    DigestPrefix=digest/ \
    DeploymentStage=Prod
```

### Deploying for Multiple Domains

To deploy this stack for multiple domains/websites, deploy separate stack instances with different parameters:

```bash
# Domain 1
sam deploy --stack-name AnalyticsDomain1 \
  --parameter-overrides \
    LogBucketName=domain1-log-bucket \
    LogPrefix=cloudfront-logs/ \
    DigestPrefix=digest/ \
    DeploymentStage=Prod

# Domain 2
sam deploy --stack-name AnalyticsDomain2 \
  --parameter-overrides \
    LogBucketName=domain2-log-bucket \
    LogPrefix=logs/cloudfront/ \
    DigestPrefix=digest/ \
    DeploymentStage=Prod
```

## API Endpoints

After deployment, the API Gateway will provide endpoints:

- `GET /daily?days=7` - Get daily analytics
- `GET /weekly?weeks=4` - Get weekly analytics
- `GET /monthly?months=6` - Get monthly analytics

### Query Parameters

- `days` (for `/daily`): Number of days to retrieve (default: 7, max: 14)
- `weeks` (for `/weekly`): Number of weeks to retrieve (default: 4, max: 12)
- `months` (for `/monthly`): Number of months to retrieve (default: 6, max: 12)

## Architecture

### Scheduled Functions (Cron Jobs)

- **Daily Cron** (04:30 UTC): Processes yesterday's CloudFront logs
- **Weekly Cron** (04:35 UTC): Aggregates daily digests into weekly summaries
- **Monthly Cron** (04:40 UTC): Aggregates daily digests into monthly summaries

### API Functions

- **Daily Get**: Retrieves daily analytics digests
- **Weekly Get**: Retrieves weekly analytics digests
- **Monthly Get**: Retrieves monthly analytics digests

### S3 Structure

Analytics digests are stored in the log bucket with the following structure:
```
{DigestPrefix}daily/{date}_v{version}.json
{DigestPrefix}weekly/{weekEndDate}_v{version}.json
{DigestPrefix}monthly/{monthEndDate}_v{version}.json
```

Example:
```
digest/daily/2025-01-15_v1.json
digest/weekly/2025-01-18_v1.json
digest/monthly/2025-01-31_v1.json
```

## CloudFront Log Requirements

CloudFront logs should be in the standard CloudFront log format, stored in S3 with the pattern:
```
{LogPrefix}{CloudFrontDistributionId}.{YYYY-MM-DD}-{HH}.{random}.gz
```

Example:
```
cloudfront-logs/E31ALREDKYYBNC.2025-01-15-04.abc123.gz
```

The Lambda functions automatically discover logs by matching the prefix pattern.

## Configuration

### Environment Variables

For daily cron function, you can configure:
- `CLOUDFRONT_DISTRIBUTION_ID`: CloudFront distribution ID for log file discovery (default: 'E31ALREDKYYBNC')

Note: Update the `CLOUDFRONT_DISTRIBUTION_ID` constant in `lambda/src/daily/cron.js` or set it via environment variable if needed.

## Notes

- The schema should be backward compatible - keep this in mind during development
- Logs are processed with a 1-day delay (yesterday's logs)
- Weekly and monthly aggregations depend on daily digests being available

## License

MIT
