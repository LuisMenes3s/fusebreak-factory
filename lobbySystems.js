(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const STORE_KEY = "fusebreakLocalLobby";

  const defaultState = {
    clan: null,
    room: null,
    friends: [],
    inventory: {
      coins: 450,
      owned: ["Factory Rifle", "Classic Pistol", "Default Sniper"],
      equippedWeaponSkin: "Factory Rifle",
      equippedBanner: "Default Banner",
      equippedFrame: "Steel Frame",
      equippedTitle: "Rookie",
      crosshair: "Classic"
    },
    chat: [
      { from: "System", text: "Welcome to the Fusebreak lobby." },
      { from: "System", text: "Global chat is lobby-only. Matches stay clean." }
    ]
  };

  function load() {
    try {
      return { ...defaultState, ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function save(next) {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  }

  let state = load();

  function renderFrontChat() {
    const list = $("#frontLobbyMessages");
    if (!list) return;
    list.innerHTML = "";
    for (const message of state.chat.slice(-18)) {
      const line = document.createElement("p");
      line.innerHTML = `<strong>${message.from}</strong>: ${message.text}`;
      list.append(line);
    }
    list.scrollTop = list.scrollHeight;
  }

  function renderClan() {
    const root = $("#clanTools");
    if (!root) return;
    if (!state.clan) {
      root.innerHTML = `
        <div class="tool-row">
          <input id="clanNameInput" placeholder="Clan name" maxlength="24">
          <input id="clanTagInput" placeholder="Tag" maxlength="5">
          <button id="createClanButton" type="button">Create Clan</button>
        </div>
        <p>No clan yet. Create one locally or join by tag later.</p>
      `;
      $("#createClanButton").addEventListener("click", () => {
        const name = $("#clanNameInput").value.trim() || "Factory Five";
        const tag = ($("#clanTagInput").value.trim() || "F5").toUpperCase();
        state.clan = {
          name,
          tag,
          captain: "You",
          members: [
            { nickname: "You", position: "Captain", online: true },
            { nickname: "Red 2", position: "Entry", online: true },
            { nickname: "Red 3", position: "Support", online: false }
          ],
          chat: ["Clan room created."],
          wins: 0,
          losses: 0
        };
        save(state);
        renderClan();
      });
      return;
    }

    root.innerHTML = `
      <div class="profile-grid">
        <div><span>Clan</span><strong>[${state.clan.tag}] ${state.clan.name}</strong></div>
        <div><span>Captain</span><strong>${state.clan.captain}</strong></div>
        <div><span>Record</span><strong>${state.clan.wins} / ${state.clan.losses}</strong></div>
        <div><span>Rank</span><strong>Unranked</strong></div>
      </div>
      <div class="leaderboard-list">${state.clan.members.map((member) => `<div><strong>${member.nickname}</strong><span>${member.position}</span><span>${member.online ? "Online" : "Offline"}</span><span><button data-promote="${member.nickname}" type="button">Promote</button></span></div>`).join("")}</div>
      <form id="clanChatForm" class="tool-row"><input name="message" placeholder="Clan chat"><button type="submit">Send</button><button id="leaveClanButton" type="button" class="secondary">Leave</button></form>
      <div class="mini-chat">${state.clan.chat.slice(-8).map((text) => `<p>${text}</p>`).join("")}</div>
    `;
    root.querySelectorAll("[data-promote]").forEach((button) => {
      button.addEventListener("click", () => {
        const member = state.clan.members.find((item) => item.nickname === button.dataset.promote);
        if (member && member.position !== "Captain") member.position = member.position === "Entry" ? "Support" : "Entry";
        save(state);
        renderClan();
      });
    });
    $("#leaveClanButton").addEventListener("click", () => {
      state.clan = null;
      save(state);
      renderClan();
    });
    $("#clanChatForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const text = event.currentTarget.message.value.trim();
      if (!text) return;
      state.clan.chat.push(`You: ${text}`);
      save(state);
      renderClan();
    });
  }

  function renderFriends() {
    const root = $("#friendsTools");
    if (!root) return;
    root.innerHTML = `
      <form id="friendSearchForm" class="tool-row">
        <input name="nickname" placeholder="Search nickname">
        <button type="submit">Send Request</button>
      </form>
      <div class="leaderboard-list">${state.friends.map((friend) => `<div><strong>${friend.nickname}</strong><span>${friend.status}</span><span>${friend.online ? "Online" : "Offline"}</span><span><button data-remove-friend="${friend.nickname}" type="button">Remove</button></span></div>`).join("") || "<p>No friends yet.</p>"}</div>
    `;
    $("#friendSearchForm").addEventListener("submit", (event) => {
      event.preventDefault();
      const nickname = event.currentTarget.nickname.value.trim();
      if (!nickname) return;
      state.friends.push({ nickname, status: "pending", online: false });
      save(state);
      renderFriends();
    });
    root.querySelectorAll("[data-remove-friend]").forEach((button) => {
      button.addEventListener("click", () => {
        state.friends = state.friends.filter((friend) => friend.nickname !== button.dataset.removeFriend);
        save(state);
        renderFriends();
      });
    });
  }

  function defaultRoom() {
    const selectedMap = window.FusebreakMaps?.load?.() || { id: "foundry", name: "Foundry" };
    return {
      id: `room-${Date.now().toString(36)}`,
      name: "Clan War Room",
      password: "",
      host: "You",
      mode: "bomb",
      mapId: selectedMap.id,
      mapName: selectedMap.name,
      roundLimit: 5,
      matchTimer: 90,
      friendlyFire: false,
      botFill: true,
      clanWar: true,
      redClan: state.clan?.tag || "ABC",
      blueClan: "XYZ",
      players: [
        { nickname: "You", clanTag: state.clan?.tag || "ABC", team: "red", ready: false, host: true },
        { nickname: "Red 2", clanTag: state.clan?.tag || "ABC", team: "red", ready: true },
        { nickname: "Blue 1", clanTag: "XYZ", team: "blue", ready: true },
        { nickname: "Caster", clanTag: "", team: "spectator", ready: true }
      ],
      chat: ["Room created. Waiting for players."]
    };
  }

  function renderRoom() {
    const root = $("#customRoomTools");
    if (!root) return;
    if (!state.room) state.room = defaultRoom();
    const maps = window.FusebreakMaps?.list?.() || [];
    const teamList = (team) => state.room.players
      .filter((player) => player.team === team)
      .map((player) => `<div><strong>${player.clanTag ? `[${player.clanTag}] ` : ""}${player.nickname}</strong><span>${player.ready ? "Ready" : "Not Ready"}</span><span>${player.host ? "Host" : team}</span></div>`)
      .join("");
    root.innerHTML = `
      <div class="room-header">
        <div><span>Room</span><strong>${state.room.name}</strong><small>${state.room.redClan} vs ${state.room.blueClan}</small></div>
        <div><span>Status</span><strong>${state.room.players.filter((p) => p.ready).length}/${state.room.players.length} Ready</strong><small>${state.room.clanWar ? "Clan War" : "Custom"}</small></div>
      </div>
      <div class="room-settings">
        <label>Room name<input id="roomNameInput" value="${state.room.name}" maxlength="32"></label>
        <label>Password<input id="roomPasswordInput" value="${state.room.password}" placeholder="Optional"></label>
        <label>Map<select id="roomMapSelect">${maps.map((map) => `<option value="${map.id}" ${map.id === state.room.mapId ? "selected" : ""}>${map.name}</option>`).join("")}</select></label>
        <label>Mode<select id="roomModeSelect"><option value="tdm" ${state.room.mode === "tdm" ? "selected" : ""}>Team Deathmatch</option><option value="bomb" ${state.room.mode === "bomb" ? "selected" : ""}>Plant the Bomb</option></select></label>
        <label>Round limit<input id="roomRoundLimit" type="number" min="1" max="15" value="${state.room.roundLimit}"></label>
        <label>Match timer<input id="roomMatchTimer" type="number" min="45" max="240" value="${state.room.matchTimer}"></label>
        <label class="check-row"><input id="roomBotFill" type="checkbox" ${state.room.botFill ? "checked" : ""}> Bot fill</label>
        <label class="check-row"><input id="roomFriendlyFire" type="checkbox" ${state.room.friendlyFire ? "checked" : ""}> Friendly fire later</label>
      </div>
      <div class="room-teams">
        <section><h3>Red Team</h3>${teamList("red") || "<p>Open slot</p>"}</section>
        <section><h3>Blue Team</h3>${teamList("blue") || "<p>Open slot</p>"}</section>
        <section><h3>Spectators</h3>${teamList("spectator") || "<p>Open slot</p>"}</section>
      </div>
      <div class="room-actions">
        <button data-room-team="red" type="button">Join Red</button>
        <button data-room-team="blue" type="button">Join Blue</button>
        <button data-room-team="spectator" type="button">Spectate</button>
        <button id="roomReadyButton" type="button">Ready</button>
        <button id="roomStartButton" type="button">Start Match</button>
      </div>
      <p>Friend invites and persistent clan war history are reserved for the realtime phase.</p>
      <form id="roomChatForm" class="tool-row"><input name="message" placeholder="Room chat"><button type="submit">Send</button></form>
      <div class="mini-chat">${state.room.chat.slice(-8).map((line) => `<p>${line}</p>`).join("")}</div>
    `;
    bindRoomControls();
  }

  function syncRoomSettings() {
    if (!state.room) return;
    state.room.name = $("#roomNameInput")?.value.trim() || state.room.name;
    state.room.password = $("#roomPasswordInput")?.value || "";
    state.room.mapId = $("#roomMapSelect")?.value || state.room.mapId;
    state.room.mapName = window.FusebreakMaps?.get?.(state.room.mapId).name || state.room.mapName;
    state.room.mode = $("#roomModeSelect")?.value || state.room.mode;
    state.room.roundLimit = Number($("#roomRoundLimit")?.value || state.room.roundLimit);
    state.room.matchTimer = Number($("#roomMatchTimer")?.value || state.room.matchTimer);
    state.room.botFill = Boolean($("#roomBotFill")?.checked);
    state.room.friendlyFire = Boolean($("#roomFriendlyFire")?.checked);
    save(state);
  }

  function bindRoomControls() {
    ["roomNameInput", "roomPasswordInput", "roomMapSelect", "roomModeSelect", "roomRoundLimit", "roomMatchTimer", "roomBotFill", "roomFriendlyFire"].forEach((id) => {
      $(`#${id}`)?.addEventListener("change", () => {
        syncRoomSettings();
        if (id === "roomMapSelect") {
          window.FusebreakMaps?.setSelected?.(state.room.mapId);
          window.dispatchEvent(new CustomEvent("fusebreak:map-selected", { detail: { mapId: state.room.mapId } }));
        }
        renderRoom();
      });
    });
    document.querySelectorAll("[data-room-team]").forEach((button) => {
      button.addEventListener("click", () => {
        const you = state.room.players.find((player) => player.nickname === "You");
        if (you) {
          you.team = button.dataset.roomTeam;
          you.ready = false;
        }
        save(state);
        renderRoom();
      });
    });
    $("#roomReadyButton")?.addEventListener("click", () => {
      const you = state.room.players.find((player) => player.nickname === "You");
      if (you) you.ready = !you.ready;
      save(state);
      renderRoom();
    });
    $("#roomStartButton")?.addEventListener("click", () => {
      syncRoomSettings();
      window.FusebreakMaps?.setSelected?.(state.room.mapId);
      window.dispatchEvent(new CustomEvent("fusebreak:room-start", { detail: { room: state.room } }));
    });
    $("#roomChatForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = event.currentTarget.message.value.trim();
      if (!text) return;
      state.room.chat.push(`You: ${text}`);
      save(state);
      renderRoom();
    });
  }

  function renderStoreInventory() {
    const store = $("#storeTools");
    const inventory = $("#inventoryTools");
    const items = ["Carbon Rifle", "Amber Rifle", "Slate Pistol", "Signal Sniper", "Blue Dot Crosshair", "Veteran Title"];
    if (store) {
      store.innerHTML = `<p>Coins: ${state.inventory.coins}</p><div class="store-grid">${items.map((item) => `<button data-buy="${item}" type="button">${item}<span>120 coins</span></button>`).join("")}</div>`;
      store.querySelectorAll("[data-buy]").forEach((button) => {
        button.addEventListener("click", () => {
          const item = button.dataset.buy;
          if (!state.inventory.owned.includes(item) && state.inventory.coins >= 120) {
            state.inventory.coins -= 120;
            state.inventory.owned.push(item);
            save(state);
            renderStoreInventory();
          }
        });
      });
    }
    if (inventory) {
      inventory.innerHTML = `<div class="store-grid">${state.inventory.owned.map((item) => `<button data-equip="${item}" type="button">${item}<span>${state.inventory.equippedWeaponSkin === item ? "Equipped" : "Equip"}</span></button>`).join("")}</div>`;
      inventory.querySelectorAll("[data-equip]").forEach((button) => {
        button.addEventListener("click", () => {
          state.inventory.equippedWeaponSkin = button.dataset.equip;
          save(state);
          window.dispatchEvent(new CustomEvent("fusebreak:cosmetic-update", { detail: state.inventory }));
          renderStoreInventory();
        });
      });
    }
  }

  function bindFrontChat() {
    const form = $("#frontLobbyChatForm");
    if (!form) return;
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const text = form.message.value.trim().slice(0, 180);
      if (!text) return;
      state.chat.push({ from: "You", text });
      save(state);
      form.reset();
      renderFrontChat();
    });
  }

  function bindMapSelects() {
    if (!window.FusebreakMaps) return;
    const selects = [$("#mapSelect"), $("#matchmakingMapSelect")].filter(Boolean);
    const maps = window.FusebreakMaps.list();
    const selected = window.FusebreakMaps.selectedId();
    for (const select of selects) {
      select.innerHTML = maps.map((map) => `<option value="${map.id}">${map.name}</option>`).join("");
      select.value = selected;
      select.addEventListener("change", () => {
        window.FusebreakMaps.setSelected(select.value);
        renderMapSelection(select.value);
      });
    }
    renderMapSelection(selected);
  }

  function renderMapSelection(id = window.FusebreakMaps?.selectedId?.()) {
    if (!window.FusebreakMaps) return;
    const map = window.FusebreakMaps.get(id);
    for (const select of [$("#mapSelect"), $("#matchmakingMapSelect")].filter(Boolean)) select.value = map.id;
    $("#selectedMapName").textContent = map.name;
    $("#selectedMapDescription").textContent = map.description;
    $("#selectedMapMode").textContent = map.modeLabel;
    $("#matchmakingMapName").textContent = map.name;
    $("#matchmakingMapMode").textContent = map.modeLabel;
    window.FusebreakMaps.drawPreview($("#mapPreview"), map.id);
    window.dispatchEvent(new CustomEvent("fusebreak:map-selected", { detail: { mapId: map.id } }));
  }

  function init() {
    bindFrontChat();
    bindMapSelects();
    renderFrontChat();
    renderClan();
    renderFriends();
    renderRoom();
    renderStoreInventory();
    window.FusebreakLobby = {
      state,
      clanTag: () => state.clan?.tag || "",
      equippedWeaponSkin: () => state.inventory.equippedWeaponSkin || "Factory Rifle"
    };
  }

  init();
})();
