const { createDailyAnalytics, createWeeklyAnalytics, createMonthlyAnalytics } = require('./types');
const { SOCIAL_PLATFORMS, SEARCH_ENGINES, TECH_PLATFORMS } = require('./constants');

const getReferrerPlatform = (referer) => {
    if (referer === '-' || !referer) return 'direct';
  
    try {
      const url = new URL(referer);
      const domain = url.hostname.toLowerCase();
  
      // Check for social platforms
      for (const [key, platform] of Object.entries(SOCIAL_PLATFORMS)) {
        if (domain.includes(key)) return platform;
      }
  
      // Check for search engines
      for (const [key, engine] of Object.entries(SEARCH_ENGINES)) {
        if (domain.includes(key)) return engine;
      }
  
      // Check for tech platforms
      for (const [key, platform] of Object.entries(TECH_PLATFORMS)) {
        if (domain.includes(key)) return platform;
      }
  
      // If not matched, return the domain
      return domain;
    } catch (e) {
      return 'invalid';
    }
  };


exports.aggregateLogEntries = (logEntries, success, failed) => {

  let analytics = createDailyAnalytics();
  let totalResponseTime = 0;
  let pageViewCount = 0;

  logEntries.forEach(entry => {
    if (!entry) return;

    if (entry.status === 404) {
      // Handle 404 entries
      analytics.notFound.total++;
      
      // Track hourly distribution
      const hour = parseInt(entry.time.split(':')[0]);
      analytics.notFound.byHour[hour]++;

      // Initialize page entry if it doesn't exist
      if (!analytics.notFound.pages[entry.uri]) {
        analytics.notFound.pages[entry.uri] = {
          requests: []
        };
      }

      // Add request details to the page
      analytics.notFound.pages[entry.uri].requests.push({
        method: entry.method,
        ip: entry.ip,
        timestamp: `${entry.date} ${entry.time}`
      });

      return; // Skip regular analytics processing for 404s
    }

    if (entry.status === 301) {
      // Handle 301 entries
      analytics.redirects.total++;
      
      // Track hourly distribution
      const hour = parseInt(entry.time.split(':')[0]);
      analytics.redirects.byHour[hour]++;

      // Initialize page entry if it doesn't exist
      if (!analytics.redirects.pages[entry.uri]) {
        analytics.redirects.pages[entry.uri] = {
          requests: []
        };
      }

      // Add request details to the page
      analytics.redirects.pages[entry.uri].requests.push({
        method: entry.method,
        ip: entry.ip,
        timestamp: `${entry.date} ${entry.time}`
      });

      return; // Skip regular analytics processing for 301s
    }


    // TODO: consider do a user based total view count instead. Keep the page/resource based as seperate metrics.


    // count actual page views for certain metrics
    analytics.pageViews.total++;
    analytics.pageViews.byPage[entry.uri] = (analytics.pageViews.byPage[entry.uri] || 0) + 1;
    const hour = parseInt(entry.time.split(':')[0]);
    analytics.pageViews.byHour[hour]++;
    
    // Track unique visitors by hour
    analytics.uniqueVisitors.byIP.add(entry.ip);
    analytics.uniqueVisitors.byHour[hour].add(entry.ip);
    
    pageViewCount++;
    

    // Device and browser stats
    analytics.devices[entry.device]++;
    analytics.browsers[entry.browser] = (analytics.browsers[entry.browser] || 0) + 1;
    analytics.os[entry.os] = (analytics.os[entry.os] || 0) + 1;

    // Performance metrics
    totalResponseTime += entry.timeTaken;
    analytics.performance.statusCodes[entry.status] = 
      (analytics.performance.statusCodes[entry.status] || 0) + 1;
    if (entry.status >= 400) analytics.performance.errorCount++;

    // Campaign tracking
    if (entry.utmParams) {
      if (entry.utmParams.source) {
        if (!analytics.campaigns[entry.utmParams.source]) {
          analytics.campaigns[entry.utmParams.source] = {};
        }
        
        if (entry.utmParams.medium) {
          if (!analytics.campaigns[entry.utmParams.source][entry.utmParams.medium]) {
            analytics.campaigns[entry.utmParams.source][entry.utmParams.medium] = {};
          }
          
          if (entry.utmParams.campaign) {
            analytics.campaigns[entry.utmParams.source][entry.utmParams.medium][entry.utmParams.campaign] = 
              (analytics.campaigns[entry.utmParams.source][entry.utmParams.medium][entry.utmParams.campaign] || 0) + 1;
          }
        }
      }
    }

    // Enhanced referrer tracking
    const platform = getReferrerPlatform(entry.referer);
    analytics.referrers.platforms[platform] = (analytics.referrers.platforms[platform] || 0) + 1;

    // Categorize referrers
    if (platform === 'direct') {
      analytics.referrers.direct++;
    } else if (Object.values(SEARCH_ENGINES).includes(platform)) {
      analytics.referrers.search[platform] = (analytics.referrers.search[platform] || 0) + 1;
    } else if (Object.values(SOCIAL_PLATFORMS).includes(platform)) {
      analytics.referrers.social[platform] = (analytics.referrers.social[platform] || 0) + 1;
    } else if (Object.values(TECH_PLATFORMS).includes(platform)) {
      analytics.referrers.tech[platform] = (analytics.referrers.tech[platform] || 0) + 1;
    } else {
      analytics.referrers.other[platform] = (analytics.referrers.other[platform] || 0) + 1;
    }

    // Geographic data
    analytics.geoData.locations[entry.edge_location] = 
      (analytics.geoData.locations[entry.edge_location] || 0) + 1;
  });

  // Calculate averages
  analytics.performance.avgResponseTime = totalResponseTime / logEntries.length;
  
  // Convert unique visitors Sets to arrays/counts for serialization
  analytics.uniqueVisitors.byIP = Array.from(analytics.uniqueVisitors.byIP);
  analytics.uniqueVisitors.byHour = analytics.uniqueVisitors.byHour.map(set => set.size);

  // DEBUG: Add success and failed counts
  //analytics.success = success;
  //analytics.failed = failed;

  return analytics;
};

// Generic aggregation function for time-insensitive metrics
const aggregateBaseMetrics = (targetAnalytics, sourceAnalytics) => {
  // Page views aggregation (total, byPage, uniqueVisitors)
  targetAnalytics.pageViews.total += sourceAnalytics.pageViews?.total || 0;
  
  if (sourceAnalytics.pageViews?.byPage) {
    Object.entries(sourceAnalytics.pageViews.byPage).forEach(([page, views]) => {
      targetAnalytics.pageViews.byPage[page] = (targetAnalytics.pageViews.byPage[page] || 0) + views;
    });
  }

  // Aggregate unique visitors byIP (new structure and legacy support)
  const uniqueVisitors = [
    ...(sourceAnalytics.uniqueVisitors?.byIP || []),
    ...(sourceAnalytics.pageViews?.uniqueVisitors || []) // legacy support
  ];
  uniqueVisitors.forEach(visitor => targetAnalytics.uniqueVisitors.byIP.add(visitor));

  // Device aggregation
  targetAnalytics.devices.mobile += sourceAnalytics.devices?.mobile || 0;
  targetAnalytics.devices.desktop += sourceAnalytics.devices?.desktop || 0;
  targetAnalytics.devices.tablet += sourceAnalytics.devices?.tablet || 0;

  // OS aggregation
  if (sourceAnalytics.os) {
    Object.entries(sourceAnalytics.os).forEach(([os, count]) => {
      targetAnalytics.os[os] = (targetAnalytics.os[os] || 0) + count;
    });
  }

  // Browser aggregation
  if (sourceAnalytics.browsers) {
    Object.entries(sourceAnalytics.browsers).forEach(([browser, count]) => {
      targetAnalytics.browsers[browser] = (targetAnalytics.browsers[browser] || 0) + count;
    });
  }

  // Performance aggregation (errorCount, statusCodes)
  targetAnalytics.performance.errorCount += sourceAnalytics.performance?.errorCount || 0;
  
  if (sourceAnalytics.performance?.statusCodes) {
    Object.entries(sourceAnalytics.performance.statusCodes).forEach(([status, count]) => {
      targetAnalytics.performance.statusCodes[status] = (targetAnalytics.performance.statusCodes[status] || 0) + count;
    });
  }

  // Campaign aggregation
  if (sourceAnalytics.campaigns) {
    Object.entries(sourceAnalytics.campaigns).forEach(([source, sourceData]) => {
      if (!targetAnalytics.campaigns[source]) targetAnalytics.campaigns[source] = {};
      Object.entries(sourceData).forEach(([medium, mediumData]) => {
        if (!targetAnalytics.campaigns[source][medium]) targetAnalytics.campaigns[source][medium] = {};
        Object.entries(mediumData).forEach(([campaign, count]) => {
          targetAnalytics.campaigns[source][medium][campaign] = 
            (targetAnalytics.campaigns[source][medium][campaign] || 0) + count;
        });
      });
    });
  }

  // Referrer aggregation
  if (sourceAnalytics.referrers) {
    if (sourceAnalytics.referrers.platforms) {
      Object.entries(sourceAnalytics.referrers.platforms).forEach(([platform, count]) => {
        targetAnalytics.referrers.platforms[platform] = (targetAnalytics.referrers.platforms[platform] || 0) + count;
      });
    }
    
    targetAnalytics.referrers.direct += sourceAnalytics.referrers?.direct || 0;
    
    ['search', 'social', 'tech', 'other'].forEach(category => {
      if (sourceAnalytics.referrers[category]) {
        Object.entries(sourceAnalytics.referrers[category]).forEach(([key, count]) => {
          targetAnalytics.referrers[category][key] = (targetAnalytics.referrers[category][key] || 0) + count;
        });
      }
    });
  }

  // Geo data aggregation
  if (sourceAnalytics.geoData?.locations) {
    Object.entries(sourceAnalytics.geoData.locations).forEach(([location, count]) => {
      targetAnalytics.geoData.locations[location] = (targetAnalytics.geoData.locations[location] || 0) + count;
    });
  }

  // Redirects aggregation (total and pages)
  targetAnalytics.redirects.total += sourceAnalytics.redirects?.total || 0;
  
  if (sourceAnalytics.redirects?.pages) {
    Object.entries(sourceAnalytics.redirects.pages).forEach(([page, data]) => {
      if (!targetAnalytics.redirects.pages[page]) {
        targetAnalytics.redirects.pages[page] = { requests: [] };
      }
      targetAnalytics.redirects.pages[page].requests.push(...(data.requests || []));
    });
  }

  // Not found aggregation (total and pages)
  targetAnalytics.notFound.total += sourceAnalytics.notFound?.total || 0;
  
  if (sourceAnalytics.notFound?.pages) {
    Object.entries(sourceAnalytics.notFound.pages).forEach(([page, data]) => {
      if (!targetAnalytics.notFound.pages[page]) {
        targetAnalytics.notFound.pages[page] = { requests: [] };
      }
      targetAnalytics.notFound.pages[page].requests.push(...(data.requests || []));
    });
  }
};

// Aggregate daily digests into weekly analytics
exports.aggregateDailyDigestsToWeekly = (dailyDigests) => {
  const weeklyData = createWeeklyAnalytics();
  let totalResponseTime = 0;
  let validDays = 0;

  dailyDigests.forEach((daily) => {
    if (!daily) return;
    validDays++;

    // Use generic function for time-insensitive metrics
    aggregateBaseMetrics(weeklyData, daily);

    // Handle time-sensitive metrics specific to weekly aggregation
    // Week is Sunday-Saturday (matching weekly cron and frontend expectations)
    // Array order: Sunday (0,1), Monday (2,3), Tuesday (4,5), ..., Saturday (12,13)
    const dayOfWeek = new Date(daily.timestamp).getDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
    const dayStartIndex = dayOfWeek * 2; // Each day has 2 periods (AM/PM)
    
    // Aggregate by 12-hour periods (time-sensitive)
    // Sum hours 0-11 for AM period, hours 12-23 for PM period
    const pageViewsAM = daily.pageViews.byHour.slice(0, 12).reduce((sum, count) => sum + (count || 0), 0);
    const pageViewsPM = daily.pageViews.byHour.slice(12, 24).reduce((sum, count) => sum + (count || 0), 0);
    weeklyData.pageViews.by12HourPeriod[dayStartIndex] += pageViewsAM;
    weeklyData.pageViews.by12HourPeriod[dayStartIndex + 1] += pageViewsPM;

    // Unique visitors by 12-hour periods (time-sensitive)
    // Sum hours 0-11 for AM period, hours 12-23 for PM period
    if (daily.uniqueVisitors?.byHour) {
      // New format: use byHour array
      const uniqueVisitorsAM = daily.uniqueVisitors.byHour.slice(0, 12).reduce((sum, count) => sum + (count || 0), 0);
      const uniqueVisitorsPM = daily.uniqueVisitors.byHour.slice(12, 24).reduce((sum, count) => sum + (count || 0), 0);
      weeklyData.uniqueVisitors.by12HourPeriod[dayStartIndex] += uniqueVisitorsAM;
      weeklyData.uniqueVisitors.by12HourPeriod[dayStartIndex + 1] += uniqueVisitorsPM;
    } else if (daily.pageViews?.uniqueVisitors) {
      // Legacy format: use pageViews.uniqueVisitors (distribute evenly across AM/PM)
      const legacyCount = Array.isArray(daily.pageViews.uniqueVisitors) 
        ? daily.pageViews.uniqueVisitors.length 
        : (daily.pageViews.uniqueVisitors?.size || 0);
      const halfCount = Math.round(legacyCount / 2);
      weeklyData.uniqueVisitors.by12HourPeriod[dayStartIndex] += halfCount;
      weeklyData.uniqueVisitors.by12HourPeriod[dayStartIndex + 1] += legacyCount - halfCount;
    }

    // Redirects by 12-hour periods (time-sensitive)
    const dailyRedirects = daily.redirects?.total || 0;
    weeklyData.redirects.by12HourPeriod[dayStartIndex] += Math.round(dailyRedirects * 0.5);
    weeklyData.redirects.by12HourPeriod[dayStartIndex + 1] += Math.round(dailyRedirects * 0.5);

    // Not found by 12-hour periods (time-sensitive)
    const dailyNotFound = daily.notFound?.total || 0;
    weeklyData.notFound.by12HourPeriod[dayStartIndex] += Math.round(dailyNotFound * 0.5);
    weeklyData.notFound.by12HourPeriod[dayStartIndex + 1] += Math.round(dailyNotFound * 0.5);

    // Performance metrics (time-sensitive for response time calculation)
    totalResponseTime += daily.performance?.avgResponseTime || 0;
  });

  // Calculate averages
  weeklyData.performance.avgResponseTime = validDays > 0 ? totalResponseTime / validDays : 0;

  // Set date range (use first valid daily digest for date range)
  // Week is Sunday-Saturday (matching weekly cron and frontend expectations)
  if (validDays > 0) {
    const firstDaily = dailyDigests.find(d => d !== null);
    if (firstDaily) {
      const weekStart = new Date(firstDaily.timestamp);
      const dayOfWeek = weekStart.getDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
      weekStart.setDate(weekStart.getDate() - dayOfWeek); // Sunday is start of week
      weekStart.setHours(0, 0, 0, 0);
      
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 6); // Saturday is end of week
      weekEnd.setHours(23, 59, 59, 999);
      
      weeklyData.start = weekStart.toISOString();
      weeklyData.end = weekEnd.toISOString();
    }
  }

  // Convert Sets to Arrays for JSON serialization
  weeklyData.uniqueVisitors.byIP = Array.from(weeklyData.uniqueVisitors.byIP);

  return weeklyData;
};

// Aggregate daily digests into monthly analytics
exports.aggregateDailyDigestsToMonthly = (dailyDigests) => {
  const monthlyData = createMonthlyAnalytics();
  let totalResponseTime = 0;
  let validDays = 0;

  dailyDigests.forEach((daily) => {
    if (!daily) return;
    validDays++;

    // Use generic function for time-insensitive metrics
    aggregateBaseMetrics(monthlyData, daily);

    // Handle time-sensitive metrics specific to monthly aggregation
    const dayOfMonth = parseInt(daily.timestamp.split('T')[0].split('-')[2]) - 1; // Convert to 0-based index (day 1 = index 0, day 31 = index 30)
    
    // Safety check: ensure day index is within valid range (0-30)
    if (dayOfMonth < 0 || dayOfMonth >= 31) {
      console.warn(`[WARN] Invalid day of month: ${dayOfMonth + 1} for timestamp ${daily.timestamp}`);
      return;
    }

    // Aggregate by day (time-sensitive)
    const dailyViews = daily.pageViews?.total || 0;
    monthlyData.pageViews.byDay[dayOfMonth] += dailyViews;

    // Unique visitors by day (time-sensitive)
    // Sum all hourly counts for the day
    if (daily.uniqueVisitors?.byHour) {
      // New format: use byHour array
      const dailyUniqueVisitors = daily.uniqueVisitors.byHour.reduce((sum, count) => sum + (count || 0), 0);
      monthlyData.uniqueVisitors.byDay[dayOfMonth] += dailyUniqueVisitors;
    } else if (daily.pageViews?.uniqueVisitors) {
      // Legacy format: use pageViews.uniqueVisitors count
      const legacyCount = Array.isArray(daily.pageViews.uniqueVisitors) 
        ? daily.pageViews.uniqueVisitors.length 
        : (daily.pageViews.uniqueVisitors?.size || 0);
      monthlyData.uniqueVisitors.byDay[dayOfMonth] += legacyCount;
    }

    // Redirects by day (time-sensitive)
    const dailyRedirects = daily.redirects?.total || 0;
    monthlyData.redirects.byDay[dayOfMonth] += dailyRedirects;

    // Not found by day (time-sensitive)
    const dailyNotFound = daily.notFound?.total || 0;
    monthlyData.notFound.byDay[dayOfMonth] += dailyNotFound;

    // Performance metrics (time-sensitive for response time calculation)
    const dailyResponseTime = daily.performance?.avgResponseTime || 0;
    totalResponseTime += dailyResponseTime;
  });

  // Calculate averages
  monthlyData.performance.avgResponseTime = validDays > 0 ? totalResponseTime / validDays : 0;

  // Set date range (use first and last valid daily digest for date range)
  if (validDays > 0) {
    const firstDaily = dailyDigests.find(d => d !== null);
    const lastDaily = dailyDigests.filter(d => d !== null).pop();
    
    if (firstDaily && firstDaily.timestamp) {
      // Use beginning of first day as month start
      const monthStart = new Date(firstDaily.timestamp);
      monthStart.setHours(0, 0, 0, 0);
      monthlyData.start = monthStart.toISOString();
    }
    
    if (lastDaily && lastDaily.timestamp) {
      // Use end of last day as month end
      const monthEnd = new Date(lastDaily.timestamp);
      monthEnd.setHours(23, 59, 59, 999);
      monthlyData.end = monthEnd.toISOString();
    }
  }

  // Convert Sets to Arrays for JSON serialization
  monthlyData.uniqueVisitors.byIP = Array.from(monthlyData.uniqueVisitors.byIP);

  return monthlyData;
};


