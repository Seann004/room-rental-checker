import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

// Runs the built app with no keys, so ads are read by the rules and nothing is sent out.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  use: { ...devices["Pixel 7"], baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  webServer: {
    command: `npm start -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: { GEMINI_API_KEY: "", ORS_API_KEY: "" },
  },
});
