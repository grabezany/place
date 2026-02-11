import "dotenv/config";
import express from "express";
import { Client, GatewayIntentBits, Partials } from "discord.js";

const app = express();
app.use(express.json());
app.use(express.static("public"));

/**
 * Render health check route
 */
app.get("/health", (req, res) => res.status(200).send("ok"));

const PORT = Number(process.env.PORT || 3000);
const DASHBOARD_KEY = process.env.DASHBOARD_KEY || "";
const DISCORD_BOT_TOKEN = process.env.DISCORD_BOT_TOKEN || "";
const ENABLE_BOT = (process.env.ENABLE_BOT ?? "true").toLowerCase() === "true";

function requireKey(req, res, next) {
  const key = req.headers["x-dashboard-key"];
  if (!DASHBOARD_KEY || key !== DASHBOARD_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages
    // NOTE: MessageContent intent is NOT needed for send/edit/delete.
  ],
  partials: [Partials.Channel, Partials.Message]
});

client.once("ready", () => {
  console.log(`✅ Bot logged in as ${client.user.tag}`);
});

client.on("error", (err) => console.error("Discord client error:", err));
client.on("shardError", (err) => console.error("Discord shard error:", err));

/**
 * List guilds the bot is in
 */
app.get("/api/guilds", requireKey, async (req, res) => {
  const guilds = client.guilds.cache.map((g) => ({ id: g.id, name: g.name }));
  res.json({ guilds });
});

/**
 * List text channels in a guild
 */
app.get("/api/channels/:guildId", requireKey, async (req, res) => {
  const guild = client.guilds.cache.get(req.params.guildId);
  if (!guild) return res.status(404).json({ error: "Guild not found" });

  const channels = guild.channels.cache
    .filter((ch) => ch?.isTextBased?.() && !ch.isDMBased?.())
    .map((ch) => ({ id: ch.id, name: ch.name }));

  res.json({ channels });
});

/**
 * Send a message (as the bot)
 */
app.post("/api/send", requireKey, async (req, res) => {
  const { channelId, content } = req.body || {};
  if (!channelId || typeof content !== "string" || !content.trim()) {
    return res.status(400).json({ error: "channelId and non-empty content required" });
  }

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Channel not found / not text-based" });
  }

  const msg = await channel.send({ content });
  res.json({
    ok: true,
    messageId: msg.id,
    channelId: msg.channelId
  });
});

/**
 * Edit a message (ONLY if the bot authored it)
 */
app.post("/api/edit", requireKey, async (req, res) => {
  const { channelId, messageId, content } = req.body || {};
  if (!channelId || !messageId || typeof content !== "string") {
    return res.status(400).json({ error: "channelId, messageId, content required" });
  }

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Channel not found / not text-based" });
  }

  const msg = await channel.messages.fetch(messageId).catch(() => null);
  if (!msg) return res.status(404).json({ error: "Message not found" });

  if (msg.author?.id !== client.user.id) {
    return res.status(403).json({ error: "Can only edit messages sent by the bot" });
  }

  await msg.edit(content);
  res.json({ ok: true });
});

/**
 * Delete a message
 * - Deleting the bot’s own messages always works if it can see the message.
 * - Deleting other users’ messages requires “Manage Messages” permission in that channel.
 */
app.post("/api/delete", requireKey, async (req, res) => {
  const { channelId, messageId } = req.body || {};
  if (!channelId || !messageId) {
    return res.status(400).json({ error: "channelId, messageId required" });
  }

  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    return res.status(404).json({ error: "Channel not found / not text-based" });
  }

  const msg = await channel.messages.fetch(messageId).catch(() => null);
  if (!msg) return res.status(404).json({ error: "Message not found" });

  await msg.delete();
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`🌐 Dashboard running on port ${PORT}`);
  console.log(`   Health: /health`);
});

if (ENABLE_BOT) {
  if (!DISCORD_BOT_TOKEN) {
    console.error("❌ Missing DISCORD_BOT_TOKEN");
  } else {
    client.login(DISCORD_BOT_TOKEN);
  }
} else {
  console.log("ℹ️ ENABLE_BOT=false (bot will not log in)");
}
