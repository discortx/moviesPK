import config from "./playwright.config";
const local = {
  ...config,
  ...(process.env.CKW_RUNNING_FIXTURE === "1"
    ? { webServer: undefined, outputDir: "./test-results/local-checks" }
    : {}),
  workers: 1,
  retries: 0,
  reporter: "list",
  use: { ...config.use, launchOptions: { channel: "chrome" } },
};
export default local;
