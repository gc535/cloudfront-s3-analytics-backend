#!/bin/bash

# Analytics Backend Deployment Script
# Fully automatic deployment with parameter validation

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default values
STACK_NAME=""
LOG_BUCKET=""
LOG_PREFIX=""
DIGEST_PREFIX="digest/"
CLOUDFRONT_DIST_ID=""
DEPLOYMENT_STAGE="Dev"
REGION="us-east-1"
SKIP_BUILD=false

# Function to print usage
usage() {
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Required Options:"
    echo "  -s, --stack-name NAME          CloudFormation stack name (required)"
    echo "  -b, --log-bucket NAME          S3 bucket containing CloudFront logs (required)"
    echo "  -p, --log-prefix PREFIX        Log prefix in bucket (required)"
    echo "  -c, --cloudfront-id ID         CloudFront distribution ID (required)"
    echo ""
    echo "Optional Options:"
    echo "  -d, --digest-prefix PREFIX     Digest prefix in bucket (default: digest/)"
    echo "  -t, --stage STAGE              Deployment stage (default: Dev)"
    echo "  -r, --region REGION            AWS region (default: us-east-2)"
    echo "  --skip-build                   Skip 'sam build' step"
    echo "  -h, --help                     Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 -s AnalyticsDomain1 -b my-logs-bucket -c E31ALREDKYYBNC -p cloudfront-logs/"
    echo "  $0 -s AnalyticsDomain1 -b my-logs-bucket -c E31ALREDKYYBNC -p logs/ -t Prod"
    exit 1
}

# Function to validate AWS CLI is installed
validate_aws_cli() {
    if ! command -v aws &> /dev/null; then
        echo -e "${RED}Error: AWS CLI is not installed${NC}"
        echo "Please install it from: https://aws.amazon.com/cli/"
        exit 1
    fi
}

# Function to validate SAM CLI is installed
validate_sam_cli() {
    if ! command -v sam &> /dev/null; then
        echo -e "${RED}Error: AWS SAM CLI is not installed${NC}"
        echo "Please install it from: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-sam-cli-install.html"
        exit 1
    fi
}

# Function to validate AWS credentials
validate_aws_credentials() {
    if ! aws sts get-caller-identity &> /dev/null; then
        echo -e "${RED}Error: AWS credentials are not configured${NC}"
        echo "Please run 'aws configure' or set AWS environment variables:"
        echo "  AWS_ACCESS_KEY_ID"
        echo "  AWS_SECRET_ACCESS_KEY"
        echo "  AWS_DEFAULT_REGION (optional)"
        exit 1
    fi
}

# Function to validate required parameters
validate_parameters() {
    local errors=0

    if [[ -z "$STACK_NAME" ]]; then
        echo -e "${RED}Error: Stack name is required${NC}"
        errors=$((errors + 1))
    fi

    if [[ -z "$LOG_BUCKET" ]]; then
        echo -e "${RED}Error: Log bucket name is required${NC}"
        errors=$((errors + 1))
    fi

    if [[ -z "$CLOUDFRONT_DIST_ID" ]]; then
        echo -e "${RED}Error: CloudFront distribution ID is required${NC}"
        errors=$((errors + 1))
    fi

    if [[ -z "$LOG_PREFIX" ]]; then
        echo -e "${RED}Error: Log prefix is required${NC}"
        errors=$((errors + 1))
    fi

    # Validate CloudFront ID format (starts with E, followed by alphanumeric)
    if [[ -n "$CLOUDFRONT_DIST_ID" ]] && [[ ! "$CLOUDFRONT_DIST_ID" =~ ^E[A-Z0-9]+$ ]]; then
        echo -e "${YELLOW}Warning: CloudFront distribution ID format may be invalid (should start with 'E' followed by alphanumeric characters)${NC}"
    fi

    # Note: Prefixes are normalized in Lambda code (handles both with/without trailing '/')

    if [[ $errors -gt 0 ]]; then
        echo ""
        usage
        exit 1
    fi
}

# Function to check if bucket exists (optional check, won't fail if can't access)
check_bucket_exists() {
    if aws s3api head-bucket --bucket "$LOG_BUCKET" --region "$REGION" 2>/dev/null; then
        echo -e "${GREEN}✓${NC} Log bucket exists: $LOG_BUCKET"
    else
        echo -e "${YELLOW}⚠${NC} Cannot verify log bucket exists: $LOG_BUCKET"
        echo -e "${YELLOW}   Make sure the bucket exists and you have permissions to access it${NC}"
    fi
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        -s|--stack-name)
            STACK_NAME="$2"
            shift 2
            ;;
        -b|--log-bucket)
            LOG_BUCKET="$2"
            shift 2
            ;;
        -c|--cloudfront-id)
            CLOUDFRONT_DIST_ID="$2"
            shift 2
            ;;
        -p|--log-prefix)
            LOG_PREFIX="$2"
            shift 2
            ;;
        -d|--digest-prefix)
            DIGEST_PREFIX="$2"
            shift 2
            ;;
        -t|--stage)
            DEPLOYMENT_STAGE="$2"
            shift 2
            ;;
        -r|--region)
            REGION="$2"
            shift 2
            ;;
        --skip-build)
            SKIP_BUILD=true
            shift
            ;;
        -h|--help)
            usage
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            usage
            ;;
    esac
done

# Main execution
echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   Analytics Backend Deployment${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

# Step 1: Validate prerequisites
echo -e "${YELLOW}[1/6]${NC} Validating prerequisites..."
validate_aws_cli
validate_sam_cli
validate_aws_credentials
echo -e "${GREEN}✓${NC} All prerequisites met"
echo ""

# Step 2: Validate parameters
echo -e "${YELLOW}[2/6]${NC} Validating parameters..."
validate_parameters
check_bucket_exists
echo -e "${GREEN}✓${NC} All parameters valid"
echo ""

# Step 3: Display deployment configuration
echo -e "${YELLOW}[3/6]${NC} Deployment configuration:"
echo "  Stack Name:          $STACK_NAME"
echo "  Log Bucket:          $LOG_BUCKET"
echo "  CloudFront ID:       $CLOUDFRONT_DIST_ID"
echo "  Log Prefix:          $LOG_PREFIX"
echo "  Digest Prefix:       $DIGEST_PREFIX"
echo "  Deployment Stage:    $DEPLOYMENT_STAGE"
echo "  Region:              $REGION"
echo ""

# Step 4: Install dependencies
echo -e "${YELLOW}[4/6]${NC} Installing Lambda dependencies..."
if [ ! -d "lambda/node_modules" ]; then
    cd lambda
    npm install --silent
    cd ..
    echo -e "${GREEN}✓${NC} Dependencies installed"
else
    echo -e "${GREEN}✓${NC} Dependencies already installed (node_modules exists)"
fi
echo ""

# Step 5: Build application
if [[ "$SKIP_BUILD" == false ]]; then
    echo -e "${YELLOW}[5/6]${NC} Building SAM application..."
    sam build
    echo -e "${GREEN}✓${NC} Build complete"
else
    echo -e "${YELLOW}[5/6]${NC} Skipping build (--skip-build flag set)"
fi
echo ""

# Step 6: Deploy stack
echo -e "${YELLOW}[6/6]${NC} Deploying stack..."
echo ""

sam deploy \
    --stack-name "$STACK_NAME" \
    --region "$REGION" \
    --capabilities CAPABILITY_IAM \
    --resolve-s3 \
    --no-confirm-changeset \
    --no-fail-on-empty-changeset \
    --parameter-overrides \
        "DeploymentStage=$DEPLOYMENT_STAGE" \
        "LogBucketName=$LOG_BUCKET" \
        "LogPrefix=$LOG_PREFIX" \
        "DigestPrefix=$DIGEST_PREFIX" \
        "CloudFrontDistributionId=$CLOUDFRONT_DIST_ID" \
        "LambdaSrcPath=./lambda/" \
    > /dev/null

echo -e "${GREEN}✓${NC} Deployment complete"
echo ""
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}   Deployment Successful!${NC}"
echo -e "${GREEN}========================================${NC}"
echo ""
echo -e "${BLUE}API Gateway URL available in CloudFormation stack outputs${NC}"
echo -e "${BLUE}To view the URL, run:${NC}"
echo "  aws cloudformation describe-stacks --stack-name $STACK_NAME --region $REGION --query 'Stacks[0].Outputs'"
echo ""
echo -e "${GREEN}Done!${NC}"
