# Analytics Backend

Generic analytics backend system for processing CloudFront logs and generating daily, weekly, and monthly analytics.

## Quick Start

1. **Install Lambda dependencies:**
```bash
cd lambda
npm install
cd ..
```

2. **Deploy using the deployment script:**
```bash
./deploy.sh \
  --stack-name AnalyticsDomain1 \
  --log-bucket your-log-bucket \
  --cloudfront-id E31ALREDKYYBNC \
  --log-prefix cloudfront-logs/
```

## Deployment Script Usage

```bash
./deploy.sh [OPTIONS]
```

### Required Parameters
- `-s, --stack-name NAME` - CloudFormation stack name
- `-b, --log-bucket NAME` - S3 bucket containing CloudFront logs
- `-c, --cloudfront-id ID` - CloudFront distribution ID
- `-p, --log-prefix PREFIX` - Log prefix in bucket (e.g., `cloudfront-logs/`)

### Optional Parameters
- `-d, --digest-prefix PREFIX` - Digest prefix in bucket (default: `digest/`)
- `-t, --stage STAGE` - Deployment stage (default: `Dev`)
- `-r, --region REGION` - AWS region (default: `us-east-2`)
- `--skip-build` - Skip `sam build` step

### Examples

Deploy for a single domain:
```bash
./deploy.sh -s AnalyticsDomain1 -b my-logs-bucket -c E31ALREDKYYBNC -p cloudfront-logs/
```

Deploy for production with custom prefixes:
```bash
./deploy.sh \
  -s AnalyticsDomain1 \
  -b my-logs-bucket \
  -c E31ALREDKYYBNC \
  -p logs/cloudfront/ \
  -d analytics/ \
  -t Prod
```

Deploy for multiple domains (run separately for each):
```bash
# Domain 1
./deploy.sh -s AnalyticsDomain1 -b domain1-logs -c E31ALREDKYYBNC -p cloudfront-logs/

# Domain 2
./deploy.sh -s AnalyticsDomain2 -b domain2-logs -c E123EXAMPLE456 -p logs/cloudfront/
```

## API Endpoints

After deployment, the API Gateway provides:
- `GET /daily?days=7` - Daily analytics
- `GET /weekly?weeks=4` - Weekly analytics
- `GET /monthly?months=6` - Monthly analytics

## Prerequisites

- AWS SAM CLI installed
- Node.js and npm installed
- AWS credentials configured (`aws configure` or environment variables)
