const fallbackDatabaseServerUrl = (import.meta.env.VITE_DATABASE_SERVER_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");
const fallbackHomeServerUrl = "http://127.0.0.1:5174";

export const runtimeConfig = {
  databaseServerUrl: fallbackDatabaseServerUrl,
  homeServerUrl: fallbackHomeServerUrl
};

export let API_URL = `${runtimeConfig.databaseServerUrl}/api`;

export function getDatabaseServerUrl() {
  return runtimeConfig.databaseServerUrl.replace(/\/$/, "");
}

export function getHomeServerUrl() {
  return runtimeConfig.homeServerUrl.replace(/\/$/, "");
}

export async function initializeRuntimeConfig() {
  try {
    const response = await fetch("/TestRunServerURLs.json", { cache: "no-store" });
    if (!response.ok) return;
    const config = await response.json();
    if (typeof config.databaseServerUrl === "string" && config.databaseServerUrl.trim()) {
      runtimeConfig.databaseServerUrl = config.databaseServerUrl.trim().replace(/\/$/, "");
      API_URL = `${runtimeConfig.databaseServerUrl}/api`;
    }
    if (typeof config.homeServerUrl === "string" && config.homeServerUrl.trim()) {
      runtimeConfig.homeServerUrl = config.homeServerUrl.trim().replace(/\/$/, "");
    }
  } catch {
    // Fall back to the build-time Vite environment configuration.
  }
}
