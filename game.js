(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const minimap = document.getElementById("minimap");
  const mtx = minimap.getContext("2d");

  const ui = {
    mainMenu: document.getElementById("mainMenu"),
    accountPanel: document.getElementById("accountPanel"),
    playButton: document.getElementById("playButton"),
    teamSelect: document.getElementById("teamSelect"),
    weaponSelect: document.getElementById("weaponSelect"),
    hud: document.getElementById("hud"),
    atkScore: document.getElementById("atkScore"),
    defScore: document.getElementById("defScore"),
    roundTimer: document.getElementById("roundTimer"),
    roundState: document.getElementById("roundState"),
    healthFill: document.getElementById("healthFill"),
    healthText: document.getElementById("healthText"),
    ammoText: document.getElementById("ammoText"),
    weaponText: document.getElementById("weaponText"),
    bombText: document.getElementById("bombText"),
    actionFill: document.getElementById("actionFill"),
    roundBanner: document.getElementById("roundBanner"),
    roundTitle: document.getElementById("roundTitle"),
    roundReason: document.getElementById("roundReason"),
    gameMenuOverlay: document.getElementById("gameMenuOverlay"),
    resumeButton: document.getElementById("resumeButton"),
    returnLobbyButton: document.getElementById("returnLobbyButton"),
    exitButton: document.getElementById("exitButton"),
    menuNote: document.getElementById("menuNote"),
    lobbyQueueStatus: document.getElementById("lobbyQueueStatus"),
    onlineCount: document.getElementById("onlineCount"),
    matchFlowOverlay: document.getElementById("matchFlowOverlay"),
    flowEyebrow: document.getElementById("flowEyebrow"),
    flowTitle: document.getElementById("flowTitle"),
    flowDetail: document.getElementById("flowDetail"),
    flowCountdown: document.getElementById("flowCountdown"),
    matchSetupOverlay: document.getElementById("matchSetupOverlay"),
    setupModeTitle: document.getElementById("setupModeTitle"),
    matchTypeSelect: document.getElementById("matchTypeSelect"),
    teamSizeSelect: document.getElementById("teamSizeSelect"),
    botDifficultyField: document.getElementById("botDifficultyField"),
    setupBotDifficulty: document.getElementById("setupBotDifficulty"),
    setupHint: document.getElementById("setupHint"),
    cancelSetupButton: document.getElementById("cancelSetupButton"),
    confirmSetupButton: document.getElementById("confirmSetupButton"),
    scoreboardOverlay: document.getElementById("scoreboardOverlay"),
    scoreboardSummary: document.getElementById("scoreboardSummary"),
    scoreboardRows: document.getElementById("scoreboardRows"),
    soundToggle: document.getElementById("soundToggle"),
    settingsMasterVolume: document.getElementById("settingsMasterVolume")
  };

  const TAU = Math.PI * 2;
  const WORLD = { width: 1500, height: 900 };
  const TEAM = {
    attackers: { name: "Red Team", color: "#e76558", spawn: { x: 145, y: 450 } },
    defenders: { name: "Blue Team", color: "#57b7d9", spawn: { x: 1355, y: 450 } }
  };
  const WEAPONS = {
    pistol: { label: "Pistol", damage: 24, rate: 0.34, speed: 880, mag: 12, reserve: 60, reload: 1.05, spread: 0.055, length: 24 },
    rifle: { label: "Rifle", damage: 18, rate: 0.105, speed: 1040, mag: 30, reserve: 90, reload: 1.55, spread: 0.04, length: 34 },
    sniper: { label: "Sniper", damage: 72, rate: 0.9, speed: 1380, mag: 5, reserve: 20, reload: 1.95, spread: 0.012, length: 44 }
  };
  const BOT_DIFFICULTY = {
    easy: { reactionMin: 0.6, reactionMax: 1.2, aimError: 0.28, burstMin: 2, burstMax: 4, burstPauseMin: 0.7, burstPauseMax: 1.35, visionRange: 560, aimMoveSpeed: 78 },
    normal: { reactionMin: 0.35, reactionMax: 0.75, aimError: 0.16, burstMin: 3, burstMax: 5, burstPauseMin: 0.45, burstPauseMax: 0.9, visionRange: 650, aimMoveSpeed: 95 },
    hard: { reactionMin: 0.18, reactionMax: 0.42, aimError: 0.08, burstMin: 4, burstMax: 7, burstPauseMin: 0.25, burstPauseMax: 0.65, visionRange: 740, aimMoveSpeed: 112 }
  };
  const MODE_RULES = {
    tdm: { label: "Arena Team Deathmatch", targetScore: 3, roundTime: 75 },
    bomb: { label: "Plant the Bomb", targetScore: 5, roundTime: 90 }
  };
  const SOUND_FILES = {
    pistol: "assets/sounds/pistol.wav",
    rifle: "assets/sounds/rifle.wav",
    sniper: "assets/sounds/sniper.wav",
    reload: "assets/sounds/reload.wav",
    hit_wall: "assets/sounds/hit_wall.wav",
    player_hit: "assets/sounds/player_hit.wav",
    death: "assets/sounds/death.wav",
    footstep1: "assets/sounds/footstep1.wav",
    footstep2: "assets/sounds/footstep2.wav",
    round_start: "assets/sounds/round_start.wav",
    round_win: "assets/sounds/round_win.wav"
  };
  const SOUND_GAIN = {
    pistol: 0.16,
    rifle: 0.12,
    sniper: 0.27,
    reload: 0.18,
    hit_wall: 0.11,
    player_hit: 0.18,
    death: 0.26,
    footstep1: 0.11,
    footstep2: 0.1,
    round_start: 0.28,
    round_win: 0.34
  };
  const FALLBACK_TONES = {
    pistol: { frequency: 520, duration: 0.055, type: "triangle" },
    rifle: { frequency: 310, duration: 0.04, type: "square" },
    sniper: { frequency: 125, duration: 0.15, type: "sawtooth" },
    reload: { frequency: 420, duration: 0.12, type: "triangle" },
    hit_wall: { frequency: 190, duration: 0.045, type: "triangle" },
    player_hit: { frequency: 150, duration: 0.08, type: "sawtooth" },
    death: { frequency: 86, duration: 0.32, type: "sine" },
    footstep1: { frequency: 96, duration: 0.035, type: "sine" },
    footstep2: { frequency: 118, duration: 0.035, type: "sine" },
    round_start: { frequency: 440, duration: 0.18, type: "triangle" },
    round_win: { frequency: 660, duration: 0.24, type: "triangle" }
  };

  const audio = {
    ctx: null,
    master: null,
    unlocked: false,
    loading: false,
    buffers: {},
    muted: localStorage.getItem("fusebreakMuted") === "true",
    volume: Number(localStorage.getItem("fusebreakVolume") || 0.65)
  };

  const keys = new Set();
  const mouse = { x: 0, y: 0, down: false, worldX: 0, worldY: 0 };
  const camera = { x: 0, y: 0, targetX: 0, targetY: 0 };
  const game = {
    running: false,
    phase: "menu",
    previousPhase: "menu",
    lastTime: 0,
    fps: 0,
    fpsTimer: 0,
    fpsFrames: 0,
    menuTime: 0,
    countdown: 0,
    matchFlowTimers: [],
    hudHidden: false,
    minimapVisible: true,
    scoreboardVisible: false,
    scores: { attackers: 0, defenders: 0 },
    roundEndReason: "",
    roundTime: 75,
    roundEndDelay: 0,
    matchOver: false,
    matchId: null,
    matchHistorySaved: false,
    roomContext: null,
    customRules: null,
    pendingSetupMode: "tdm",
    currentMode: "tdm",
    currentMap: null,
    selectedMapId: localStorage.getItem("fusebreakSelectedMap") || "foundry",
    equippedWeaponSkin: localStorage.getItem("fusebreakWeaponSkin") || "Factory Rifle",
    playerTeam: "attackers",
    playerWeapon: "rifle",
    botDifficulty: "easy",
    fogEnabled: true,
    visionRadius: 350,
    entities: [],
    bullets: [],
    particles: [],
    walls: [],
    props: [],
    floorDetails: [],
    zones: [],
    labels: [],
    sites: [],
    bomb: null,
    player: null,
    spectatorIndex: 0,
    assets: {}
  };

  const assetCandidates = {
    floor: [
      "assets/factory-kit/Previews/floor-large.png",
      "assets/factory-kit/Previews/floor.png",
      "assets/factory-kit/Models/GLB format/Textures/colormap.png",
      "assets/factory-kit/Textures/texture_01.png",
      "assets/factory-kit/Textures/colormap.png",
      "assets/factory-kit/PNG/texture_01.png"
    ],
    crate: [
      "assets/factory-kit/Previews/box-large.png",
      "assets/factory-kit/Previews/box-wide.png",
      "assets/factory-kit/Previews/box-small.png",
      "assets/factory-kit/PNG/crate.png",
      "assets/factory-kit/Models/crate.png",
      "assets/factory-kit/Sprites/crate.png"
    ],
    barrel: [
      "assets/factory-kit/Previews/hopper-round.png",
      "assets/factory-kit/Previews/cone.png",
      "assets/factory-kit/Previews/cog-a.png",
      "assets/factory-kit/PNG/barrel.png",
      "assets/factory-kit/Models/barrel.png",
      "assets/factory-kit/Sprites/barrel.png"
    ],
    conveyor: [
      "assets/factory-kit/Previews/conveyor-long-stripe.png",
      "assets/factory-kit/Previews/conveyor-long.png",
      "assets/factory-kit/Previews/conveyor.png"
    ],
    machine: [
      "assets/factory-kit/Previews/machine.png",
      "assets/factory-kit/Previews/machine-window.png",
      "assets/factory-kit/Previews/machine-fortified.png"
    ],
    machineWindow: [
      "assets/factory-kit/Previews/machine-window.png",
      "assets/factory-kit/Previews/machine-window-bar.png"
    ],
    machineFortified: [
      "assets/factory-kit/Previews/machine-fortified.png",
      "assets/factory-kit/Previews/machine-bed.png"
    ],
    wall: [
      "assets/factory-kit/Previews/structure-wall.png",
      "assets/factory-kit/Previews/structure-medium.png",
      "assets/factory-kit/Previews/structure-high.png"
    ],
    wallYellow: [
      "assets/factory-kit/Previews/structure-yellow-medium.png",
      "assets/factory-kit/Previews/structure-yellow-high.png",
      "assets/factory-kit/Previews/structure-yellow-short.png"
    ],
    floorTop: [
      "assets/factory-kit/Previews/top-large-checkerboard.png",
      "assets/factory-kit/Previews/top-large.png",
      "assets/factory-kit/Previews/top.png"
    ],
    catwalk: [
      "assets/factory-kit/Previews/catwalk-straight.png",
      "assets/factory-kit/Previews/catwalk-cross.png",
      "assets/factory-kit/Previews/catwalk-corner.png"
    ],
    pipe: [
      "assets/factory-kit/Previews/pipe-large-long.png",
      "assets/factory-kit/Previews/pipe-large-junction.png",
      "assets/factory-kit/Previews/pipe-glass-large-long.png"
    ],
    screen: [
      "assets/factory-kit/Previews/screen-panel-wide.png",
      "assets/factory-kit/Previews/screen-wide.png",
      "assets/factory-kit/Previews/screen-flat.png"
    ],
    robotArm: [
      "assets/factory-kit/Previews/robot-arm-a.png",
      "assets/factory-kit/Previews/robot-arm-b.png"
    ],
    scanner: [
      "assets/factory-kit/Previews/scanner-low.png",
      "assets/factory-kit/Previews/scanner-high.png"
    ],
    warning: [
      "assets/factory-kit/Previews/warning-orange.png",
      "assets/factory-kit/Previews/warning-traffic.png"
    ],
    door: [
      "assets/factory-kit/Previews/door-wide-closed.png",
      "assets/factory-kit/Previews/door.png"
    ],
    cog: [
      "assets/factory-kit/Previews/cog-a.png",
      "assets/factory-kit/Previews/cog-c.png",
      "assets/factory-kit/Previews/cog-e.png"
    ]
  };

  function loadImage(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }

  async function loadAssets() {
    const loaded = {};
    await Promise.all(Object.entries(assetCandidates).map(async ([key, paths]) => {
      for (const path of paths) {
        const img = await loadImage(path);
        if (img) {
          loaded[key] = img;
          break;
        }
      }
    }));
    game.assets = loaded;
  }

  function rect(x, y, w, h, type = "wall") {
    return { x, y, w, h, type };
  }

  function makeMap() {
    const map = window.FusebreakMaps ? window.FusebreakMaps.load(game.selectedMapId) : null;
    if (!map) return;
    game.currentMap = map;
    game.walls = map.walls || [];
    game.props = map.props || [];
    game.floorDetails = map.floorDetails || [];
    game.sites = map.sites || [];
    game.zones = map.zones || [];
    game.labels = map.labels || [];
    TEAM.attackers.spawn = map.spawns?.attackers || TEAM.attackers.spawn;
    TEAM.defenders.spawn = map.spawns?.defenders || TEAM.defenders.spawn;
  }

  function makePlayer(team, x, y, weaponKey, isHuman = false) {
    const weapon = WEAPONS[weaponKey];
    return {
      id: crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2),
      team,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: isHuman ? 18 : 17,
      angle: 0,
      health: 100,
      maxHealth: 100,
      weaponKey,
      ammo: weapon.mag,
      reserve: weapon.reserve,
      fireCooldown: 0,
      reloadTime: 0,
      alive: true,
      isHuman,
      hasBomb: false,
      botThink: 0,
      botGoal: null,
      lastSeen: null,
      targetId: null,
      reactionTime: 0,
      burstShots: 0,
      burstPause: 0,
      stepTimer: randomRange(0.05, 0.28),
      footstepIndex: 0,
      kills: 0,
      assists: 0,
      deaths: 0,
      ping: isHuman ? 24 : Math.floor(randomRange(28, 72)),
      rank: "Bronze",
      clanTag: "",
      name: isHuman ? "You" : `${team === "attackers" ? "ATK" : "DEF"} Bot`
    };
  }

  function startRound() {
    game.phase = "live";
    game.previousPhase = "live";
    game.running = true;
    game.roundTime = modeRules().roundTime;
    game.roundEndDelay = 0;
    game.matchOver = false;
    game.entities = [];
    game.bullets = [];
    game.particles = [];
    game.spectatorIndex = 0;
    game.countdown = 0;
    mouse.down = false;
    game.bomb = { state: "inactive", carrierId: null, x: 0, y: 0, site: null, timer: 42, action: 0 };
    makeMap();

    const playerSpawn = TEAM[game.playerTeam].spawn;
    game.player = makePlayer(game.playerTeam, playerSpawn.x, playerSpawn.y, game.playerWeapon, true);
    game.player.hasBomb = false;
    game.entities.push(game.player);

    if (game.roomContext?.spectator) {
      game.player.alive = false;
      game.player.health = 0;
    }
    const otherTeam = game.playerTeam === "attackers" ? "defenders" : "attackers";
    const teamSize = clamp(Number(game.customRules?.teamSize || 5), 1, 5);
    if (game.roomContext?.botFill !== false) {
      spawnSquad(game.playerTeam, Math.max(0, teamSize - 1), false);
      spawnSquad(otherTeam, teamSize, true);
    }
    setupRoundObjective();
    if (game.roomContext?.spectator) selectSpectatorTarget(0);

    ui.roundBanner.classList.add("hidden");
    ui.matchFlowOverlay.classList.add("hidden");
    ui.hud.classList.remove("hidden");
    ui.hud.classList.toggle("cinematic-hidden", game.hudHidden);
    minimap.classList.toggle("hidden", !game.minimapVisible);
    ui.gameMenuOverlay.classList.add("hidden");
    ui.gameMenuOverlay.setAttribute("aria-hidden", "true");
    document.body.classList.add("in-match");
    window.dispatchEvent(new CustomEvent("fusebreak:match-start"));
    playSound("round_start");
  }

  function modeRules() {
    const base = MODE_RULES[game.currentMode] || MODE_RULES.tdm;
    if (!game.customRules) return base;
    return {
      ...base,
      targetScore: game.customRules.roundLimit || base.targetScore,
      roundTime: game.customRules.matchTimer || base.roundTime
    };
  }

  function setupRoundObjective() {
    for (const entity of game.entities) {
      entity.kills = 0;
      entity.assists = 0;
      entity.deaths = 0;
      entity.ping = entity.isHuman ? 24 : Math.floor(randomRange(28, 72));
      entity.rank = entity.isHuman ? "Bronze" : ["Bronze", "Silver", "Gold"][Math.floor(randomRange(0, 3))];
      entity.clanTag = entity.isHuman ? window.FusebreakLobby?.clanTag?.() || "" : (Math.random() < 0.35 ? "BOT" : "");
      entity.displayName = entity.clanTag ? `[${entity.clanTag}] ${entity.name}` : entity.name;
    }
    if (game.currentMode !== "bomb") return;
    const carrier = game.entities.find((unit) => unit.team === "attackers" && unit.isHuman) || game.entities.find((unit) => unit.team === "attackers");
    if (!carrier) return;
    carrier.hasBomb = true;
    game.bomb.state = "carried";
    game.bomb.carrierId = carrier.id;
    game.bomb.x = carrier.x;
    game.bomb.y = carrier.y;
  }

  function openGameMenu() {
    if (game.phase !== "live" && game.phase !== "roundOver") return;
    game.previousPhase = game.phase;
    game.phase = "paused";
    mouse.down = false;
    ui.gameMenuOverlay.classList.remove("hidden");
    ui.gameMenuOverlay.setAttribute("aria-hidden", "false");
  }

  function closeGameMenu() {
    if (game.phase !== "paused") return;
    game.phase = game.previousPhase === "roundOver" ? "roundOver" : "live";
    ui.gameMenuOverlay.classList.add("hidden");
    ui.gameMenuOverlay.setAttribute("aria-hidden", "true");
  }

  function returnToLobby() {
    game.phase = "menu";
    game.running = false;
    clearMatchFlowTimers();
    mouse.down = false;
    keys.clear();
    ui.hud.classList.add("hidden");
    ui.roundBanner.classList.add("hidden");
    ui.matchFlowOverlay.classList.add("hidden");
    ui.scoreboardOverlay.classList.add("hidden");
    ui.gameMenuOverlay.classList.add("hidden");
    ui.gameMenuOverlay.setAttribute("aria-hidden", "true");
    ui.mainMenu.classList.remove("hidden");
    document.body.classList.remove("in-match");
    window.dispatchEvent(new CustomEvent("fusebreak:return-lobby"));
  }

  function clearMatchFlowTimers() {
    for (const timer of game.matchFlowTimers) clearTimeout(timer);
    game.matchFlowTimers = [];
  }

  function queueTimer(callback, delay) {
    const timer = setTimeout(callback, delay);
    game.matchFlowTimers.push(timer);
  }

  function setFlow(eyebrow, title, detail, countdown = "") {
    ui.matchFlowOverlay.classList.remove("hidden");
    ui.flowEyebrow.textContent = eyebrow;
    ui.flowTitle.textContent = title;
    ui.flowDetail.textContent = detail;
    ui.flowCountdown.textContent = countdown;
    if (ui.lobbyQueueStatus) ui.lobbyQueueStatus.textContent = title;
  }

  function openMatchSetup(mode = "tdm") {
    game.pendingSetupMode = mode === "bomb" ? "bomb" : "tdm";
    ui.setupModeTitle.textContent = game.pendingSetupMode === "bomb" ? "Plant the Bomb" : "Team Deathmatch";
    ui.matchSetupOverlay.classList.remove("hidden");
    ui.matchSetupOverlay.setAttribute("aria-hidden", "false");
    updateSetupVisibility();
  }

  function closeMatchSetup() {
    ui.matchSetupOverlay.classList.add("hidden");
    ui.matchSetupOverlay.setAttribute("aria-hidden", "true");
  }

  function updateSetupVisibility() {
    const isPractice = ui.matchTypeSelect.value === "practice";
    ui.botDifficultyField.classList.toggle("hidden", !isPractice);
    ui.setupHint.textContent = isPractice
      ? "Practice fills teams with bots and uses the selected bot difficulty."
      : "Online modes use real players only. Bot fill is disabled for this match.";
  }

  function startFromSetup() {
    const matchType = ui.matchTypeSelect.value;
    const isPractice = matchType === "practice";
    game.botDifficulty = ui.setupBotDifficulty.value;
    closeMatchSetup();
    if (!isPractice) {
      startOnlineQueue(game.pendingSetupMode, {
        matchType,
        teamSize: Number(ui.teamSizeSelect.value)
      });
      return;
    }
    startMatchFlow(game.pendingSetupMode, {
      room: {
        botFill: isPractice,
        clanWar: matchType === "clan"
      },
      rules: {
        teamSize: Number(ui.teamSizeSelect.value)
      },
      matchType
    });
  }

  async function startOnlineQueue(mode = "tdm", options = {}) {
    if (game.phase !== "menu") return;
    await initAudio();
    clearMatchFlowTimers();
    game.currentMode = mode === "bomb" ? "bomb" : "tdm";
    game.selectedMapId = window.FusebreakMaps?.selectedId?.() || game.selectedMapId;
    game.roomContext = {
      botFill: false,
      clanWar: options.matchType === "clan",
      matchType: options.matchType
    };
    game.customRules = { teamSize: options.teamSize || 5 };
    game.matchId = null;
    game.matchHistorySaved = false;
    game.scores = { attackers: 0, defenders: 0 };
    game.matchOver = false;
    makeMap();
    game.phase = "queue";
    game.running = false;
    ui.mainMenu.classList.add("hidden");
    window.dispatchEvent(new CustomEvent("fusebreak:match-start"));
    setFlow("Online Queue", "Waiting For Players", `${options.matchType === "ranked" ? "Ranked" : options.matchType === "clan" ? "Clan War" : "Casual"} ${options.teamSize}v${options.teamSize} requires real players. Bots are disabled.`);
    window.dispatchEvent(new CustomEvent("fusebreak:online-queue-request", {
      detail: {
        matchType: options.matchType,
        mode: game.currentMode,
        teamSize: options.teamSize || 5,
        mapId: game.selectedMapId
      }
    }));
  }

  function scheduleMatchLoad() {
    const readyCount = (game.customRules?.teamSize || 5) * 2;
    queueTimer(() => setFlow("Match Found", `${readyCount}/${readyCount} Ready`, `Loading ${game.currentMap?.name || "Factory Arena"}.`), 250);
    queueTimer(() => setFlow("Loading", game.currentMap?.name || "Factory Arena", "Syncing players and round state."), 1050);
    queueTimer(() => {
      game.phase = "countdown";
      game.countdown = 3.4;
      setFlow("Match Start", "Get Ready", "Round begins in", "3");
    }, 2200);
  }

  async function startMatchFlow(mode = "tdm", options = {}) {
    if (game.phase !== "menu") return;
    await initAudio();
    clearMatchFlowTimers();
    game.currentMode = mode === "bomb" ? "bomb" : "tdm";
    game.selectedMapId = window.FusebreakMaps?.selectedId?.() || game.selectedMapId;
    game.roomContext = options.room || null;
    game.customRules = options.rules || null;
    if (options.matchType && game.roomContext) game.roomContext.matchType = options.matchType;
    game.matchId = options.matchId || `match-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    game.matchHistorySaved = false;
    game.scores = { attackers: 0, defenders: 0 };
    game.matchOver = false;
    if (mode === "custom" && ui.menuNote) ui.menuNote.textContent = "Custom Room is local-only for now, launching a generated arena room.";
    makeMap();
    game.phase = "queue";
    game.running = false;
    ui.mainMenu.classList.add("hidden");
    window.dispatchEvent(new CustomEvent("fusebreak:match-start"));
    const modeLabel = modeRules().label;
    setFlow("Queue", "Searching", `Finding a local ${modeLabel} match.`);
    scheduleMatchLoad();
  }

  function startOnlineMatch(payload = {}) {
    if (game.phase !== "queue") return;
    clearMatchFlowTimers();
    game.matchId = payload.matchId || `online-${Date.now().toString(36)}`;
    if (payload.mapId && window.FusebreakMaps) {
      window.FusebreakMaps.setSelected(payload.mapId);
      game.selectedMapId = payload.mapId;
      makeMap();
    }
    if (payload.teamSize) {
      game.customRules = { ...(game.customRules || {}), teamSize: payload.teamSize };
    }
    scheduleMatchLoad();
  }

  function updateCountdown(dt) {
    game.countdown -= dt;
    ui.flowCountdown.textContent = String(Math.max(1, Math.ceil(game.countdown)));
    if (game.countdown <= 0) startRound();
  }

  function spawnSquad(team, count, offsetWide) {
    const spawn = TEAM[team].spawn;
    const weaponCycle = ["rifle", "pistol", "sniper", "rifle", "rifle"];
    const slots = [
      { x: 0, y: -120 }, { x: 0, y: 120 }, { x: team === "attackers" ? -54 : 54, y: -56 },
      { x: team === "attackers" ? -54 : 54, y: 56 }, { x: team === "attackers" ? 72 : -72, y: 0 }
    ];
    for (let i = 0; i < count; i++) {
      const slot = slots[i % slots.length];
      const bot = makePlayer(
        team,
        spawn.x + slot.x + (offsetWide ? 0 : 22),
        spawn.y + slot.y,
        weaponCycle[i % weaponCycle.length]
      );
      bot.name = `${team === "attackers" ? "Red" : "Blue"} ${i + 1}`;
      game.entities.push(bot);
    }
  }

  function resize() {
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const rectBox = canvas.getBoundingClientRect();
    canvas.width = Math.floor(rectBox.width * dpr);
    canvas.height = Math.floor(rectBox.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.logicalWidth = rectBox.width;
    canvas.logicalHeight = rectBox.height;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function listenerPosition() {
    if (game.player && game.player.alive) return game.player;
    return currentSpectatorTarget() || game.player || { x: WORLD.width / 2, y: WORLD.height / 2 };
  }

  function updateAudioControls() {
    audio.volume = clamp(Number.isFinite(audio.volume) ? audio.volume : 0.65, 0, 1);
    if (audio.master) audio.master.gain.value = audio.muted ? 0 : audio.volume;
    if (ui.soundToggle) {
      ui.soundToggle.textContent = audio.muted ? "Off" : "On";
      ui.soundToggle.setAttribute("aria-pressed", String(audio.muted));
    }
    if (ui.settingsMasterVolume && Number(ui.settingsMasterVolume.value) !== audio.volume) {
      ui.settingsMasterVolume.value = audio.volume.toFixed(2);
    }
    localStorage.setItem("fusebreakMuted", String(audio.muted));
    localStorage.setItem("fusebreakVolume", String(audio.volume));
  }

  async function initAudio() {
    if (!audio.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      audio.ctx = new AudioContext();
      audio.master = audio.ctx.createGain();
      audio.master.connect(audio.ctx.destination);
      updateAudioControls();
    }
    if (audio.ctx.state === "suspended") await audio.ctx.resume().catch(() => {});
    audio.unlocked = true;
    preloadSounds();
  }

  async function preloadSounds() {
    if (!audio.ctx || audio.loading) return;
    audio.loading = true;
    const entries = Object.entries(SOUND_FILES);
    await Promise.all(entries.map(async ([name, path]) => {
      try {
        const response = await fetch(path);
        if (!response.ok) throw new Error("missing sound");
        const data = await response.arrayBuffer();
        audio.buffers[name] = await audio.ctx.decodeAudioData(data);
      } catch {
        audio.buffers[name] = null;
      }
    }));
  }

  function positionalGain(x, y) {
    if (typeof x !== "number" || typeof y !== "number") return 1;
    const listener = listenerPosition();
    const distance = Math.hypot(x - listener.x, y - listener.y);
    return clamp(1 - distance / 820, 0.08, 1);
  }

  function playFallbackTone(name, gainValue, rate = 1) {
    if (!audio.ctx || !audio.master) return;
    const tone = FALLBACK_TONES[name] || FALLBACK_TONES.hit_wall;
    const now = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = tone.type;
    osc.frequency.setValueAtTime(tone.frequency * rate, now);
    if (name === "round_win") osc.frequency.exponentialRampToValueAtTime(tone.frequency * 1.45, now + tone.duration);
    if (name === "reload") osc.frequency.exponentialRampToValueAtTime(tone.frequency * 0.72, now + tone.duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.duration);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(now);
    osc.stop(now + tone.duration + 0.03);
  }

  function playSound(name, options = {}) {
    if (!audio.unlocked || audio.muted || !audio.ctx || !audio.master) return;
    const volume = (options.volume ?? SOUND_GAIN[name] ?? 0.15) * positionalGain(options.x, options.y);
    if (volume <= 0.002) return;
    const buffer = audio.buffers[name];
    if (buffer) {
      const source = audio.ctx.createBufferSource();
      const gain = audio.ctx.createGain();
      source.buffer = buffer;
      source.playbackRate.value = options.rate || randomRange(0.96, 1.04);
      gain.gain.value = volume;
      source.connect(gain);
      gain.connect(audio.master);
      source.start();
      return;
    }
    playFallbackTone(name, volume, options.rate || randomRange(0.95, 1.05));
  }

  function updateFootsteps(entity, dt, moving) {
    if (!entity.alive) return;
    if (!moving) {
      entity.stepTimer = Math.min(entity.stepTimer || 0, 0.08);
      return;
    }
    entity.stepTimer = (entity.stepTimer || 0) - dt;
    if (entity.stepTimer > 0) return;
    entity.footstepIndex = entity.footstepIndex === 1 ? 2 : 1;
    playSound(`footstep${entity.footstepIndex}`, { x: entity.x, y: entity.y, volume: 0.12, rate: randomRange(0.9, 1.1) });
    entity.stepTimer = randomRange(0.25, 0.4);
  }

  function circleRectCollides(cx, cy, r, box) {
    const nx = clamp(cx, box.x, box.x + box.w);
    const ny = clamp(cy, box.y, box.y + box.h);
    return Math.hypot(cx - nx, cy - ny) < r;
  }

  function isCoverProp(prop) {
    return ["crate", "barrel", "machine", "machineWindow", "machineFortified", "pipe", "screen", "container"].includes(prop.type);
  }

  function solidBoxes() {
    return game.walls.concat(game.props.filter(isCoverProp));
  }

  function collidesWithSolid(x, y, radius) {
    return solidBoxes().some((box) => circleRectCollides(x, y, radius, box));
  }

  function moveEntity(entity, dx, dy) {
    const beforeX = entity.x;
    const beforeY = entity.y;
    if (!collidesWithSolid(entity.x + dx, entity.y, entity.radius)) entity.x += dx;
    if (!collidesWithSolid(entity.x, entity.y + dy, entity.radius)) entity.y += dy;
    return Math.hypot(entity.x - beforeX, entity.y - beforeY) > 0.2;
  }

  function hasLineOfSight(from, to) {
    const steps = Math.ceil(dist(from, to) / 28);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      if (solidBoxes().some((wall) => x >= wall.x && x <= wall.x + wall.w && y >= wall.y && y <= wall.y + wall.h)) return false;
    }
    return true;
  }

  function shoot(entity, extraSpread = 0) {
    const weapon = WEAPONS[entity.weaponKey];
    if (!entity.alive || entity.reloadTime > 0 || entity.fireCooldown > 0 || entity.ammo <= 0) {
      if (entity.isHuman && entity.ammo <= 0) reload(entity);
      return;
    }
    entity.fireCooldown = weapon.rate;
    entity.ammo -= 1;

    const spread = (Math.random() - 0.5) * (weapon.spread + extraSpread);
    const angle = entity.angle + spread;
    const muzzleX = entity.x + Math.cos(angle) * (entity.radius + weapon.length);
    const muzzleY = entity.y + Math.sin(angle) * (entity.radius + weapon.length);
    game.bullets.push({
      x: muzzleX,
      y: muzzleY,
      px: muzzleX,
      py: muzzleY,
      vx: Math.cos(angle) * weapon.speed,
      vy: Math.sin(angle) * weapon.speed,
      life: 1.25,
      team: entity.team,
      owner: entity.id,
      damage: weapon.damage
    });
    burst(muzzleX, muzzleY, "#ffe0a1", 3);
    playSound(entity.weaponKey, { x: entity.x, y: entity.y });
  }

  function reload(entity) {
    const weapon = WEAPONS[entity.weaponKey];
    if (entity.reloadTime > 0 || entity.ammo === weapon.mag || entity.reserve <= 0) return;
    entity.reloadTime = weapon.reload;
    playSound("reload", { x: entity.x, y: entity.y });
  }

  function finishReload(entity) {
    const weapon = WEAPONS[entity.weaponKey];
    const need = weapon.mag - entity.ammo;
    const take = Math.min(need, entity.reserve);
    entity.ammo += take;
    entity.reserve -= take;
  }

  function damageEntity(target, damage, attacker = null) {
    target.health = Math.max(0, target.health - damage);
    burst(target.x, target.y, TEAM[target.team].color, 6);
    playSound("player_hit", { x: target.x, y: target.y });
    if (target.health <= 0 && target.alive) {
      target.alive = false;
      target.deaths = (target.deaths || 0) + 1;
      if (attacker && attacker !== target) attacker.kills = (attacker.kills || 0) + 1;
      playSound("death", { x: target.x, y: target.y });
      if (target.hasBomb) dropBomb(target);
      if (target.isHuman) {
        mouse.down = false;
        selectSpectatorTarget(0);
      }
      burst(target.x, target.y, "#e9edef", 12);
    }
  }

  function dropBomb(entity) {
    entity.hasBomb = false;
    game.bomb.state = "dropped";
    game.bomb.carrierId = null;
    game.bomb.x = entity.x;
    game.bomb.y = entity.y;
    game.bomb.site = null;
    game.bomb.action = 0;
  }

  function plantBomb(entity, site) {
    entity.hasBomb = false;
    game.bomb.state = "planted";
    game.bomb.carrierId = null;
    game.bomb.x = site.x;
    game.bomb.y = site.y;
    game.bomb.site = site.id;
    game.bomb.timer = 42;
    game.bomb.action = 0;
    burst(site.x, site.y, "#f3b548", 22);
  }

  function pickupBomb(entity) {
    if (!game.bomb || game.bomb.state === "inactive") return;
    if (entity.team !== "attackers" || entity.hasBomb || game.bomb.state !== "dropped") return;
    if (Math.hypot(entity.x - game.bomb.x, entity.y - game.bomb.y) < 46) {
      entity.hasBomb = true;
      game.bomb.state = "carried";
      game.bomb.carrierId = entity.id;
      game.bomb.action = 0;
    }
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = 30 + Math.random() * 130;
      game.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.25 + Math.random() * 0.45, color });
    }
  }

  function update(dt) {
    game.menuTime += dt;
    if (game.phase === "paused") {
      updateCamera();
      return;
    }
    if (game.phase === "menu" || game.phase === "queue") {
      updateMenuCamera(dt);
      return;
    }
    if (game.phase === "countdown") {
      updateMenuCamera(dt);
      updateCountdown(dt);
      return;
    }
    if (game.phase !== "live" && game.phase !== "roundOver") return;

    if (game.phase === "roundOver") {
      game.roundEndDelay -= dt;
      if (game.matchOver) {
        ui.roundReason.textContent = `${game.roundEndReason} Returning to lobby in ${Math.max(1, Math.ceil(game.roundEndDelay))}.`;
        if (game.roundEndDelay <= 0) returnToLobby();
      } else {
        ui.roundReason.textContent = `${game.roundEndReason} Next round in ${Math.max(1, Math.ceil(game.roundEndDelay))}.`;
        if (game.roundEndDelay <= 0) startRound();
      }
      return;
    }

    game.roundTime -= dt;
    if (game.roundTime <= 0 && game.bomb.state !== "planted") {
      endRound("defenders", "Round timer expired.");
    }

    updatePlayer(dt);
    for (const entity of game.entities) {
      if (!entity.alive) continue;
      updateWeaponTimers(entity, dt);
      if (!entity.isHuman) updateBot(entity, dt);
      pickupBomb(entity);
    }
    updateBullets(dt);
    updateBomb(dt);
    updateParticles(dt);
    checkWinConditions();
    updateCamera();
    updateHud();
  }

  function updateMenuCamera() {
    const w = canvas.logicalWidth || window.innerWidth;
    const h = canvas.logicalHeight || window.innerHeight;
    const orbitX = WORLD.width / 2 + Math.cos(game.menuTime * 0.18) * 120;
    const orbitY = WORLD.height / 2 + Math.sin(game.menuTime * 0.22) * 78;
    camera.targetX = clamp(orbitX - w / 2, 0, Math.max(0, WORLD.width - w));
    camera.targetY = clamp(orbitY - h / 2, 0, Math.max(0, WORLD.height - h));
    camera.x += (camera.targetX - camera.x) * 0.025;
    camera.y += (camera.targetY - camera.y) * 0.025;
  }

  function updatePlayer(dt) {
    const player = game.player;
    if (!player || !player.alive) return;

    let mx = 0;
    let my = 0;
    if (keys.has("KeyW")) my -= 1;
    if (keys.has("KeyS")) my += 1;
    if (keys.has("KeyA")) mx -= 1;
    if (keys.has("KeyD")) mx += 1;
    const len = Math.hypot(mx, my) || 1;
    const speed = keys.has("ShiftLeft") ? 175 : 235;
    const wantsMove = mx !== 0 || my !== 0;
    const moved = wantsMove && moveEntity(player, (mx / len) * speed * dt, (my / len) * speed * dt);
    updateFootsteps(player, dt, moved);
    player.angle = Math.atan2(mouse.worldY - player.y, mouse.worldX - player.x);
    if (mouse.down) shoot(player);
    handleInteraction(player, dt, keys.has("KeyE"));
  }

  function updateWeaponTimers(entity, dt) {
    entity.fireCooldown = Math.max(0, entity.fireCooldown - dt);
    if (entity.reloadTime > 0) {
      entity.reloadTime -= dt;
      if (entity.reloadTime <= 0) finishReload(entity);
    }
  }

  function updateBot(bot, dt) {
    const difficulty = BOT_DIFFICULTY[game.botDifficulty] || BOT_DIFFICULTY.easy;
    bot.botThink -= dt;
    bot.burstPause = Math.max(0, bot.burstPause - dt);
    const enemies = game.entities.filter((unit) => unit.alive && unit.team !== bot.team);
    const visible = enemies
      .filter((enemy) => dist(bot, enemy) < difficulty.visionRange && hasLineOfSight(bot, enemy))
      .sort((a, b) => dist(bot, a) - dist(bot, b))[0];

    if (visible) {
      if (bot.targetId !== visible.id) {
        bot.targetId = visible.id;
        bot.reactionTime = randomRange(difficulty.reactionMin, difficulty.reactionMax);
        bot.burstShots = 0;
        bot.burstPause = randomRange(difficulty.burstPauseMin, difficulty.burstPauseMax);
      }

      bot.lastSeen = { x: visible.x, y: visible.y };
      bot.reactionTime = Math.max(0, bot.reactionTime - dt);
      const aimJitter = (Math.random() - 0.5) * difficulty.aimError;
      bot.angle = Math.atan2(visible.y - bot.y, visible.x - bot.x) + aimJitter;

      const aimingMove = dist(bot, visible) > 210 && moveToward(bot, visible, difficulty.aimMoveSpeed * dt);
      updateFootsteps(bot, dt, aimingMove);
      if (bot.reactionTime <= 0 && bot.burstPause <= 0) {
        if (bot.burstShots <= 0) bot.burstShots = Math.floor(randomRange(difficulty.burstMin, difficulty.burstMax + 1));
        if (bot.fireCooldown <= 0 && bot.burstShots > 0) {
          shoot(bot, difficulty.aimError);
          bot.burstShots -= 1;
          if (bot.burstShots <= 0) bot.burstPause = randomRange(difficulty.burstPauseMin, difficulty.burstPauseMax);
        }
      }
      return;
    }

    bot.targetId = null;
    bot.reactionTime = randomRange(difficulty.reactionMin, difficulty.reactionMax);
    bot.burstShots = 0;
    if (bot.botThink <= 0 || !bot.botGoal || Math.hypot(bot.x - bot.botGoal.x, bot.y - bot.botGoal.y) < 70) {
      bot.botThink = 0.6 + Math.random() * 0.8;
      bot.botGoal = chooseBotGoal(bot);
    }
    const roamingMove = moveToward(bot, bot.botGoal, 115 * dt);
    updateFootsteps(bot, dt, roamingMove);
    bot.angle = Math.atan2(bot.botGoal.y - bot.y, bot.botGoal.x - bot.x);
    handleInteraction(bot, dt, true);
    if (bot.ammo <= 0) reload(bot);
  }

  function chooseBotGoal(bot) {
    const sideBias = bot.team === "attackers" ? -1 : 1;
    const lanes = [
      { x: 750 + sideBias * 90, y: 190 },
      { x: 750 + sideBias * 120, y: Math.random() < 0.5 ? 342 : 558 },
      { x: 750 + sideBias * 90, y: 715 },
      { x: 750, y: Math.random() < 0.5 ? 342 : 558 },
      { x: 610 + Math.random() * 280, y: Math.random() < 0.5 ? 330 : 570 }
    ];
    return lanes[Math.floor(Math.random() * lanes.length)];
  }

  function moveToward(entity, goal, amount) {
    const angle = Math.atan2(goal.y - entity.y, goal.x - entity.x);
    let dx = Math.cos(angle) * amount;
    let dy = Math.sin(angle) * amount;
    if (collidesWithSolid(entity.x + dx, entity.y + dy, entity.radius)) {
      const turn = angle + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
      dx = Math.cos(turn) * amount * 0.75;
      dy = Math.sin(turn) * amount * 0.75;
    }
    return moveEntity(entity, dx, dy);
  }

  function handleInteraction(entity, dt, wantsInteract) {
    if (!game.bomb || game.bomb.state === "inactive") return;
    if (!wantsInteract || !entity.alive) {
      if (entity.isHuman) game.bomb.action = Math.max(0, game.bomb.action - dt * 1.2);
      return;
    }

    if (entity.team === "attackers" && entity.hasBomb) {
      const site = game.sites.find((spot) => Math.hypot(entity.x - spot.x, entity.y - spot.y) <= spot.r);
      if (site) {
        game.bomb.action += dt;
        if (game.bomb.action >= 3.0) plantBomb(entity, site);
      }
    } else if (entity.team === "defenders" && game.bomb.state === "planted" && Math.hypot(entity.x - game.bomb.x, entity.y - game.bomb.y) < 80) {
      game.bomb.action += dt;
      if (game.bomb.action >= 4.0) {
        burst(game.bomb.x, game.bomb.y, "#57b7d9", 26);
        endRound("defenders", "Bomb defused.");
      }
    } else if (entity.isHuman) {
      game.bomb.action = Math.max(0, game.bomb.action - dt);
    }
  }

  function updateBullets(dt) {
    for (const bullet of game.bullets) {
      bullet.life -= dt;
      bullet.px = bullet.x;
      bullet.py = bullet.y;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;

      if (solidBoxes().some((wall) => bullet.x >= wall.x && bullet.x <= wall.x + wall.w && bullet.y >= wall.y && bullet.y <= wall.y + wall.h)) {
        bullet.life = 0;
        burst(bullet.x, bullet.y, "#c9c1aa", 4);
        playSound("hit_wall", { x: bullet.x, y: bullet.y });
        continue;
      }

      for (const entity of game.entities) {
        if (!entity.alive || entity.team === bullet.team || entity.id === bullet.owner) continue;
        if (Math.hypot(entity.x - bullet.x, entity.y - bullet.y) < entity.radius + 4) {
          damageEntity(entity, bullet.damage, game.entities.find((unit) => unit.id === bullet.owner));
          bullet.life = 0;
          break;
        }
      }
    }
    game.bullets = game.bullets.filter((bullet) => bullet.life > 0);
  }

  function updateBomb(dt) {
    if (!game.bomb || game.bomb.state === "inactive") return;
    if (game.bomb.state === "carried") {
      const carrier = game.entities.find((unit) => unit.id === game.bomb.carrierId && unit.alive);
      if (carrier) {
        game.bomb.x = carrier.x;
        game.bomb.y = carrier.y;
      }
    }

    if (game.bomb.state === "planted") {
      game.bomb.timer -= dt;
      if (game.bomb.timer <= 0) {
        burst(game.bomb.x, game.bomb.y, "#f3b548", 70);
        endRound("attackers", "Bomb exploded.");
      }
    }
  }

  function updateParticles(dt) {
    for (const p of game.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.88;
      p.vy *= 0.88;
    }
    game.particles = game.particles.filter((p) => p.life > 0);
  }

  function checkWinConditions() {
    if (game.phase !== "live") return;
    if (game.roomContext?.botFill === false && !game.entities.some((unit) => !unit.isHuman)) return;
    const aliveAttackers = game.entities.some((unit) => unit.alive && unit.team === "attackers");
    const aliveDefenders = game.entities.some((unit) => unit.alive && unit.team === "defenders");
    if (!aliveDefenders) endRound("attackers", "Defenders eliminated.");
    if (!aliveAttackers && game.bomb.state !== "planted") endRound("defenders", "Attackers eliminated.");
  }

  function endRound(winner, reason) {
    if (game.phase !== "live") return;
    game.phase = "roundOver";
    game.scores[winner] += 1;
    const rules = modeRules();
    game.matchOver = game.scores[winner] >= rules.targetScore;
    game.roundEndDelay = game.matchOver ? 4.5 : 3.2;
    game.roundEndReason = game.matchOver
      ? `${TEAM[winner].name} reached ${rules.targetScore} round wins.`
      : reason;
    ui.roundTitle.textContent = game.matchOver ? `${TEAM[winner].name} Match Win` : `${TEAM[winner].name} Win`;
    ui.roundReason.textContent = game.matchOver
      ? `${game.roundEndReason} Returning to lobby in 5.`
      : `${reason} Next round in 4.`;
    ui.roundBanner.classList.remove("hidden");
    if (game.matchOver) saveMatchHistory(winner, reason);
    playSound("round_win");
  }

  function saveMatchHistory(winner, reason) {
    if (game.matchHistorySaved) return;
    game.matchHistorySaved = true;
    const player = game.player;
    const won = Boolean(player && player.team === winner);
    const xpEarned = won ? 120 : 60;
    const match = {
      id: game.matchId || `match-${Date.now().toString(36)}`,
      playedAt: new Date().toISOString(),
      mode: modeRules().label,
      mapName: game.currentMap?.name || "Unknown",
      result: won ? "Win" : "Loss",
      winner,
      finalScore: `${game.scores.attackers}-${game.scores.defenders}`,
      kills: player?.kills || 0,
      assists: player?.assists || 0,
      deaths: player?.deaths || 0,
      xpEarned,
      mmrDelta: game.currentMode === "tdm" ? 0 : (won ? 12 : -8),
      clanWar: Boolean(game.roomContext?.clanWar),
      clanScore: game.roomContext?.clanWar ? `${game.roomContext.redClan || "RED"} ${game.scores.attackers} - ${game.scores.defenders} ${game.roomContext.blueClan || "BLUE"}` : "",
      reason
    };
    console.log("Match history saved", match);
    window.dispatchEvent(new CustomEvent("fusebreak:match-complete", { detail: { match } }));
  }

  function aliveTeammates() {
    if (!game.player) return [];
    return game.entities.filter((unit) => unit.alive && unit.team === game.player.team && !unit.isHuman);
  }

  function currentSpectatorTarget() {
    const mates = aliveTeammates();
    if (!mates.length) return null;
    game.spectatorIndex = ((game.spectatorIndex % mates.length) + mates.length) % mates.length;
    return mates[game.spectatorIndex];
  }

  function selectSpectatorTarget(direction = 1) {
    const mates = aliveTeammates();
    if (!mates.length) return null;
    game.spectatorIndex = ((game.spectatorIndex + direction) % mates.length + mates.length) % mates.length;
    return mates[game.spectatorIndex];
  }

  function updateCamera() {
    const w = canvas.logicalWidth || window.innerWidth;
    const h = canvas.logicalHeight || window.innerHeight;
    const target = game.player && !game.player.alive ? (currentSpectatorTarget() || game.player) : (game.player || { x: WORLD.width / 2, y: WORLD.height / 2 });
    camera.targetX = clamp(target.x - w / 2, 0, Math.max(0, WORLD.width - w));
    camera.targetY = clamp(target.y - h / 2, 0, Math.max(0, WORLD.height - h));
    const smooth = game.player && !game.player.alive ? 0.09 : 0.16;
    camera.x += (camera.targetX - camera.x) * smooth;
    camera.y += (camera.targetY - camera.y) * smooth;
    mouse.worldX = mouse.x + camera.x;
    mouse.worldY = mouse.y + camera.y;
  }

  function render() {
    const w = canvas.logicalWidth || window.innerWidth;
    const h = canvas.logicalHeight || window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    drawWorld();
    drawZones();
    drawSites();
    drawMapLabels();
    drawProps();
    drawBomb();
    drawBullets();
    drawEntities();
    drawParticles();
    ctx.restore();
    drawFogOverlay(w, h);
    drawVignette(w, h);
    drawMinimap();
    drawFpsCounter();
    drawSpectatorOverlay(w, h);
  }

  function drawWorld() {
    const floor = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
    floor.addColorStop(0, "#252a2d");
    floor.addColorStop(0.5, "#303538");
    floor.addColorStop(1, "#24292c");
    ctx.fillStyle = floor;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);

    ctx.strokeStyle = "rgba(255,255,255,0.035)";
    ctx.lineWidth = 1;
    for (let x = 0; x < WORLD.width; x += 100) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD.height);
      ctx.stroke();
    }
    for (let y = 0; y < WORLD.height; y += 100) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD.width, y);
      ctx.stroke();
    }

    drawFloorDetails();
    for (const wall of game.walls) {
      drawIndustrialWall(wall);
    }
  }

  function drawFloorDetails() {
    for (const detail of game.floorDetails) {
      if (detail.type === "pipe") {
        drawPipe(detail);
      } else if (detail.type === "warning") {
        drawWarning(detail);
      } else if (detail.type === "redAccent") {
        drawBlueprintDeck(detail, "rgba(231,101,88,0.08)", "rgba(231,101,88,0.26)", false);
      } else if (detail.type === "blueAccent") {
        drawBlueprintDeck(detail, "rgba(87,183,217,0.08)", "rgba(87,183,217,0.26)", false);
      } else if (detail.type === "spawnAccent") {
        drawBlueprintDeck(detail, "rgba(124,196,79,0.08)", "rgba(124,196,79,0.24)", false);
      } else if (detail.type === "catwalk") {
        drawBlueprintDeck(detail, "rgba(60,68,72,0.55)", "rgba(155,166,170,0.34)");
      } else {
        drawBlueprintDeck(detail, "rgba(68,75,78,0.42)", "rgba(170,181,181,0.28)");
      }
    }
  }

  function drawIndustrialWall(wall) {
    if (wall.type === "void") {
      ctx.fillStyle = "#030405";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#a5aaad";
      ctx.lineWidth = 8;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x + 8, wall.y + 8, Math.max(0, wall.w - 16), Math.max(0, wall.h - 16));
      return;
    }

    ctx.fillStyle = "#646d70";
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.fillStyle = "#c7cdcf";
    if (wall.w >= wall.h) {
      ctx.fillRect(wall.x, wall.y, wall.w, Math.min(8, wall.h));
      ctx.fillRect(wall.x, wall.y + wall.h - Math.min(8, wall.h), wall.w, Math.min(8, wall.h));
    } else {
      ctx.fillRect(wall.x, wall.y, Math.min(8, wall.w), wall.h);
      ctx.fillRect(wall.x + wall.w - Math.min(8, wall.w), wall.y, Math.min(8, wall.w), wall.h);
    }
    ctx.strokeStyle = "#e0e4e5";
    ctx.lineWidth = 4;
    ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
  }

  function drawBlueprintDeck(area, fill, stroke, grid = true) {
    ctx.fillStyle = fill;
    ctx.fillRect(area.x, area.y, area.w, area.h);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 3;
    ctx.strokeRect(area.x, area.y, area.w, area.h);
    if (!grid) return;
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 2;
    const step = 64;
    for (let x = area.x + step; x < area.x + area.w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, area.y);
      ctx.lineTo(x, area.y + area.h);
      ctx.stroke();
    }
    for (let y = area.y + step; y < area.y + area.h; y += step) {
      ctx.beginPath();
      ctx.moveTo(area.x, y);
      ctx.lineTo(area.x + area.w, y);
      ctx.stroke();
    }
  }

  function drawSites() {
    for (const site of game.sites) {
      ctx.save();
      ctx.translate(site.x, site.y);
      ctx.fillStyle = site.id === "A" ? "rgba(231, 101, 88, 0.16)" : "rgba(87, 183, 217, 0.15)";
      ctx.strokeStyle = site.id === "A" ? "rgba(231, 101, 88, 0.78)" : "rgba(87, 183, 217, 0.78)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, site.r, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#eef2f1";
      ctx.font = "900 68px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.globalAlpha = 0.72;
      ctx.fillText(site.id, 0, 0);
      ctx.restore();
    }
  }

  function drawZones() {
    for (const zone of game.zones) {
      ctx.save();
      ctx.fillStyle = zone.color;
      ctx.strokeStyle = zone.border;
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 12]);
      ctx.beginPath();
      ctx.roundRect(zone.x, zone.y, zone.w, zone.h, 18);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = zone.border;
      ctx.globalAlpha = 0.95;
      ctx.font = zone.label.length <= 1 ? "900 96px system-ui" : "900 36px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(zone.label, zone.x + zone.w / 2, zone.y + zone.h / 2);
      ctx.restore();
    }
  }

  function drawMapLabels() {
    ctx.save();
    ctx.font = "900 34px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.fillStyle = "rgba(245,247,246,0.72)";
    for (const label of game.labels) {
      ctx.strokeText(label.text, label.x, label.y);
      ctx.fillText(label.text, label.x, label.y);
    }
    ctx.restore();
  }

  function drawProps() {
    for (const prop of game.props) {
      if (prop.type === "container") drawContainer(prop);
      else if (prop.type === "barrel") drawBarrel(prop);
      else if (prop.type === "conveyor") drawConveyor(prop);
      else if (prop.type === "machine") drawMachine(prop);
      else if (prop.type === "machineWindow" || prop.type === "machineFortified") drawMachine(prop);
      else if (prop.type === "pipe") drawPipe(prop);
      else if (prop.type === "warning") drawWarning(prop);
      else if (prop.type === "screen") drawScreen(prop);
      else if (prop.type === "cog") drawMachineryCircle(prop);
      else drawCrate(prop);
    }
  }

  function drawCrate(prop) {
    ctx.fillStyle = "#806545";
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.strokeStyle = "#b89562";
    ctx.lineWidth = 4;
    ctx.strokeRect(prop.x + 3, prop.y + 3, prop.w - 6, prop.h - 6);
    ctx.strokeStyle = "#3f2d1e";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(prop.x + 10, prop.y + 10);
    ctx.lineTo(prop.x + prop.w - 10, prop.y + prop.h - 10);
    ctx.moveTo(prop.x + prop.w - 10, prop.y + 10);
    ctx.lineTo(prop.x + 10, prop.y + prop.h - 10);
    ctx.stroke();
  }

  function drawContainer(prop) {
    ctx.fillStyle = "#465057";
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(prop.x + 8, prop.y + 7, prop.w - 16, 6);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(prop.x + 8, prop.y + prop.h - 12, prop.w - 16, 5);
    ctx.strokeStyle = "#aeb8bd";
    ctx.lineWidth = 4;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    ctx.strokeStyle = "rgba(12,16,18,0.38)";
    ctx.lineWidth = 2;
    for (let x = prop.x + 36; x < prop.x + prop.w; x += 36) {
      ctx.beginPath();
      ctx.moveTo(x, prop.y + 8);
      ctx.lineTo(x, prop.y + prop.h - 8);
      ctx.stroke();
    }
  }

  function drawBarrel(prop) {
    ctx.fillStyle = "#596164";
    ctx.beginPath();
    ctx.ellipse(prop.x + prop.w / 2, prop.y + prop.h / 2, prop.w / 2, prop.h / 2, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#b9c0c1";
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(prop.x + prop.w * 0.25, prop.y + prop.h * 0.35);
    ctx.lineTo(prop.x + prop.w * 0.75, prop.y + prop.h * 0.35);
    ctx.moveTo(prop.x + prop.w * 0.25, prop.y + prop.h * 0.65);
    ctx.lineTo(prop.x + prop.w * 0.75, prop.y + prop.h * 0.65);
    ctx.stroke();
  }

  function drawConveyor(prop) {
    ctx.fillStyle = "#202528";
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.strokeStyle = "#8e979b";
    ctx.lineWidth = 5;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
    ctx.strokeStyle = "#d2a342";
    for (let x = prop.x + 18; x < prop.x + prop.w; x += 34) {
      ctx.beginPath();
      ctx.moveTo(x, prop.y + 8);
      ctx.lineTo(x - 20, prop.y + prop.h - 8);
      ctx.stroke();
    }
  }

  function drawMachine(prop) {
    ctx.fillStyle = "#3a4245";
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = "#22272a";
    ctx.fillRect(prop.x + 12, prop.y + 12, prop.w - 24, prop.h - 24);
    ctx.fillStyle = "#7ca65f";
    ctx.fillRect(prop.x + prop.w - 42, prop.y + 16, 18, 18);
    ctx.strokeStyle = "#9fa9ac";
    ctx.lineWidth = 4;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
  }

  function drawPipe(prop) {
    ctx.fillStyle = "#758083";
    ctx.fillRect(prop.x, prop.y + prop.h * 0.34, prop.w, prop.h * 0.32);
    ctx.fillStyle = "#323b40";
    ctx.fillRect(prop.x + 8, prop.y + prop.h * 0.42, prop.w - 16, prop.h * 0.16);
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = 4;
    ctx.strokeRect(prop.x, prop.y + prop.h * 0.34, prop.w, prop.h * 0.32);
  }

  function drawWarning(prop) {
    ctx.fillStyle = "#d99b38";
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.strokeStyle = "#2a241d";
    ctx.lineWidth = 5;
    for (let x = prop.x - prop.h; x < prop.x + prop.w; x += prop.h * 0.8) {
      ctx.beginPath();
      ctx.moveTo(x, prop.y + prop.h);
      ctx.lineTo(x + prop.h, prop.y);
      ctx.stroke();
    }
  }

  function drawScreen(prop) {
    ctx.fillStyle = "#171b1e";
    ctx.fillRect(prop.x, prop.y, prop.w, prop.h);
    ctx.fillStyle = "#4a8aa7";
    ctx.fillRect(prop.x + 10, prop.y + 10, prop.w - 20, prop.h - 20);
    ctx.strokeStyle = "#c4cbce";
    ctx.lineWidth = 4;
    ctx.strokeRect(prop.x, prop.y, prop.w, prop.h);
  }

  function drawMachineryCircle(prop) {
    const cx = prop.x + prop.w / 2;
    const cy = prop.y + prop.h / 2;
    ctx.fillStyle = "#4a5154";
    ctx.beginPath();
    ctx.arc(cx, cy, Math.min(prop.w, prop.h) * 0.45, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = "#aeb5b8";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = "#202528";
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a) * prop.w * 0.36, cy + Math.sin(a) * prop.h * 0.36);
      ctx.stroke();
    }
  }

  function drawBomb() {
    if (!game.bomb || game.bomb.state === "carried") return;
    ctx.save();
    ctx.translate(game.bomb.x, game.bomb.y);
    ctx.fillStyle = game.bomb.state === "planted" ? "#f3b548" : "#e76558";
    ctx.beginPath();
    ctx.roundRect(-18, -12, 36, 24, 5);
    ctx.fill();
    ctx.strokeStyle = "#1b1510";
    ctx.lineWidth = 3;
    ctx.stroke();
    if (game.bomb.state === "planted") {
      ctx.strokeStyle = "rgba(243,181,72,0.5)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 48 + Math.sin(performance.now() / 110) * 8, 0, TAU);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEntities() {
    const source = visionSource();
    for (const entity of game.entities) {
      if (!entity.alive) continue;
      if (game.fogEnabled && source && entity.team !== source.team && !canSeeEntity(source, entity)) continue;
      ctx.save();
      ctx.translate(entity.x, entity.y);
      ctx.rotate(entity.angle);
      ctx.fillStyle = TEAM[entity.team].color;
      ctx.beginPath();
      ctx.arc(0, 0, entity.radius, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#171b1f";
      ctx.fillStyle = skinWeaponColor(game.equippedWeaponSkin);
      ctx.fillRect(8, -5, WEAPONS[entity.weaponKey].length, 10);
      ctx.fillStyle = entity.isHuman ? "#ffffff" : "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.arc(8, 0, 5, 0, TAU);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "rgba(0,0,0,0.48)";
      ctx.fillRect(entity.x - 20, entity.y - 32, 40, 5);
      ctx.fillStyle = entity.health > 45 ? "#75d27b" : "#e76558";
      ctx.fillRect(entity.x - 20, entity.y - 32, 40 * (entity.health / entity.maxHealth), 5);
      if (entity.hasBomb) {
        ctx.fillStyle = "#f3b548";
        ctx.beginPath();
        ctx.arc(entity.x, entity.y - 44, 6, 0, TAU);
        ctx.fill();
      }
      drawNameplate(entity);
    }
  }

  function drawNameplate(entity) {
    const text = entity.displayName || entity.name;
    ctx.save();
    ctx.font = "700 12px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = Math.min(128, ctx.measureText(text).width + 14);
    const y = entity.y - 52;
    ctx.fillStyle = "rgba(5,7,9,0.58)";
    ctx.beginPath();
    ctx.roundRect(entity.x - width / 2, y - 9, width, 18, 5);
    ctx.fill();
    ctx.fillStyle = "#eef2f1";
    ctx.fillText(text, entity.x, y);
    ctx.restore();
  }

  function skinWeaponColor(skin) {
    if (skin?.includes("Carbon")) return "#111820";
    if (skin?.includes("Amber")) return "#d69332";
    if (skin?.includes("Slate")) return "#71808a";
    if (skin?.includes("Signal")) return "#57b7d9";
    return "#171b1f";
  }

  function drawBullets() {
    ctx.strokeStyle = "#ffe0a1";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    const source = visionSource();
    for (const bullet of game.bullets) {
      if (game.fogEnabled && source && bullet.team !== source.team) {
        const visibleShot = Math.hypot(source.x - bullet.x, source.y - bullet.y) <= game.visionRadius && hasLineOfSight(source, bullet);
        if (!visibleShot) continue;
      }
      ctx.beginPath();
      ctx.moveTo(bullet.px, bullet.py);
      ctx.lineTo(bullet.x, bullet.y);
      ctx.stroke();
    }
  }

  function drawParticles() {
    for (const p of game.particles) {
      ctx.globalAlpha = clamp(p.life * 2.5, 0, 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }

  function visionSource() {
    if (!game.player) return null;
    if (game.player.alive) return game.player;
    return currentSpectatorTarget() || game.player;
  }

  function canSeeEntity(source, entity) {
    if (!source || !entity) return true;
    if (source.team === entity.team) return true;
    return Math.hypot(source.x - entity.x, source.y - entity.y) <= game.visionRadius && hasLineOfSight(source, entity);
  }

  function rayVisionPoint(source, angle, radius) {
    const step = 12;
    let last = { x: source.x, y: source.y };
    for (let d = step; d <= radius; d += step) {
      const point = { x: source.x + Math.cos(angle) * d, y: source.y + Math.sin(angle) * d };
      if (solidBoxes().some((box) => point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h)) {
        return last;
      }
      last = point;
    }
    return { x: source.x + Math.cos(angle) * radius, y: source.y + Math.sin(angle) * radius };
  }

  function visionPolygon(source, radius) {
    const angles = [];
    const baseRays = 112;
    for (let i = 0; i < baseRays; i++) angles.push((i / baseRays) * TAU);
    for (const box of solidBoxes()) {
      const corners = [
        { x: box.x, y: box.y }, { x: box.x + box.w, y: box.y },
        { x: box.x, y: box.y + box.h }, { x: box.x + box.w, y: box.y + box.h }
      ];
      for (const corner of corners) {
        if (Math.hypot(corner.x - source.x, corner.y - source.y) > radius + 80) continue;
        const a = Math.atan2(corner.y - source.y, corner.x - source.x);
        angles.push(a - 0.012, a, a + 0.012);
      }
    }
    return angles
      .sort((a, b) => a - b)
      .map((angle) => rayVisionPoint(source, angle, radius));
  }

  function drawFogOverlay(w, h) {
    if (!game.fogEnabled || game.phase === "menu") return;
    const source = visionSource();
    if (!source) return;
    const radius = game.visionRadius;

    ctx.save();
    ctx.fillStyle = "rgba(8, 11, 13, 0.18)";
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    const sx = source.x - camera.x;
    const sy = source.y - camera.y;
    const gradient = ctx.createRadialGradient(sx, sy, radius * 0.28, sx, sy, radius);
    gradient.addColorStop(0, "rgba(190, 220, 220, 0.14)");
    gradient.addColorStop(0.58, "rgba(150, 190, 190, 0.08)");
    gradient.addColorStop(1, "rgba(150, 190, 190, 0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, TAU);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.restore();
  }

  function drawVignette(w, h) {
    const gradient = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.72);
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(0,0,0,0.34)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
  }

  function drawFpsCounter() {
    ctx.save();
    ctx.fillStyle = "rgba(9, 12, 15, 0.82)";
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(14, 14, 98, 58, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#d9eece";
    ctx.font = "800 14px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${game.fps || 0} FPS`, 26, 31);
    ctx.fillStyle = game.fogEnabled ? "#b9d7c3" : "#c4c8c8";
    ctx.font = "800 12px system-ui";
    ctx.fillText(`FOG ${game.fogEnabled ? "ON" : "OFF"}`, 26, 60);
    ctx.restore();
  }

  function drawSpectatorOverlay(w, h) {
    if (!game.player || game.player.alive || game.phase !== "live") return;
    const target = currentSpectatorTarget();
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(8, 10, 12, 0.58)";
    ctx.beginPath();
    ctx.roundRect(w / 2 - 190, 18, 380, 76, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.stroke();
    ctx.fillStyle = "#eef2f1";
    ctx.font = "900 20px system-ui";
    ctx.fillText("SPECTATING", w / 2, 44);
    ctx.fillStyle = target ? TEAM[target.team].color : "#aab5b5";
    ctx.font = "800 16px system-ui";
    ctx.fillText(target ? target.name : "No teammates alive", w / 2, 70);
    ctx.fillStyle = "rgba(238,242,241,0.62)";
    ctx.font = "700 12px system-ui";
    ctx.fillText("SPACE switches teammates", w / 2, 106);
    ctx.restore();
  }

  function drawMinimap() {
    const sx = minimap.width / WORLD.width;
    const sy = minimap.height / WORLD.height;
    mtx.clearRect(0, 0, minimap.width, minimap.height);
    mtx.fillStyle = "rgba(20,24,29,0.95)";
    mtx.fillRect(0, 0, minimap.width, minimap.height);
    for (const zone of game.zones) {
      mtx.fillStyle = zone.color.replace("0.22", "0.45").replace("0.23", "0.45");
      mtx.fillRect(zone.x * sx, zone.y * sy, zone.w * sx, zone.h * sy);
    }
    for (const wall of game.walls) {
      mtx.fillStyle = wall.type === "void" ? "#050607" : "#aeb5b8";
      mtx.fillRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
    }
    mtx.fillStyle = "#8a7557";
    for (const prop of game.props.filter(isCoverProp)) mtx.fillRect(prop.x * sx, prop.y * sy, prop.w * sx, prop.h * sy);
    for (const site of game.sites) {
      mtx.fillStyle = site.id === "A" ? "rgba(243,181,72,0.75)" : "rgba(87,183,217,0.75)";
      mtx.beginPath();
      mtx.arc(site.x * sx, site.y * sy, Math.max(4, site.r * sx), 0, TAU);
      mtx.fill();
    }
    for (const entity of game.entities) {
      if (!entity.alive) continue;
      mtx.fillStyle = entity.isHuman ? "#ffffff" : TEAM[entity.team].color;
      mtx.beginPath();
      mtx.arc(entity.x * sx, entity.y * sy, entity.isHuman ? 4 : 3, 0, TAU);
      mtx.fill();
    }
    if (game.bomb && game.bomb.state !== "carried" && game.bomb.state !== "inactive") {
      mtx.fillStyle = "#f3b548";
      mtx.fillRect(game.bomb.x * sx - 2, game.bomb.y * sy - 2, 4, 4);
    }
  }

  function updateHud() {
    const player = game.player;
    ui.atkScore.textContent = game.scores.attackers;
    ui.defScore.textContent = game.scores.defenders;
    ui.roundTimer.textContent = formatTime(game.bomb.state === "planted" ? game.bomb.timer : game.roundTime);
    ui.roundState.textContent = game.bomb.state === "planted" ? `Bomb ${game.bomb.site}` : "Live";
    if (!player) return;
    ui.healthFill.style.width = `${player.health}%`;
    ui.healthFill.style.background = player.health > 45 ? "var(--good)" : "var(--danger)";
    ui.healthText.textContent = Math.ceil(player.health);
    ui.ammoText.textContent = player.reloadTime > 0 ? "Reloading" : `${player.ammo} / ${player.reserve}`;
    ui.weaponText.textContent = WEAPONS[player.weaponKey].label;
    ui.bombText.textContent = bombStatusText(player);
    const maxAction = game.bomb.state === "planted" && player.team === "defenders" ? 4 : 3;
    ui.actionFill.style.width = `${clamp(game.bomb.action / maxAction, 0, 1) * 100}%`;
    ui.actionFill.style.background = player.team === "defenders" ? "var(--defend)" : "var(--attack)";
    if (game.scoreboardVisible) updateScoreboard();
  }

  function updateScoreboard() {
    if (!ui.scoreboardRows) return;
    ui.scoreboardSummary.textContent = `${game.scores.attackers} - ${game.scores.defenders}`;
    ui.scoreboardRows.innerHTML = "<div><strong>Player</strong><span>Clan</span><span>K</span><span>A</span><span>D</span><span>Ping</span><span>Rank</span></div>";
    const sorted = [...game.entities].sort((a, b) => a.team.localeCompare(b.team) || Number(b.isHuman) - Number(a.isHuman));
    for (const entity of sorted) {
      const row = document.createElement("div");
      row.innerHTML = `
        <strong style="color:${TEAM[entity.team].color}">${entity.name}</strong>
        <span>${entity.clanTag || "-"}</span>
        <span>${entity.kills || 0}</span>
        <span>${entity.assists || 0}</span>
        <span>${entity.deaths || 0}</span>
        <span>${entity.ping || 32}</span>
        <span>${entity.rank || "Bronze"} ${entity.team === "attackers" ? "RED" : "BLUE"}</span>
      `;
      ui.scoreboardRows.append(row);
    }
  }

  function setScoreboardVisible(visible) {
    game.scoreboardVisible = visible && (game.phase === "live" || game.phase === "roundOver" || game.phase === "paused");
    ui.scoreboardOverlay.classList.toggle("hidden", !game.scoreboardVisible);
    if (game.scoreboardVisible) updateScoreboard();
  }

  function toggleHud() {
    if (!game.running) return;
    game.hudHidden = !game.hudHidden;
    ui.hud.classList.toggle("cinematic-hidden", game.hudHidden);
  }

  function toggleMinimap() {
    game.minimapVisible = !game.minimapVisible;
    minimap.classList.toggle("hidden", !game.minimapVisible);
  }

  function bombStatusText(player) {
    if (!game.bomb) return "Idle";
    if (game.bomb.state === "inactive") return player.alive ? "Elimination" : "Spectating";
    if (game.bomb.state === "planted") return `Planted ${game.bomb.site}`;
    if (player.hasBomb) return "Carrier";
    if (game.bomb.state === "dropped") return "Dropped";
    return game.playerTeam === "defenders" ? "Prevent Plant" : "With Team";
  }

  function formatTime(seconds) {
    const safe = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(safe / 60).toString().padStart(2, "0");
    const secs = (safe % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  }

  function loop(now) {
    const dt = Math.min(0.033, (now - game.lastTime) / 1000 || 0);
    game.lastTime = now;
    game.fpsTimer += dt;
    game.fpsFrames += 1;
    if (game.fpsTimer >= 0.35) {
      game.fps = Math.round(game.fpsFrames / game.fpsTimer);
      game.fpsTimer = 0;
      game.fpsFrames = 0;
    }
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function screenToWorld(event) {
    const bounds = canvas.getBoundingClientRect();
    mouse.x = event.clientX - bounds.left;
    mouse.y = event.clientY - bounds.top;
    mouse.worldX = mouse.x + camera.x;
    mouse.worldY = mouse.y + camera.y;
  }

  window.addEventListener("resize", resize);
  window.addEventListener("keydown", (event) => {
    if (event.code === "Escape") {
      event.preventDefault();
      if (game.phase === "menu" || game.phase === "queue" || game.phase === "countdown") {
        if (!ui.accountPanel.classList.contains("hidden")) ui.accountPanel.classList.add("hidden");
        else if (game.phase === "menu") ui.mainMenu.classList.toggle("hidden");
        return;
      }
      if (game.phase === "paused") closeGameMenu();
      else openGameMenu();
      return;
    }
    if (event.code === "Tab") {
      event.preventDefault();
      setScoreboardVisible(true);
      return;
    }
    if (event.code === "CapsLock") {
      event.preventDefault();
      if (event.repeat) return;
      toggleHud();
      return;
    }
    if (event.code === "KeyM") {
      event.preventDefault();
      if (event.repeat) return;
      toggleMinimap();
      return;
    }
    if (event.code === "Enter") {
      const chatInput = document.querySelector("#lobbyChatForm input");
      if (game.phase === "menu") {
        ui.accountPanel.classList.remove("hidden");
        window.dispatchEvent(new CustomEvent("fusebreak:open-lobby-view", { detail: { view: "matchmaking" } }));
        chatInput?.focus();
      }
      return;
    }
    keys.add(event.code);
    if (event.code === "Space" && game.player && !game.player.alive) {
      event.preventDefault();
      selectSpectatorTarget(1);
      return;
    }
    if (event.code === "KeyF") {
      if (event.repeat) return;
      game.fogEnabled = !game.fogEnabled;
      return;
    }
    if (event.code === "KeyR" && game.player) reload(game.player);
    if (event.code === "Digit1" && game.player) switchWeapon("pistol");
    if (event.code === "Digit2" && game.player) switchWeapon("rifle");
    if (event.code === "Digit3" && game.player) switchWeapon("sniper");
  });
  window.addEventListener("keyup", (event) => {
    if (event.code === "Tab") {
      event.preventDefault();
      setScoreboardVisible(false);
      return;
    }
    keys.delete(event.code);
  });
  canvas.addEventListener("mousemove", screenToWorld);
  canvas.addEventListener("mousedown", (event) => {
    if (event.button === 0) mouse.down = true;
    screenToWorld(event);
  });
  window.addEventListener("mouseup", (event) => {
    if (event.button === 0) mouse.down = false;
  });
  canvas.addEventListener("contextmenu", (event) => event.preventDefault());

  function switchWeapon(key) {
    if (!WEAPONS[key] || game.player.reloadTime > 0) return;
    game.player.weaponKey = key;
    game.player.ammo = Math.min(game.player.ammo, WEAPONS[key].mag);
    game.player.reserve = Math.max(game.player.reserve, WEAPONS[key].reserve / 2);
  }

  if (ui.soundToggle) {
    ui.soundToggle.addEventListener("click", () => {
      audio.muted = !audio.muted;
      updateAudioControls();
    });
  }

  if (ui.settingsMasterVolume) {
    ui.settingsMasterVolume.addEventListener("input", () => {
      audio.volume = Number(ui.settingsMasterVolume.value);
      if (audio.volume > 0 && audio.muted) audio.muted = false;
      updateAudioControls();
    });
  }

  ui.playButton.addEventListener("click", async () => {
    game.playerTeam = ui.teamSelect.value;
    game.playerWeapon = ui.weaponSelect.value;
    openMatchSetup("tdm");
  });
  document.querySelectorAll("[data-play-mode]").forEach((button) => {
    if (button === ui.playButton) return;
    button.addEventListener("click", () => {
      game.playerTeam = ui.teamSelect.value;
      game.playerWeapon = ui.weaponSelect.value;
      openMatchSetup(button.dataset.playMode);
    });
  });
  ui.matchTypeSelect.addEventListener("change", updateSetupVisibility);
  ui.cancelSetupButton.addEventListener("click", closeMatchSetup);
  ui.confirmSetupButton.addEventListener("click", startFromSetup);
  ui.exitButton.addEventListener("click", () => {
    if (ui.menuNote) ui.menuNote.textContent = "Browser builds cannot close the tab automatically. Return any time from this lobby.";
    window.close();
  });
  document.getElementById("customPlayButton")?.addEventListener("click", () => {
    ui.accountPanel.classList.remove("hidden");
    window.dispatchEvent(new CustomEvent("fusebreak:open-lobby-view", { detail: { view: "room" } }));
  });
  ui.resumeButton.addEventListener("click", closeGameMenu);
  ui.returnLobbyButton.addEventListener("click", returnToLobby);

  document.querySelectorAll("[data-lobby-view]").forEach((button) => {
    button.addEventListener("click", () => {
      ui.accountPanel.classList.remove("hidden");
      window.dispatchEvent(new CustomEvent("fusebreak:open-lobby-view", { detail: { view: button.dataset.lobbyView } }));
    });
  });

  window.addEventListener("fusebreak:queue-start", (event) => {
    ui.accountPanel.classList.add("hidden");
    const requested = event.detail?.mode === "bomb" ? "bomb" : "tdm";
    openMatchSetup(requested);
    ui.matchTypeSelect.value = event.detail?.onlineMode === "ranked" ? "ranked" : "casual";
    updateSetupVisibility();
  });

  window.addEventListener("fusebreak:online-match-found", (event) => {
    startOnlineMatch(event.detail || {});
  });

  window.addEventListener("fusebreak:room-start", (event) => {
    const room = event.detail?.room || {};
    ui.accountPanel.classList.add("hidden");
    if (room.mapId && window.FusebreakMaps) {
      window.FusebreakMaps.setSelected(room.mapId);
      game.selectedMapId = room.mapId;
    }
    const you = room.players?.find((player) => player.nickname === "You");
    game.playerTeam = you?.team === "blue" ? "defenders" : "attackers";
    startMatchFlow(room.mode === "tdm" ? "tdm" : "bomb", {
      matchId: room.id,
      room: {
        clanWar: room.clanWar,
        redClan: room.redClan,
        blueClan: room.blueClan,
        botFill: room.botFill,
        spectator: you?.team === "spectator"
      },
      rules: {
        roundLimit: room.roundLimit,
        matchTimer: room.matchTimer,
        teamSize: 5
      }
    });
  });

  window.addEventListener("fusebreak:map-selected", (event) => {
    game.selectedMapId = event.detail?.mapId || game.selectedMapId;
    if (game.phase === "menu") makeMap();
  });

  window.addEventListener("fusebreak:cosmetic-update", (event) => {
    game.equippedWeaponSkin = event.detail?.equippedWeaponSkin || game.equippedWeaponSkin;
    localStorage.setItem("fusebreakWeaponSkin", game.equippedWeaponSkin);
  });

  updateAudioControls();
  resize();
  makeMap();
  updateCamera();
  requestAnimationFrame(loop);
})();
