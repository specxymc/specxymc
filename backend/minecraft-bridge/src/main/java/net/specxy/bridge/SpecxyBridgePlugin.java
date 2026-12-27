package net.specxy.bridge;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.lang.management.ManagementFactory;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Pattern;
import net.kyori.adventure.text.Component;
import org.bukkit.BanList;
import org.bukkit.Bukkit;
import org.bukkit.ban.ProfileBanList;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.Listener;
import org.bukkit.event.player.PlayerLoginEvent;
import org.bukkit.plugin.java.JavaPlugin;

public final class SpecxyBridgePlugin extends JavaPlugin implements Listener {
    private static final Pattern USERNAME = Pattern.compile("^[A-Za-z0-9_]{3,16}$");
    private static final Pattern SAFE_REASON = Pattern.compile("^[A-Za-z0-9 _.,:;!?()\\-]{1,160}$");
    private static final Pattern REWARD = Pattern.compile("^rewards grant ([A-Za-z0-9_]{3,16}) ([A-Za-z0-9_-]{1,32})$");
    private static final Pattern LUCKPERMS = Pattern.compile("^lp user ([A-Za-z0-9_]{3,16}) parent add ([A-Za-z0-9_-]{1,32})$");
    private static final Pattern GIVE = Pattern.compile("^give ([A-Za-z0-9_]{3,16}) ([a-z0-9:_-]{1,64}) ([1-9][0-9]{0,3})$");

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();
    private final AtomicBoolean maintenance = new AtomicBoolean(false);
    private URI apiOrigin;
    private String token;
    private long startedAt;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        try {
            apiOrigin = URI.create(getConfig().getString("api-url", ""));
            token = getConfig().getString("bridge-token", "");
            if (!"https".equalsIgnoreCase(apiOrigin.getScheme()) || apiOrigin.getHost() == null
                    || token == null || token.length() < 32 || token.startsWith("REPLACE_")) {
                throw new IllegalArgumentException("Invalid bridge URL or token.");
            }
        } catch (RuntimeException error) {
            getLogger().severe("Bridge configuration is invalid; bridge disabled.");
            getServer().getPluginManager().disablePlugin(this);
            return;
        }
        startedAt = System.currentTimeMillis();
        maintenance.set(getConfig().getBoolean("maintenance-enabled", false));
        Bukkit.getPluginManager().registerEvents(this, this);
        sendEvent("start", "SpecxyBridge connected.");
        long interval = Math.max(10, getConfig().getLong("poll-interval-seconds", 15));
        Bukkit.getScheduler().runTaskTimer(this, () -> {
            sendHeartbeat();
            pollCommands();
        }, 20L, interval * 20L);
    }

    @Override
    public void onDisable() {
        if (apiOrigin != null && token != null && token.length() >= 32) {
            sendEventSync("stop", "SpecxyBridge stopped.");
        }
    }

    @EventHandler
    public void onLogin(PlayerLoginEvent event) {
        if (maintenance.get()) {
            event.disallow(PlayerLoginEvent.Result.KICK_OTHER, Component.text("The server is in maintenance."));
        }
    }

    private URI endpoint(String path) {
        return apiOrigin.resolve("/api/bridge/v1/" + path);
    }

    private HttpRequest.Builder request(String path) {
        return HttpRequest.newBuilder(endpoint(path))
                .timeout(Duration.ofSeconds(8))
                .header("Authorization", "Bearer " + token)
                .header("Content-Type", "application/json");
    }

    private void post(String path, JsonObject body, java.util.function.Consumer<String> success) {
        HttpRequest request = request(path)
                .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
                .build();
        http.sendAsync(request, HttpResponse.BodyHandlers.ofString())
                .thenAccept(response -> {
                    if (response.statusCode() >= 200 && response.statusCode() < 300) {
                        success.accept(response.body());
                    } else {
                        getLogger().warning("Bridge request failed with HTTP " + response.statusCode() + ".");
                    }
                })
                .exceptionally(error -> {
                    getLogger().warning("Bridge request failed (" + error.getClass().getSimpleName() + ").");
                    return null;
                });
    }

    private void sendHeartbeat() {
        JsonObject body = new JsonObject();
        JsonArray players = new JsonArray();
        for (Player player : Bukkit.getOnlinePlayers()) {
            JsonObject entry = new JsonObject();
            entry.addProperty("uuid", player.getUniqueId().toString());
            entry.addProperty("username", player.getName());
            entry.addProperty("edition", "Java");
            players.add(entry);
        }
        Runtime runtime = Runtime.getRuntime();
        double cpu = 0;
        var bean = ManagementFactory.getOperatingSystemMXBean();
        if (bean instanceof com.sun.management.OperatingSystemMXBean osBean) {
            double load = osBean.getCpuLoad() * 100;
            if (Double.isFinite(load)) cpu = Math.max(0, Math.min(100, load));
        }
        double ram = (runtime.totalMemory() - runtime.freeMemory()) * 100.0 / Math.max(1, runtime.maxMemory());
        double[] tpsValues = Bukkit.getTPS();
        body.addProperty("version", Bukkit.getMinecraftVersion());
        body.add("players", players);
        body.addProperty("playerCount", players.size());
        body.addProperty("capacity", Bukkit.getMaxPlayers());
        body.addProperty("tps", Math.max(0, Math.min(20, tpsValues[0])));
        body.addProperty("cpu", cpu);
        body.addProperty("ram", Math.max(0, Math.min(100, ram)));
        body.addProperty("uptime", formatUptime(System.currentTimeMillis() - startedAt));
        body.addProperty("status", maintenance.get() ? "Maintenance" : "Online");
        post("heartbeat", body, ignored -> { });
    }

    private void pollCommands() {
        JsonObject body = new JsonObject();
        body.addProperty("limit", 10);
        post("commands/poll", body, response -> {
            try {
                JsonArray commands = JsonParser.parseString(response).getAsJsonArray();
                for (var element : commands) {
                    JsonObject command = element.getAsJsonObject();
                    String id = command.get("id").getAsString();
                    Bukkit.getScheduler().runTask(this, () -> executeCommand(id, command));
                }
            } catch (RuntimeException error) {
                getLogger().warning("Bridge command response was invalid.");
            }
        });
    }

    private void executeCommand(String id, JsonObject command) {
        String kind = command.has("kind") ? command.get("kind").getAsString() : "";
        JsonObject args = command.has("args") && command.get("args").isJsonObject()
                ? command.getAsJsonObject("args") : new JsonObject();
        String result;
        try {
            result = runCommand(kind, args);
        } catch (RuntimeException error) {
            result = "Command rejected by bridge validation.";
        }
        JsonObject ack = new JsonObject();
        boolean success = !result.startsWith("Invalid") && !result.startsWith("Unsupported")
                && !result.endsWith("failed.");
        ack.addProperty("status", success ? "Executed" : "Failed");
        ack.addProperty("result", result);
        post("commands/" + id + "/ack", ack, ignored -> { });
    }

    private String runCommand(String kind, JsonObject args) {
        return switch (kind) {
            case "broadcast" -> {
                Bukkit.broadcast(Component.text(text(args, "message", 300)));
                yield "Broadcast sent.";
            }
            case "maintenance" -> {
                boolean enabled = args.get("enabled").getAsBoolean();
                maintenance.set(enabled);
                getConfig().set("maintenance-enabled", enabled);
                saveConfig();
                yield "Maintenance state updated.";
            }
            case "warn", "mute", "kick", "tempban", "permban", "unban" -> executePlayerAction(kind, args);
            case "grant" -> executeGrant(args);
            default -> "Unsupported command kind.";
        };
    }

    private String executePlayerAction(String kind, JsonObject args) {
        String username = text(args, "username", 16);
        if (!USERNAME.matcher(username).matches()) return "Invalid username.";
        String reason = args.has("reason") ? text(args, "reason", 160) : "Staff action";
        if (!SAFE_REASON.matcher(reason).matches()) return "Invalid reason.";
        int hours = args.has("hours") ? args.get("hours").getAsInt() : 0;
        if ((kind.equals("mute") || kind.equals("tempban")) && (hours < 1 || hours > 8760)) return "Invalid duration.";
        Player player = Bukkit.getPlayerExact(username);
        switch (kind) {
            case "warn" -> {
                if (player != null) player.sendMessage(Component.text("Warning: " + reason));
                return "Warning recorded.";
            }
            case "kick" -> {
                if (player != null) player.kick(Component.text(reason));
                return "Player kicked if online.";
            }
            case "mute" -> {
                return runAllowlisted("tempmute " + username + " " + hours + "h " + reason);
            }
            case "tempban" -> {
                var expires = Instant.now().plusSeconds(hours * 3600L);
                ProfileBanList bans = Bukkit.getBanList(BanList.Type.PROFILE);
                var profile = player != null ? player.getPlayerProfile() : Bukkit.createProfile(username);
                bans.addBan(profile, reason, java.util.Date.from(expires), "SpecxyMC");
                if (player != null) player.kick(Component.text(reason));
                return "Temporary ban applied.";
            }
            case "permban" -> {
                ProfileBanList bans = Bukkit.getBanList(BanList.Type.PROFILE);
                var profile = player != null ? player.getPlayerProfile() : Bukkit.createProfile(username);
                bans.addBan(profile, reason, (java.util.Date) null, "SpecxyMC");
                if (player != null) player.kick(Component.text(reason));
                return "Permanent ban applied.";
            }
            case "unban" -> {
                ProfileBanList bans = Bukkit.getBanList(BanList.Type.PROFILE);
                var profile = player != null ? player.getPlayerProfile() : Bukkit.createProfile(username);
                bans.pardon(profile);
                return "Ban removed.";
            }
            default -> { return "Unsupported player action."; }
        }
    }

    private String executeGrant(JsonObject args) {
        String username = text(args, "username", 16);
        if (!USERNAME.matcher(username).matches() || !args.has("commands") || !args.get("commands").isJsonArray()) {
            return "Invalid grant request.";
        }
        JsonArray commands = args.getAsJsonArray("commands");
        if (commands.size() > 20) return "Invalid grant request.";
        for (var item : commands) {
            if (!item.isJsonPrimitive() || !item.getAsJsonPrimitive().isString()) return "Invalid grant template.";
            String command = item.getAsString().replace("{player}", username);
            if (!REWARD.matcher(command).matches() && !LUCKPERMS.matcher(command).matches() && !GIVE.matcher(command).matches()) {
                return "Invalid grant template.";
            }
            if (!Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command)) return "Grant command failed.";
        }
        return "Grant delivered.";
    }

    private String runAllowlisted(String command) {
        if (!command.matches("^tempmute [A-Za-z0-9_]{3,16} [1-9][0-9]{0,3}h [A-Za-z0-9 _.,:;!?()\\-]{1,160}$")) {
            return "Invalid mute command.";
        }
        return Bukkit.dispatchCommand(Bukkit.getConsoleSender(), command) ? "Mute applied." : "Mute command failed.";
    }

    private String text(JsonObject args, String key, int maxLength) {
        if (!args.has(key) || !args.get(key).isJsonPrimitive() || !args.getAsJsonPrimitive(key).isString()) {
            throw new IllegalArgumentException("Missing text.");
        }
        String value = args.get(key).getAsString();
        if (value.length() > maxLength || value.indexOf('\n') >= 0 || value.indexOf('\r') >= 0) {
            throw new IllegalArgumentException("Invalid text.");
        }
        return value;
    }

    private String formatUptime(long millis) {
        long minutes = millis / 60_000;
        long days = minutes / 1_440;
        long hours = (minutes % 1_440) / 60;
        return days + "d " + hours + "h";
    }

    private void sendEvent(String type, String message) {
        JsonObject body = new JsonObject();
        body.addProperty("type", type);
        body.addProperty("message", message);
        post("events", body, ignored -> { });
    }

    private void sendEventSync(String type, String message) {
        try {
            JsonObject body = new JsonObject();
            body.addProperty("type", type);
            body.addProperty("message", message);
            HttpRequest req = request("events")
                    .timeout(Duration.ofSeconds(2))
                    .POST(HttpRequest.BodyPublishers.ofString(body.toString()))
                    .build();
            http.send(req, HttpResponse.BodyHandlers.discarding());
        } catch (Exception error) {
            getLogger().warning("Shutdown event could not be delivered (" + error.getClass().getSimpleName() + ").");
        }
    }
}
