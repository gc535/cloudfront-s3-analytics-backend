const parser = require('./parser');
const aggregator = require('./aggregator');


module.exports = {
  parseLogFiles: parser.parseLogFiles,  // Ensure these are correctly exported
  aggregateLogEntries: aggregator.aggregateLogEntries,
};