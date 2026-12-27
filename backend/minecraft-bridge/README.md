# SpecxyBridge

Small Java 21 Paper 1.21.4 plugin. It uses Paper APIs only (no NMS), performs outbound HTTPS requests, and does not open RCON or another listener.

## Build

### Option 1: GitHub Actions (Recommended — zero local setup)
Every push modifying `backend/minecraft-bridge/` (or manual **Run workflow**) runs `.github/workflows/specxy-bridge.yml` on JDK 21 + Gradle 8.12 and uploads the compiled `specxy-bridge-1.0.0.jar` artifact (`specxy-bridge-jar`). Download it from the repository's **Actions** tab.

### Option 2: Local build
Install JDK 21 and Gradle 8.10 or newer, then run from this directory:

```sh
gradle build
```

The JAR is `build/libs/specxy-bridge-1.0.0.jar`. Copy it to `plugins/` on the Paper server and start once to create `plugins/SpecxyBridge/config.yml`.

## Configure

Create a realm in the central API, then run `npm run bridge:token -- <realmId>` in the backend directory. Paste its one-time output into `bridge-token`. Keep `api-url` as the HTTPS origin (without `/api`); set `poll-interval-seconds` to a value no lower than 10. Restrict filesystem access to the plugin config because it contains the bearer token.

Heartbeat and polling are scheduled without doing HTTP on Paper's main thread. Command execution and Bukkit player/server reads run on the main scheduler. Only the supported `broadcast`, `maintenance`, `warn`, `mute`, `kick`, `tempban`, `permban`, `unban`, and `grant` kinds are accepted. Usernames, durations, reasons, and grant command templates are validated; arbitrary raw console strings are rejected. Maintenance mode is persisted in `config.yml` (`maintenance-enabled`). Note that `mute` dispatches `tempmute <player> <hours>h <reason>`, so install a compatible mute plugin (such as EssentialsX or LiteBans) on the server, and `grant` commands require matching reward plugins (e.g., LuckPerms for `lp`). Keep the server patched and do not expose RCON publicly.
