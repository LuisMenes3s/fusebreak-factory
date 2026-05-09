const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const DB_PATH = path.join(DATA_DIR, "fusebreak.sqlite");
const PUBLIC_ROOT = __dirname;
const SESSION_DAYS = 14;

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    nickname TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    last_seen_at TEXT NOT NULL,
    online INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY,
    rank TEXT NOT NULL DEFAULT 'Bronze',
    mmr INTEGER NOT NULL DEFAULT 1000,
    xp INTEGER NOT NULL DEFAULT 0,
    coins INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    kills INTEGER NOT NULL DEFAULT 0,
    deaths INTEGER NOT NULL DEFAULT 0,
    favorite_weapon TEXT NOT NULL DEFAULT 'Rifle',
    clan_id TEXT,
    team_position TEXT NOT NULL DEFAULT 'Flex',
    title TEXT NOT NULL DEFAULT 'Rookie',
    banner TEXT NOT NULL DEFAULT 'Default',
    equipped_weapon_skin TEXT NOT NULL DEFAULT 'Factory',
    equipped_character_skin TEXT NOT NULL DEFAULT 'Standard',
    equipped_gloves TEXT NOT NULL DEFAULT 'Default',
    crosshair TEXT NOT NULL DEFAULT 'Classic',
    settings_json TEXT NOT NULL DEFAULT '{}',
    cosmetics_json TEXT NOT NULL DEFAULT '{}',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS clans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    tag TEXT NOT NULL UNIQUE,
    captain_user_id TEXT NOT NULL,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    tournament_wins INTEGER NOT NULL DEFAULT 0,
    seasonal_points INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    FOREIGN KEY (captain_user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS clan_members (
    clan_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    position TEXT NOT NULL DEFAULT 'Flex',
    joined_at TEXT NOT NULL,
    PRIMARY KEY (clan_id, user_id),
    FOREIGN KEY (clan_id) REFERENCES clans(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS friends (
    user_id TEXT NOT NULL,
    friend_user_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, friend_user_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (friend_user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS match_history (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    mode TEXT NOT NULL,
    result TEXT NOT NULL,
    kills INTEGER NOT NULL DEFAULT 0,
    deaths INTEGER NOT NULL DEFAULT 0,
    mmr_delta INTEGER NOT NULL DEFAULT 0,
    played_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

const queues = {
  casual: [],
  ranked: [],
  bomb: [],
  custom: []
};

const socketsByUser = new Map();

function now() {
  return new Date().toISOString();
}

function id(prefix) {
  return `${prefix}_${crypto.randomBytes(18).toString("hex")}`;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(password, salt, 210000, 32, "sha256").toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, expected] = String(stored).split(":");
  if (!salt || !expected) return false;
  const actual = hashPassword(password, salt).split(":")[1];
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const [rawKey, ...rest] = part.trim().split("=");
    return [rawKey, decodeURIComponent(rest.join("=") || "")];
  }).filter(([key]) => key));
}

function sessionCookie(sessionId, expiresAt) {
  const maxAge = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
  return `fb_session=${encodeURIComponent(sessionId)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}

function clearSessionCookie() {
  return "fb_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0";
}

function getUserBySession(sessionId) {
  if (!sessionId) return null;
  const row = db.prepare(`
    SELECT users.*
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.id = ? AND sessions.expires_at > ?
  `).get(sessionId, now());
  if (!row) return null;
  db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").run(now(), row.id);
  return row;
}

function publicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    online: Boolean(user.online),
    createdAt: user.created_at,
    lastSeenAt: user.last_seen_at
  };
}

function profileForUser(userId) {
  const row = db.prepare(`
    SELECT users.id, users.email, users.nickname, users.online, users.created_at, users.last_seen_at,
           profiles.rank, profiles.mmr, profiles.xp, profiles.coins, profiles.wins, profiles.losses,
           profiles.kills, profiles.deaths, profiles.favorite_weapon, profiles.team_position,
           profiles.title, profiles.banner, profiles.equipped_weapon_skin, profiles.equipped_character_skin,
           profiles.equipped_gloves, profiles.crosshair, profiles.settings_json, profiles.cosmetics_json,
           clans.name AS clan_name, clans.tag AS clan_tag
    FROM users
    JOIN profiles ON profiles.user_id = users.id
    LEFT JOIN clans ON clans.id = profiles.clan_id
    WHERE users.id = ?
  `).get(userId);
  if (!row) return null;
  const matches = db.prepare(`
    SELECT mode, result, kills, deaths, mmr_delta AS mmrDelta, played_at AS playedAt
    FROM match_history
    WHERE user_id = ?
    ORDER BY played_at DESC
    LIMIT 10
  `).all(userId);
  return {
    id: row.id,
    email: row.email,
    nickname: row.nickname,
    online: Boolean(row.online),
    rank: row.rank,
    mmr: row.mmr,
    xp: row.xp,
    coins: row.coins,
    wins: row.wins,
    losses: row.losses,
    kills: row.kills,
    deaths: row.deaths,
    favoriteWeapon: row.favorite_weapon,
    clan: row.clan_name ? { name: row.clan_name, tag: row.clan_tag } : null,
    teamPosition: row.team_position,
    title: row.title,
    banner: row.banner,
    cosmetics: {
      weaponSkin: row.equipped_weapon_skin,
      characterSkin: row.equipped_character_skin,
      gloves: row.equipped_gloves,
      crosshair: row.crosshair,
      extra: safeJson(row.cosmetics_json)
    },
    settings: safeJson(row.settings_json),
    matchHistory: matches
  };
}

function safeJson(value) {
  try {
    return JSON.parse(value || "{}");
  } catch {
    return {};
  }
}

async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(JSON.stringify(body));
}

function sendError(res, status, message) {
  sendJson(res, status, { error: message });
}

function requireUser(req, res) {
  const user = getUserBySession(parseCookies(req.headers.cookie).fb_session);
  if (!user) {
    sendError(res, 401, "Not signed in.");
    return null;
  }
  return user;
}

function mimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  return {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".glb": "model/gltf-binary"
  }[ext] || "application/octet-stream";
}

function serveStatic(req, res) {
  const cleanUrl = new URL(req.url, `http://${req.headers.host}`);
  const requestPath = decodeURIComponent(cleanUrl.pathname === "/" ? "/index.html" : cleanUrl.pathname);
  const filePath = path.normalize(path.join(PUBLIC_ROOT, requestPath));
  if (!filePath.startsWith(PUBLIC_ROOT)) return sendError(res, 403, "Forbidden.");
  fs.readFile(filePath, (err, data) => {
    if (err) return sendError(res, 404, "Not found.");
    res.writeHead(200, { "Content-Type": mimeType(filePath) });
    res.end(data);
  });
}

async function handleApi(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);

  try {
    if (req.method === "POST" && url.pathname === "/api/register") {
      const body = await readJson(req);
      const email = String(body.email || "").trim().toLowerCase();
      const nickname = String(body.nickname || "").trim();
      const password = String(body.password || "");
      if (!email.includes("@")) return sendError(res, 400, "Use a valid email.");
      if (nickname.length < 3 || nickname.length > 18) return sendError(res, 400, "Nickname must be 3-18 characters.");
      if (password.length < 8) return sendError(res, 400, "Password must be at least 8 characters.");

      const userId = id("usr");
      const createdAt = now();
      db.prepare("INSERT INTO users (id, email, nickname, password_hash, created_at, last_seen_at, online) VALUES (?, ?, ?, ?, ?, ?, 0)")
        .run(userId, email, nickname, hashPassword(password), createdAt, createdAt);
      db.prepare("INSERT INTO profiles (user_id) VALUES (?)").run(userId);
      const session = createSession(userId);
      return sendJson(res, 201, { user: publicUser(db.prepare("SELECT * FROM users WHERE id = ?").get(userId)), profile: profileForUser(userId) }, {
        "Set-Cookie": sessionCookie(session.id, session.expiresAt)
      });
    }

    if (req.method === "POST" && url.pathname === "/api/login") {
      const body = await readJson(req);
      const login = String(body.email || body.nickname || "").trim();
      const password = String(body.password || "");
      const user = db.prepare("SELECT * FROM users WHERE lower(email) = lower(?) OR lower(nickname) = lower(?)").get(login, login);
      if (!user || !verifyPassword(password, user.password_hash)) return sendError(res, 401, "Invalid login.");
      const session = createSession(user.id);
      return sendJson(res, 200, { user: publicUser(user), profile: profileForUser(user.id) }, {
        "Set-Cookie": sessionCookie(session.id, session.expiresAt)
      });
    }

    if (req.method === "POST" && url.pathname === "/api/logout") {
      const sid = parseCookies(req.headers.cookie).fb_session;
      if (sid) db.prepare("DELETE FROM sessions WHERE id = ?").run(sid);
      return sendJson(res, 200, { ok: true }, { "Set-Cookie": clearSessionCookie() });
    }

    if (req.method === "GET" && url.pathname === "/api/me") {
      const user = requireUser(req, res);
      if (!user) return;
      return sendJson(res, 200, { user: publicUser(user), profile: profileForUser(user.id) });
    }

    if (req.method === "PATCH" && url.pathname === "/api/profile") {
      const user = requireUser(req, res);
      if (!user) return;
      const body = await readJson(req);
      const favoriteWeapon = String(body.favoriteWeapon || "").trim();
      const teamPosition = String(body.teamPosition || "").trim();
      const settings = body.settings && typeof body.settings === "object" ? JSON.stringify(body.settings) : null;
      if (favoriteWeapon) db.prepare("UPDATE profiles SET favorite_weapon = ? WHERE user_id = ?").run(favoriteWeapon, user.id);
      if (["Entry", "Support", "Sniper", "IGL", "Flex"].includes(teamPosition)) {
        db.prepare("UPDATE profiles SET team_position = ? WHERE user_id = ?").run(teamPosition, user.id);
      }
      if (settings) db.prepare("UPDATE profiles SET settings_json = ? WHERE user_id = ?").run(settings, user.id);
      return sendJson(res, 200, { profile: profileForUser(user.id) });
    }

    if (req.method === "GET" && url.pathname === "/api/leaderboard") {
      const rows = db.prepare(`
        SELECT users.nickname, users.online, profiles.rank, profiles.mmr, profiles.wins, profiles.losses, profiles.kills, profiles.deaths
        FROM profiles
        JOIN users ON users.id = profiles.user_id
        ORDER BY profiles.mmr DESC, profiles.wins DESC
        LIMIT 50
      `).all();
      return sendJson(res, 200, { players: rows.map((row) => ({ ...row, online: Boolean(row.online) })) });
    }

    if (req.method === "POST" && url.pathname === "/api/queue/join") {
      const user = requireUser(req, res);
      if (!user) return;
      const body = await readJson(req);
      const mode = ["casual", "ranked", "bomb", "custom"].includes(body.mode) ? body.mode : "casual";
      joinQueue(mode, user.id, { teamSize: body.teamSize, mapId: body.mapId });
      const requiredPlayers = (queues[mode][0]?.teamSize || Number(body.teamSize) || 5) * 2;
      return sendJson(res, 200, { ok: true, mode, queueSize: queues[mode].length, requiredPlayers });
    }

    if (req.method === "POST" && url.pathname === "/api/queue/leave") {
      const user = requireUser(req, res);
      if (!user) return;
      leaveQueues(user.id);
      return sendJson(res, 200, { ok: true });
    }

    return sendError(res, 404, "Unknown API route.");
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") return sendError(res, 409, "Email or nickname is already taken.");
    console.error(error);
    return sendError(res, 500, "Server error.");
  }
}

function createSession(userId) {
  const sessionId = id("ses");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  db.prepare("INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
    .run(sessionId, userId, expiresAt, now());
  return { id: sessionId, expiresAt };
}

function joinQueue(mode, userId, options = {}) {
  leaveQueues(userId);
  const teamSize = Math.max(1, Math.min(5, Number(options.teamSize || 5)));
  queues[mode].push({ userId, joinedAt: Date.now(), teamSize, mapId: options.mapId || "foundry" });
  tryCreateMatch(mode);
}

function leaveQueues(userId) {
  for (const mode of Object.keys(queues)) {
    queues[mode] = queues[mode].filter((entry) => entry.userId !== userId);
  }
}

function tryCreateMatch(mode) {
  const queue = queues[mode];
  const teamSize = queue[0]?.teamSize || 5;
  const requiredPlayers = teamSize * 2;
  if (queue.length < requiredPlayers) return;
  const entries = queue.splice(0, requiredPlayers);
  const players = entries.map((entry) => entry.userId);
  const matchId = id("match");
  const payload = {
    matchId,
    mode,
    teamSize,
    mapId: entries[0]?.mapId || "foundry",
    room: `room:${matchId}`,
    teams: {
      red: players.slice(0, teamSize),
      blue: players.slice(teamSize, requiredPlayers)
    }
  };
  for (const userId of players) {
    const socket = socketsByUser.get(userId);
    if (socket) socket.emit("match:found", payload);
  }
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith("/api/")) return handleApi(req, res);
  return serveStatic(req, res);
});

try {
  const { Server } = require("socket.io");
  const io = new Server(server, {
    cors: { origin: true, credentials: true }
  });

  io.use((socket, next) => {
    const user = getUserBySession(parseCookies(socket.handshake.headers.cookie).fb_session);
    if (!user) return next(new Error("Authentication required"));
    socket.user = user;
    next();
  });

  io.on("connection", (socket) => {
    const userId = socket.user.id;
    socketsByUser.set(userId, socket);
    db.prepare("UPDATE users SET online = 1, last_seen_at = ? WHERE id = ?").run(now(), userId);
    io.emit("presence:update", { userId, online: true, nickname: socket.user.nickname });

    socket.emit("profile:sync", { profile: profileForUser(userId) });

    socket.on("queue:join", ({ mode = "casual", teamSize = 5, mapId = "foundry" } = {}) => {
      const safeMode = ["casual", "ranked", "bomb", "custom"].includes(mode) ? mode : "casual";
      joinQueue(safeMode, userId, { teamSize, mapId });
      const requiredPlayers = (queues[safeMode][0]?.teamSize || Number(teamSize) || 5) * 2;
      socket.emit("queue:update", { mode: safeMode, queueSize: queues[safeMode].length, requiredPlayers });
    });

    socket.on("queue:leave", () => {
      leaveQueues(userId);
      socket.emit("queue:update", { mode: null, queueSize: 0 });
    });

    socket.on("lobby:message", ({ text } = {}) => {
      const message = String(text || "").trim().slice(0, 240);
      if (!message) return;
      io.emit("lobby:message", { from: socket.user.nickname, text: message, at: now() });
    });

    socket.on("room:create", ({ roomId, name } = {}) => {
      const safeRoomId = String(roomId || id("room")).replace(/[^a-zA-Z0-9:_-]/g, "");
      socket.join(`match:${safeRoomId}`);
      socket.emit("room:update", { roomId: safeRoomId, name: String(name || "Custom Room"), host: socket.user.nickname });
    });

    socket.on("room:join", ({ roomId } = {}) => {
      const safeRoomId = String(roomId || "").replace(/[^a-zA-Z0-9:_-]/g, "");
      if (!safeRoomId) return;
      socket.join(`match:${safeRoomId}`);
      io.to(`match:${safeRoomId}`).emit("room:player", { roomId: safeRoomId, nickname: socket.user.nickname });
    });

    socket.on("room:chat", ({ roomId, text } = {}) => {
      const safeRoomId = String(roomId || "").replace(/[^a-zA-Z0-9:_-]/g, "");
      const message = String(text || "").trim().slice(0, 240);
      if (!safeRoomId || !message) return;
      io.to(`match:${safeRoomId}`).emit("room:chat", { roomId: safeRoomId, from: socket.user.nickname, text: message, at: now() });
    });

    socket.on("disconnect", () => {
      socketsByUser.delete(userId);
      leaveQueues(userId);
      db.prepare("UPDATE users SET online = 0, last_seen_at = ? WHERE id = ?").run(now(), userId);
      io.emit("presence:update", { userId, online: false, nickname: socket.user.nickname });
    });
  });

  console.log("Socket.io multiplayer gateway enabled.");
} catch (error) {
  console.warn("Socket.io is not installed. HTTP account/profile APIs will run; install dependencies to enable realtime multiplayer.");
}

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
