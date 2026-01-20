// Base analytics structure with generic containers
const createBaseAnalytics = () => ({
  version: '1_0_0',
  timestamp: new Date().toISOString(), // timestamp placeholder, will be overwritten by cron job
  pageViews: {
    total: 0,
    byPage: {}
  },
  devices: {
    mobile: 0,
    desktop: 0,
    tablet: 0
  },
  os: {},
  browsers: {},
  performance: {
    avgResponseTime: 0,
    errorCount: 0,
    statusCodes: {}
  },
  campaigns: {},
  referrers: {
    platforms: {},
    direct: 0,
    search: {},
    social: {},
    tech: {},
    other: {}
  },
  geoData: {
    locations: {}
  },
  redirects: {
    total: 0,
    pages: {}
  },
  notFound: {
    total: 0,
    pages: {}
  }
});

// Daily analytics with hourly breakdown
exports.createDailyAnalytics = () => {
  const base = createBaseAnalytics();
  return {
    ...base,
    pageViews: {
      ...base.pageViews,
      byHour: Array(24).fill(0)
    },
    uniqueVisitors: {
      byIP: new Set(), // Set of all unique visitor IPs
      byHour: Array.from({ length: 24 }, () => new Set()) // Sets of IPs per hour, converted to counts
    },
    redirects: {
      ...base.redirects,
      byHour: Array(24).fill(0)
    },
    notFound: {
      ...base.notFound,
      byHour: Array(24).fill(0)
    }
  };
};

// Weekly analytics with 12-hour increments (2 periods per day for 7 days = 14 slots)
exports.createWeeklyAnalytics = () => {
  const base = createBaseAnalytics();
  return {
    ...base,
    start: null, // Week start date (ISO string)
    end: null,   // Week end date (ISO string)
    pageViews: {
      ...base.pageViews,
      by12HourPeriod: Array(14).fill(0) // 2 periods per day × 7 days
    },
    uniqueVisitors: {
      byIP: new Set(), // Set of all unique visitor IPs
      by12HourPeriod: Array(14).fill(0) // Counts of unique visitors per 12-hour period
    },
    redirects: {
      ...base.redirects,
      by12HourPeriod: Array(14).fill(0)
    },
    notFound: {
      ...base.notFound,
      by12HourPeriod: Array(14).fill(0)
    }
  };
};

// Monthly analytics with daily breakdowns
exports.createMonthlyAnalytics = () => {
  const base = createBaseAnalytics();
  return {
    ...base,
    start: null, // Month start date (ISO string)
    end: null,   // Month end date (ISO string)
    pageViews: {
      ...base.pageViews,
      byDay: Array(31).fill(0) // Days 1-31 of the month (max 31 days)
    },
    uniqueVisitors: {
      byIP: new Set(), // Set of all unique visitor IPs
      byDay: Array(31).fill(0) // Counts of unique visitors per day
    },
    redirects: {
      ...base.redirects,
      byDay: Array(31).fill(0)
    },
    notFound: {
      ...base.notFound,
      byDay: Array(31).fill(0)
    }
  };
}; 