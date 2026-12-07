// Tests decide for themselves whether the app runs in demo mode, whatever the shell has set
// (the Android release workflow builds with EXPO_PUBLIC_DEMO=1).
delete process.env.EXPO_PUBLIC_DEMO;
delete process.env.EXPO_PUBLIC_DEMO_ACCOUNT;
delete process.env.EXPO_PUBLIC_API_URL;
