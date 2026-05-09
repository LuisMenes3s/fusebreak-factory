(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const state = {
    me: null,
    profile: null,
    socket: null,
    queuedMode: null,
    localHistory: []
  };

  const ui = {
    accountPanel: $("#accountPanel"),
    accountStatus: $("#accountStatus"),
    socketStatus: $("#socketStatus"),
    authForms: $("#authForms"),
    onlineShell: $("#onlineShell"),
    loginForm: $("#loginForm"),
    registerForm: $("#registerForm"),
    logoutButton: $("#logoutButton"),
    casualQueueButton: $("#casualQueueButton"),
    bombQueueButton: $("#bombQueueButton"),
    customRoomButton: $("#customRoomButton"),
    leaveQueueButton: $("#leaveQueueButton"),
    queueStatus: $("#queueStatus"),
    lobbyChatForm: $("#lobbyChatForm"),
    lobbyMessages: $("#lobbyMessages"),
    leaderboardList: $("#leaderboardList"),
    onlineCount: $("#onlineCount"),
    lobbyQueueStatus: $("#lobbyQueueStatus"),
    settingsForm: $("#settingsForm")
  };

  async function api(path, options = {}) {
    const response = await fetch(path, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(options.headers || {}) },
      ...options,
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }

  function formData(form) {
    return Object.fromEntries(new FormData(form).entries());
  }

  function setMessage(message) {
    ui.accountStatus.textContent = message;
  }

  function setSignedIn(payload) {
    state.me = payload.user;
    state.profile = payload.profile;
    ui.authForms.classList.add("hidden");
    ui.onlineShell.classList.remove("hidden");
    setMessage(`Signed in as ${state.me.nickname}`);
    renderProfile();
    loadLeaderboard();
    connectSocket();
  }

  function setSignedOut(message = "Offline prototype") {
    state.me = null;
    state.profile = null;
    state.queuedMode = null;
    ui.authForms.classList.remove("hidden");
    ui.onlineShell.classList.remove("hidden");
    ui.queueStatus.textContent = "Not queued.";
    if (state.socket) state.socket.disconnect();
    state.socket = null;
    ui.socketStatus.textContent = "Realtime disabled";
    if (ui.onlineCount) ui.onlineCount.textContent = "1";
    if (ui.lobbyQueueStatus) ui.lobbyQueueStatus.textContent = "Ready";
    setMessage(message);
  }

  function renderProfile() {
    const profile = state.profile;
    if (!profile) return;
    const history = loadLocalHistory();
    $("#profileNickname").textContent = profile.nickname;
    $("#profileRank").textContent = `${profile.rank} (${profile.mmr})`;
    $("#profileXp").textContent = profile.xp;
    $("#profileRecord").textContent = `${profile.wins} / ${profile.losses}`;
    $("#profileKd").textContent = `${profile.kills} / ${profile.deaths}`;
    $("#profileXpFill").style.width = `${Math.min(100, profile.xp % 1000 / 10)}%`;
    $("#profileKdRatio").textContent = (profile.kills / Math.max(1, profile.deaths)).toFixed(2);
    $("#profileWinRate").textContent = `${Math.round((profile.wins / Math.max(1, profile.wins + profile.losses)) * 100)}%`;
    $("#profileMatchHistory").innerHTML = history.length
      ? history.slice(0, 6).map((match) => `${new Date(match.playedAt).toLocaleString()} - ${match.result} ${match.finalScore} - ${match.mode} on ${match.mapName} - ${match.kills}/${match.assists}/${match.deaths} - +${match.xpEarned} XP`).join("<br>")
      : "No recorded matches yet.";
    $("#profileWeapon").textContent = profile.favoriteWeapon;
    $("#profileClan").textContent = profile.clan ? `[${profile.clan.tag}] ${profile.clan.name}` : "None";
    $("#profileCosmetic").textContent = profile.cosmetics.weaponSkin;
    ui.settingsForm.favoriteWeapon.value = profile.favoriteWeapon;
    ui.settingsForm.teamPosition.value = profile.teamPosition;
  }

  function historyKey() {
    return `fusebreakMatchHistory:${state.me?.id || "local"}`;
  }

  function loadLocalHistory() {
    try {
      state.localHistory = JSON.parse(localStorage.getItem(historyKey()) || "[]");
    } catch {
      state.localHistory = [];
    }
    return state.localHistory;
  }

  function saveCompletedMatch(match) {
    const history = loadLocalHistory();
    if (history.some((item) => item.id === match.id)) return;
    history.unshift(match);
    localStorage.setItem(historyKey(), JSON.stringify(history.slice(0, 50)));
    if (!state.profile) return;
    state.profile.matchHistory = history.slice(0, 10);
    state.profile.xp = (state.profile.xp || 0) + match.xpEarned;
    state.profile.wins = (state.profile.wins || 0) + (match.result === "Win" ? 1 : 0);
    state.profile.losses = (state.profile.losses || 0) + (match.result === "Loss" ? 1 : 0);
    state.profile.kills = (state.profile.kills || 0) + match.kills;
    state.profile.deaths = (state.profile.deaths || 0) + match.deaths;
    if (typeof state.profile.mmr === "number") state.profile.mmr += match.mmrDelta || 0;
    renderProfile();
  }

  function addLobbyMessage(text) {
    const line = document.createElement("p");
    line.textContent = text;
    ui.lobbyMessages.append(line);
    ui.lobbyMessages.scrollTop = ui.lobbyMessages.scrollHeight;
  }

  function activateLobbyView(view) {
    ui.accountPanel.classList.remove("hidden");
    if (!view) return;
    $$(".menu-tabs button").forEach((tab) => tab.classList.toggle("active", tab.dataset.view === view));
    $$(".online-view").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === view));
    if (view === "leaderboard") loadLeaderboard().catch(() => {});
  }

  async function loadLeaderboard() {
    if (!state.me) return;
    const { players } = await api("/api/leaderboard");
    ui.leaderboardList.innerHTML = "";
    for (const player of players) {
      const row = document.createElement("div");
      row.innerHTML = `<strong>${player.nickname}</strong><span>${player.rank}</span><span>${player.mmr} MMR</span><span>${player.wins}W / ${player.losses}L</span>`;
      ui.leaderboardList.append(row);
    }
  }

  async function loadSocketClient() {
    if (window.io) return true;
    if (location.protocol === "file:") return false;
    return new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = "/socket.io/socket.io.js";
      script.onload = () => resolve(Boolean(window.io));
      script.onerror = () => resolve(false);
      document.head.append(script);
    });
  }

  async function connectSocket() {
    const loaded = await loadSocketClient();
    if (!loaded) {
      ui.socketStatus.textContent = "Realtime unavailable";
      return;
    }
    state.socket = window.io({ withCredentials: true });
    state.socket.on("connect", () => {
      ui.socketStatus.textContent = "Realtime connected";
    });
    state.socket.on("disconnect", () => {
      ui.socketStatus.textContent = "Realtime disconnected";
    });
    state.socket.on("profile:sync", ({ profile }) => {
      state.profile = profile;
      renderProfile();
    });
    state.socket.on("queue:update", ({ mode, queueSize, requiredPlayers }) => {
      state.queuedMode = mode;
      const required = requiredPlayers || (state.queuedTeamSize || 5) * 2;
      ui.queueStatus.textContent = mode ? `${mode} queue: ${queueSize}/${required} real players` : "Not queued.";
      if (ui.lobbyQueueStatus) ui.lobbyQueueStatus.textContent = mode ? `${queueSize}/${required}` : "Ready";
    });
    state.socket.on("match:found", ({ mode, matchId, teamSize, mapId }) => {
      ui.queueStatus.textContent = `${mode} match found: ${matchId}`;
      addLobbyMessage(`Match found. Dedicated match room scaffold created.`);
      window.dispatchEvent(new CustomEvent("fusebreak:online-match-found", {
        detail: { mode, matchId, teamSize: teamSize || state.queuedTeamSize || 5, mapId: mapId || state.queuedMapId }
      }));
    });
    state.socket.on("lobby:message", ({ from, text }) => {
      addLobbyMessage(`${from}: ${text}`);
    });
    state.socket.on("presence:update", () => {
      if (ui.onlineCount) ui.onlineCount.textContent = "Online";
    });
    state.socket.on("connect_error", () => {
      ui.socketStatus.textContent = "Realtime auth failed";
    });
  }

  ui.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      setSignedIn(await api("/api/login", { method: "POST", body: formData(ui.loginForm) }));
    } catch (error) {
      setMessage(error.message);
    }
  });

  ui.registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      setSignedIn(await api("/api/register", { method: "POST", body: formData(ui.registerForm) }));
    } catch (error) {
      setMessage(error.message);
    }
  });

  ui.logoutButton.addEventListener("click", async () => {
    await api("/api/logout", { method: "POST" }).catch(() => {});
    setSignedOut("Signed out.");
  });

  ui.casualQueueButton.addEventListener("click", async () => {
    window.dispatchEvent(new CustomEvent("fusebreak:queue-start", { detail: { mode: "casual", onlineMode: "casual" } }));
  });

  ui.bombQueueButton.addEventListener("click", async () => {
    window.dispatchEvent(new CustomEvent("fusebreak:queue-start", { detail: { mode: "bomb", onlineMode: "casual" } }));
  });

  window.addEventListener("fusebreak:online-queue-request", async (event) => {
    const detail = event.detail || {};
    const queueMode = detail.matchType === "ranked" ? "ranked" : detail.matchType === "clan" ? "custom" : "casual";
    state.queuedTeamSize = detail.teamSize || 5;
    state.queuedMapId = detail.mapId;
    ui.queueStatus.textContent = `${queueMode} queue: waiting for ${state.queuedTeamSize * 2} real players`;
    if (state.socket?.connected) {
      state.socket.emit("queue:join", { mode: queueMode, teamSize: state.queuedTeamSize, mapId: state.queuedMapId });
      return;
    }
    try {
      const result = await api("/api/queue/join", {
        method: "POST",
        body: { mode: queueMode, teamSize: state.queuedTeamSize, mapId: state.queuedMapId }
      });
      ui.queueStatus.textContent = `${queueMode} queue: ${result.queueSize}/${result.requiredPlayers} real players`;
    } catch (error) {
      ui.queueStatus.textContent = "Sign in and connect realtime to queue online.";
      addLobbyMessage("Online modes require real players through the Socket.io server. No bots will be added.");
    }
  });

  ui.customRoomButton.addEventListener("click", () => {
    ui.queueStatus.textContent = "Custom room created locally.";
    window.dispatchEvent(new CustomEvent("fusebreak:open-lobby-view", { detail: { view: "room" } }));
  });

  ui.leaveQueueButton.addEventListener("click", async () => {
    if (state.socket?.connected) state.socket.emit("queue:leave");
    await api("/api/queue/leave", { method: "POST" }).catch(() => {});
    ui.queueStatus.textContent = "Not queued.";
  });

  ui.lobbyChatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = ui.lobbyChatForm.message.value.trim();
    if (!text) return;
    if (state.socket?.connected) state.socket.emit("lobby:message", { text });
    else addLobbyMessage("Realtime chat requires Socket.io.");
    ui.lobbyChatForm.reset();
  });

  ui.settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      const data = formData(ui.settingsForm);
      const result = await api("/api/profile", { method: "PATCH", body: data });
      state.profile = result.profile;
      renderProfile();
      setMessage("Profile settings saved.");
    } catch (error) {
      setMessage(error.message);
    }
  });

  $$(".menu-tabs button").forEach((button) => {
    button.addEventListener("click", () => {
      $$(".menu-tabs button").forEach((tab) => tab.classList.toggle("active", tab === button));
      $$(".online-view").forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === button.dataset.view));
      if (button.dataset.view === "leaderboard") loadLeaderboard().catch(() => {});
    });
  });

  window.addEventListener("fusebreak:match-start", () => {
    ui.accountPanel.classList.add("match-hidden");
  });

  window.addEventListener("fusebreak:return-lobby", () => {
    ui.accountPanel.classList.remove("match-hidden");
    ui.accountPanel.classList.add("hidden");
  });

  window.addEventListener("fusebreak:open-lobby-view", (event) => {
    activateLobbyView(event.detail?.view);
  });

  window.addEventListener("fusebreak:match-complete", (event) => {
    if (event.detail?.match) saveCompletedMatch(event.detail.match);
  });

  api("/api/me")
    .then(setSignedIn)
    .catch(() => setSignedOut());
})();
