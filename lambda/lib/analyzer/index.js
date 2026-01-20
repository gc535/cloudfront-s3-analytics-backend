const v1 = require('./v1/index');

// Version router
const getAnalyzer = (version = '1_0_0') => {
  const majorVersion = version.split('_')[0];
  
  switch (majorVersion) {
    case '1':
      return v1;
    // Add cases for future versions
    default:
      console.warn(`Unknown version ${version}, falling back to v1`);
      return v1;
  }
};

module.exports = {
  getAnalyzer,
}