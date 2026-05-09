(() => {
  "use strict";

  const WORLD = { width: 1500, height: 900 };
  const SELECTED_KEY = "fusebreakSelectedMap";

  function rect(x, y, w, h, type = "wall") {
    return { x, y, w, h, type };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function outerWalls() {
    return [
      rect(0, 0, WORLD.width, 44), rect(0, WORLD.height - 44, WORLD.width, 44),
      rect(0, 0, 44, WORLD.height), rect(WORLD.width - 44, 0, 44, WORLD.height)
    ];
  }

  function floorBase() {
    return [
      rect(72, 116, 1356, 150, "catwalk"),
      rect(72, 364, 1356, 172, "floorTop"),
      rect(72, 634, 1356, 150, "catwalk"),
      rect(596, 304, 308, 292, "floorTop"),
      rect(96, 360, 240, 180, "redAccent"),
      rect(1164, 360, 240, 180, "blueAccent")
    ];
  }

  const maps = [
    {
      id: "foundry",
      name: "Foundry",
      modeLabel: "Bomb / Arena",
      description: "Compact industrial map with close combat and fast rotations.",
      spawns: { attackers: { x: 145, y: 450 }, defenders: { x: 1355, y: 450 } },
      walls: outerWalls().concat([
        rect(310, 95, 110, 145, "void"), rect(1080, 95, 110, 145, "void"),
        rect(310, 660, 110, 145, "void"), rect(1080, 660, 110, 145, "void"),
        rect(510, 365, 68, 170, "void"), rect(922, 365, 68, 170, "void"),
        rect(440, 250, 170, 36), rect(890, 250, 170, 36),
        rect(440, 614, 170, 36), rect(890, 614, 170, 36),
        rect(275, 390, 170, 38), rect(1055, 390, 170, 38),
        rect(275, 472, 170, 38), rect(1055, 472, 170, 38),
        rect(690, 140, 120, 34), rect(690, 726, 120, 34)
      ]),
      props: [
        rect(642, 380, 216, 58, "container"), rect(642, 462, 216, 58, "container"),
        rect(720, 250, 58, 58, "barrel"), rect(720, 594, 58, 58, "barrel"),
        rect(160, 248, 82, 54, "crate"), rect(160, 598, 82, 54, "crate"),
        rect(254, 342, 58, 58, "barrel"), rect(254, 500, 58, 58, "barrel"),
        rect(1258, 248, 82, 54, "crate"), rect(1258, 598, 82, 54, "crate"),
        rect(1188, 342, 58, 58, "barrel"), rect(1188, 500, 58, 58, "barrel")
      ],
      floorDetails: floorBase(),
      sites: [{ id: "A", x: 1080, y: 255, r: 82 }, { id: "B", x: 1080, y: 645, r: 82 }],
      labels: [{ text: "TOP", x: 750, y: 190 }, { text: "MID", x: 750, y: 450 }, { text: "LOWER", x: 750, y: 715 }]
    },
    {
      id: "reactor",
      name: "Reactor",
      modeLabel: "Bomb / Arena",
      description: "Wider middle lane, longer sniper angles, and separated bombsites.",
      spawns: { attackers: { x: 135, y: 450 }, defenders: { x: 1365, y: 450 } },
      walls: outerWalls().concat([
        rect(270, 120, 160, 110, "void"), rect(1070, 120, 160, 110, "void"),
        rect(270, 670, 160, 110, "void"), rect(1070, 670, 160, 110, "void"),
        rect(510, 282, 74, 106, "void"), rect(916, 512, 74, 106, "void"),
        rect(470, 186, 220, 34), rect(810, 680, 220, 34),
        rect(470, 680, 220, 34), rect(810, 186, 220, 34),
        rect(345, 424, 175, 34), rect(980, 424, 175, 34)
      ]),
      props: [
        rect(670, 410, 160, 80, "machine"), rect(705, 286, 90, 52, "crate"), rect(705, 562, 90, 52, "crate"),
        rect(552, 432, 64, 64, "barrel"), rect(884, 404, 64, 64, "barrel"),
        rect(168, 315, 92, 48, "crate"), rect(168, 538, 92, 48, "crate"),
        rect(1240, 232, 82, 54, "crate"), rect(1240, 614, 82, 54, "crate")
      ],
      floorDetails: floorBase().concat([rect(608, 270, 284, 360, "warning")]),
      sites: [{ id: "A", x: 1168, y: 225, r: 88 }, { id: "B", x: 1168, y: 675, r: 88 }],
      labels: [{ text: "LONG A", x: 760, y: 190 }, { text: "REACTOR", x: 750, y: 450 }, { text: "LONG B", x: 760, y: 710 }]
    },
    {
      id: "cargo",
      name: "Cargo",
      modeLabel: "Bomb / Arena",
      description: "Container-focused map with an open center and flanking routes.",
      spawns: { attackers: { x: 140, y: 450 }, defenders: { x: 1360, y: 450 } },
      walls: outerWalls().concat([
        rect(300, 110, 110, 130, "void"), rect(1090, 110, 110, 130, "void"),
        rect(300, 660, 110, 130, "void"), rect(1090, 660, 110, 130, "void"),
        rect(486, 290, 88, 86, "void"), rect(926, 524, 88, 86, "void"),
        rect(486, 524, 88, 86, "void"), rect(926, 290, 88, 86, "void"),
        rect(250, 410, 132, 34), rect(1118, 456, 132, 34)
      ]),
      props: [
        rect(590, 320, 310, 54, "container"), rect(590, 526, 310, 54, "container"),
        rect(705, 414, 90, 72, "container"), rect(438, 202, 170, 48, "crate"),
        rect(892, 650, 170, 48, "crate"), rect(438, 650, 170, 48, "crate"),
        rect(892, 202, 170, 48, "crate"), rect(180, 330, 80, 52, "barrel"),
        rect(1240, 518, 80, 52, "barrel")
      ],
      floorDetails: floorBase().concat([rect(70, 284, 1360, 330, "floorTop")]),
      sites: [{ id: "A", x: 1020, y: 330, r: 86 }, { id: "B", x: 1020, y: 570, r: 86 }],
      labels: [{ text: "TOP STACKS", x: 750, y: 210 }, { text: "YARD", x: 750, y: 450 }, { text: "LOWER STACKS", x: 750, y: 690 }]
    },
    {
      id: "tunnel",
      name: "Tunnel",
      modeLabel: "Bomb / Arena",
      description: "Tighter underground routes with fast ambush timing.",
      spawns: { attackers: { x: 150, y: 450 }, defenders: { x: 1350, y: 450 } },
      walls: outerWalls().concat([
        rect(250, 86, 190, 150, "void"), rect(1060, 86, 190, 150, "void"),
        rect(250, 664, 190, 150, "void"), rect(1060, 664, 190, 150, "void"),
        rect(430, 324, 170, 42), rect(900, 534, 170, 42),
        rect(430, 534, 170, 42), rect(900, 324, 170, 42),
        rect(610, 212, 60, 205, "void"), rect(830, 483, 60, 205, "void"),
        rect(610, 483, 60, 205, "void"), rect(830, 212, 60, 205, "void")
      ]),
      props: [
        rect(700, 388, 100, 124, "machine"), rect(525, 430, 76, 56, "crate"), rect(899, 430, 76, 56, "crate"),
        rect(188, 284, 80, 48, "barrel"), rect(188, 568, 80, 48, "barrel"),
        rect(1232, 284, 80, 48, "barrel"), rect(1232, 568, 80, 48, "barrel"),
        rect(720, 150, 64, 52, "crate"), rect(720, 698, 64, 52, "crate")
      ],
      floorDetails: floorBase().concat([rect(92, 344, 1316, 212, "catwalk")]),
      sites: [{ id: "A", x: 1155, y: 306, r: 78 }, { id: "B", x: 1155, y: 594, r: 78 }],
      labels: [{ text: "UPPER TUNNEL", x: 745, y: 195 }, { text: "CHOKE", x: 750, y: 450 }, { text: "LOWER TUNNEL", x: 745, y: 705 }]
    }
  ];

  for (const map of maps) {
    map.world = WORLD;
    map.zones = [
      { label: "T", x: 74, y: 326, w: 220, h: 248, color: "rgba(231, 101, 88, 0.13)", border: "#e76558" },
      { label: "CT", x: 1206, y: 326, w: 220, h: 248, color: "rgba(87, 183, 217, 0.13)", border: "#57b7d9" },
      { label: "A", x: map.sites[0].x - 92, y: map.sites[0].y - 76, w: 184, h: 152, color: "rgba(231,101,88,0.16)", border: "#e76558" },
      { label: "B", x: map.sites[1].x - 92, y: map.sites[1].y - 76, w: 184, h: 152, color: "rgba(87,183,217,0.16)", border: "#57b7d9" }
    ];
  }

  function list() {
    return maps.map((map) => ({ id: map.id, name: map.name, modeLabel: map.modeLabel, description: map.description }));
  }

  function get(id) {
    return clone(maps.find((map) => map.id === id) || maps[0]);
  }

  function selectedId() {
    return localStorage.getItem(SELECTED_KEY) || maps[0].id;
  }

  function setSelected(id) {
    const map = maps.find((item) => item.id === id) || maps[0];
    localStorage.setItem(SELECTED_KEY, map.id);
    return get(map.id);
  }

  function load(id = selectedId()) {
    return get(id);
  }

  function drawPreview(canvas, id = selectedId()) {
    if (!canvas) return;
    const map = load(id);
    const ctx = canvas.getContext("2d");
    const sx = canvas.width / WORLD.width;
    const sy = canvas.height / WORLD.height;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#151a1f";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const zone of map.zones) {
      ctx.fillStyle = zone.color;
      ctx.fillRect(zone.x * sx, zone.y * sy, zone.w * sx, zone.h * sy);
    }
    ctx.fillStyle = "#adb5b8";
    for (const wall of map.walls) ctx.fillRect(wall.x * sx, wall.y * sy, wall.w * sx, wall.h * sy);
    ctx.fillStyle = "#9a7b54";
    for (const prop of map.props) ctx.fillRect(prop.x * sx, prop.y * sy, prop.w * sx, prop.h * sy);
    for (const site of map.sites) {
      ctx.fillStyle = site.id === "A" ? "#e76558" : "#57b7d9";
      ctx.beginPath();
      ctx.arc(site.x * sx, site.y * sy, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  window.FusebreakMaps = { list, get, load, setSelected, selectedId, drawPreview };
})();
