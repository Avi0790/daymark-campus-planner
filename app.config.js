// Extends app.json. EXPO_BASE_URL lets the web build live under a sub-path such as
// https://avi0790.github.io/daymark-campus-planner/ (set by .github/workflows/pages.yml).
module.exports = ({ config }) => ({
  ...config,
  experiments: {
    ...config.experiments,
    ...(process.env.EXPO_BASE_URL ? { baseUrl: process.env.EXPO_BASE_URL } : {}),
  },
});
