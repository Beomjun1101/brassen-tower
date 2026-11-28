(() => {
  "use strict";

  const content = window.TowerContent;
  const renderer = window.TowerRenderer;
  const titleRenderer = window.BrassenTitle;
  const rpg = window.TowerRpg;
  const rewards = window.TowerRewards;
  const audio = window.TowerAudio;
  const shelter = window.TowerShelter;
  const village = window.TowerVillage;
  const canvas = document.querySelector("#game-canvas");
  const shell = document.querySelector(".game-shell");
  const elements = Object.fromEntries([
    "floor-value", "objective", "health-label", "health-fill", "gold-value",
    "stage-progress", "stage-title", "threat-label", "notification", "live-status", "overlay",
    "overlay-kicker", "overlay-title", "overlay-copy", "overlay-choices",
    "primary-action", "entry-continue", "touch-controls", "hero-label", "level-value", "xp-label", "xp-fill", "gear-list",
    "game-stage", "floor-steps", "hazard-label", "timer-label", "dash-state", "parry-state", "minimap",
    "gear-compare", "compare-equipped", "compare-candidate", "compare-stats", "compare-detail",
    "build-editor", "build-points", "build-stats", "run-difficulty",
    "pack-panel", "pack-list", "pack-count", "compare-heading", "compare-current-label", "compare-candidate-label",
    "audio-toggle", "music-track", "back-to-title", "region-label",
    "elevation-label", "elevation-legend",
    "status-dialog", "status-trigger", "status-close", "status-summary", "status-gear", "status-available-gear", "status-usable-items", "status-item-feedback", "status-stats", "status-quests",
    "pause-dialog", "pause-trigger", "pause-resume", "pause-exit", "pause-save-error", "pause-main-panel", "pause-settings",
    "settings-panel", "settings-back", "volume-setting", "volume-value", "auto-aim-setting", "auto-equip-setting", "status-auto-equip",
    "status-auto-equip-setting",
    "coach-tip", "coach-text", "coach-next",
  ].map((id) => [id, document.getElementById(id)]));
  const minimapSection = elements.minimap.closest(".map-section");

  const playerRadius = 0.29;
  const floorArrivalDuration = 0.72;
  const playerStartDelay = 0.5;
  const enemyStartDelay = 1;
  const challengeGold = 12;
  const killRecoveryOfferChance = 0.05;
  const parryWindow = 0.125;
  const failedParryCooldown = 5;
  const motionPreference = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const dieRebounds = [0.38, 0.49, 0.61, 0.73];
  const checkpointKey = "brass-spire-campaign-v1";
  const campaign = window.BrassenCampaign;
  const settingsKey = "brassen-tower-settings";
  const preferences = readSettings();
  const seenCoaches = new Map();
  const coach = {
    dice: { target: "#entry-continue",
      text: "안내를 확인한 뒤 Space나 전투 시작 버튼을 누르세요.", touchText: "안내를 확인한 뒤 전투 시작 버튼을 누르세요." },
    movement: { target: "#keyboard-help .control-list > :first-child", touch: ".touch-movement",
      text: "WASD나 방향키로 이동하세요.", touchText: "방향 버튼을 누르고 이동하세요." },
    attack: { target: "#keyboard-help .control-list > :nth-child(2)", touch: '[data-action="attack"]',
      text: "Space나 클릭으로 가장 가까운 적을 공격하세요.", touchText: "공격 버튼으로 가까운 적을 공격하세요." },
    defense: { target: ".parry-readout", touch: '[data-action="parry"]',
      text: "Shift로 대쉬하고, 적의 공격이 닿을 때 F로 패링하세요.", touchText: "대쉬로 피하고, 공격이 닿을 때 패링하세요." },
    reward: { target: "#overlay-choices .route-choice", text: "장비 보상은 자동 장착 설정에 따라 장착하거나 가방에 보관합니다." },
    route: { target: "#overlay-choices .route-choice", text: "다음 층에 적용할 통로 효과를 고르세요." },
    departure: { target: "#objective", text: "열린 출구의 발판에 올라서면 위층으로 이동합니다." },
    status: { target: "#status-trigger",
      text: "Q로 장착 가능 장비와 사용 가능 물품을 확인하세요.", touchText: "상태창에서 장착 가능 장비와 사용 가능 물품을 확인하세요." },
    pack: { target: "#pack-panel > summary", text: "가방의 소모품은 눌러 사용하고, 장비는 눌러 착용하세요." },
    town: { target: "#objective", text: "게시판에서 의뢰를 받고 상점에서 물건을 사고팔 수 있습니다." },
  };
  const swingDurations = [0.24, 0.27, 0.32];
  const terrainCycles = {
    conduit: { period: 5.4, warningAt: 3.25, activeAt: 4.25, stopsAt: 5.15, damage: 12 },
    vent: { period: 6.5, warningAt: 3.7, activeAt: 5, stopsAt: 6.1, damage: 15 },
  };
  const entrance = { width: 34, height: 26, spawn: { x: 4, y: 13 }, enemies: [], obstacles: [], items: [] };
  const previewFloorLimit = 30;
  const currentEnemyScalingVersion = 5;
  const enemyScalingByVersion = {
    1: { healthPerFloor: 0.04, damagePerFloor: 0.025, cooldownPerFloor: 0.01 },
    2: { healthPerFloor: 0.015, damagePerFloor: 0.01, cooldownPerFloor: 0.005 },
    3: { healthPerFloor: 0.015, damagePerFloor: 0.01, cooldownPerFloor: 0.005, lateHealth: 0.30, lateDamage: 0.15 },
    4: { healthPerFloor: 0.015, damagePerFloor: 0.01, cooldownPerFloor: 0.005,
      lateHealth: 0.85, lateDamage: 0.32, latePursuit: 0.20 },
    5: { healthPerFloor: 0.015, damagePerFloor: 0.01, cooldownPerFloor: 0.005,
      lateHealth: 0.85, lateDamage: 0.32, latePursuit: 0.20, regularHealth: 1.20, regularPursuit: 1.07 },
  };
  const dashDuration = 0.18;
  const bossDoorDuration = .70;
  const bossEntranceSpeed = 2.65;
  const dialogModes = new Set(["playing", "rolling", "tutorial", "shelter", "gear", "branch"]);
  const dialogFocus = new WeakMap();
  const difficulties = {
    easy: { name: "쉬움", health: 1, damage: 1, patterns: [1, 1], speed: 1, interval: 1, windup: 1, shots: 2, mines: 2, bossExtra: 0, dashCooldownReduction: 0.5, campfireRecovery: 1 },
    normal: { name: "보통", health: 1.75, damage: 2, patterns: [1, 2], speed: 1.04, interval: .93, windup: .98, shots: 2, mines: 3, bossExtra: 1, dashCooldownReduction: 0.25, campfireRecovery: 2 / 3 },
    hard: { name: "어려움", health: 2.5, damage: 5, patterns: [2, 2], speed: 1.09, interval: .85, windup: .94, shots: 3, mines: 3, bossExtra: 2, dashCooldownReduction: 0, campfireRecovery: 1 / 3 },
  };
  const enemyTypes = {
    guard: { hp: 84, speed: 2.57, damage: 24, range: 1.95, windup: 0.56, cooldown: 0.65, radius: 0.32 },
    runner: { hp: 54, speed: 3.47, damage: 19, range: 1.55, windup: 0.46, cooldown: 0.56, radius: 0.27 },
    sentry: { hp: 54, speed: 1.58, damage: 22, range: 7.6, windup: 0.72, cooldown: 1.18, radius: 0.35 },
    lancer: { hp: 72, speed: 2.70, damage: 27, range: 4.7, windup: 0.69, cooldown: 1.13, radius: 0.31 },
    mortar: { hp: 78, speed: 1.55, damage: 30, range: 8.9, windup: 0.94, cooldown: 1.69, radius: 0.38 },
    warden: { hp: 111, speed: 2.10, damage: 28, range: 2.12, windup: 0.69, cooldown: 0.92, radius: 0.43 },
    skirmisher: { hp: 63, speed: 3.21, damage: 21, range: 2.05, windup: 0.58, cooldown: 0.84, radius: 0.30 },
    breaker: { hp: 97, speed: 1.91, damage: 30, range: 2.72, windup: 1.04, cooldown: 1.43, radius: 0.39 },
    marksman: { hp: 57, speed: 1.62, damage: 19, range: 8.10, windup: 0.74, cooldown: 1.39, radius: 0.34 },
    saboteur: { hp: 72, speed: 2.06, damage: 24, range: 5.85, windup: 0.72, cooldown: 1.71, radius: 0.35 },
    boss: { hp: 405, speed: 2.24, damage: 34, range: 2.78, windup: 0.83, cooldown: 0.92, radius: 0.58 },
  };
  const secondBossPhase = { health: 1.08, damage: 1.15, speed: 1.18, interval: .80, range: 1.08 };
  const bossPacing = {
    warden: { speed: .82, pause: 1.35 }, hunter: { speed: 1.25, pause: .94 },
    engine: { speed: .94, pause: 1.16 }, beast: { speed: 1.10, pause: 1.05 },
  };
  const playerWeapons = {
    sword: { reach: 1.8, angle: .38 },
    hammer: { reach: 1.65, angle: .36, interval: 1.30, intervalOffset: .06, impact: .53, stagger: .20 },
    rapier: { reach: 2.28, angle: .73, impact: .33, step: .17, power: .96 },
    daggers: { reach: 1.26, angle: .54, impact: .27, step: .12, power: .92 },
    maul: { reach: 1.76, angle: .36, interval: 1.49, intervalOffset: .10, impact: .62, stagger: .30, power: 1.15 },
    poleaxe: { reach: 2.58, angle: .65, interval: 1.28, intervalOffset: .05, impact: .48, stagger: .16 },
    sabre: { reach: 2.11, angle: .18, power: .97 },
    greatsword: { reach: 2.35, angle: .44, interval: 1.36, intervalOffset: .05, impact: .56, pierce: .17, power: 1.07 },
    twinblades: { reach: 1.42, angle: .55, step: .23, impact: .28, power: .89 },
    hooks: { reach: 1.62, angle: .56, impact: .39, counter: .22, power: .92 },
    staff: { reach: 6.7, interval: 1.87, intervalOffset: .10, swing: .39, impact: .55, projectile: "spell", speed: 9.5, power: .82 },
    orb: { reach: 7.15, interval: 1.98, intervalOffset: .10, swing: .43, impact: .55, projectile: "spell", speed: 10, pierce: .13, power: .81 },
    bow: { reach: 6.05, interval: 1.62, intervalOffset: .10, swing: .35, impact: .51, projectile: "arrow", speed: 13.5, power: .86 },
    crossbow: { reach: 6.55, interval: 1.80, intervalOffset: .10, swing: .36, impact: .43, projectile: "arrow", speed: 15, pierce: .10, power: .86 },
    gauntlets: { reach: .95, angle: .58, impact: .24, step: .10, stagger: .12, power: .94 },
    tonfa: { reach: 1.12, angle: .46, impact: .30, step: .13, stagger: .18, power: .92 },
  };
  const movement = {
    up: ["KeyW", "ArrowUp"], down: ["KeyS", "ArrowDown"],
    left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"],
  };
  const gameKeys = new Set([...Object.values(movement).flat(), "Space", "ShiftLeft", "ShiftRight", "KeyE", "KeyF"]);
  const keys = new Set();
  const touchPointers = new Map();
  let attackPointer = null;
  let attackPointerPosition = null;
  let nextAttackTime = 0;
  let nextPlayerDamageTime = 0;
  let run;
  let runAccount = null;
  let stage;
  let state;
  let minimapBackground;
  let adminRun = false;
  let allocation;
  let action;
  let notificationUntil = 0;
  let reducedMotion = motionPreference?.matches ?? false;
  let previousTime = performance.now();
  let trackName = "";
  let activeCoach;
  let coachAnchor;

  function readSettings() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(settingsKey)); } catch {}
    return { autoAim: saved?.autoAim !== false, autoEquip: saved?.autoEquip !== false };
  }

  function saveSettings() {
    try { localStorage.setItem(settingsKey, JSON.stringify(preferences)); } catch {}
  }

  function renderSettings() {
    const volume = audio.volume?.() ?? 100;
    elements["volume-setting"].value = String(volume);
    setText("volume-value", volume + "%");
    elements["auto-aim-setting"].checked = preferences.autoAim;
    syncAutoEquipSettings();
  }

  function syncAutoEquipSettings() {
    for (const id of ["auto-equip-setting", "status-auto-equip-setting"]) {
      if (elements[id]) elements[id].checked = preferences.autoEquip;
    }
  }

  function setAutoEquip(enabled) {
    preferences.autoEquip = enabled;
    syncAutoEquipSettings();
    saveSettings();
    if (state.mode === "gear" && run.selectedReward) showRewardComparison(run.selectedReward);
  }

  function navigateDialogOptions(event) {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
    if (event.key === "Enter" && event.target.matches('input[role="switch"]')) {
      event.preventDefault();
      if (!event.repeat) event.target.click();
      return;
    }
    const main = elements["pause-main-panel"];
    if (event.currentTarget !== elements["pause-dialog"] || !main?.contains(event.target) ||
        (event.key !== "ArrowUp" && event.key !== "ArrowDown")) return;
    const buttons = [...main.querySelectorAll("button:enabled")];
    const index = buttons.indexOf(document.activeElement);
    if (index === -1 || !buttons.length) return;
    event.preventDefault();
    const step = event.key === "ArrowDown" ? 1 : -1;
    buttons[(index + step + buttons.length) % buttons.length].focus();
  }

  function showPauseSettings(open) {
    const panel = elements["settings-panel"];
    if (!panel) return;
    panel.hidden = !open;
    elements["pause-main-panel"].hidden = open;
    elements["pause-dialog"].setAttribute("aria-labelledby", open ? "settings-title" : "pause-title");
    elements["pause-dialog"].scrollTop = 0;
    if (open) renderSettings();
    if (elements["pause-dialog"].open) {
      elements[open ? "settings-back" : "pause-settings"].focus({ preventScroll: true });
    }
  }

  function randomFrom(seed) {
    let value = seed;
    const next = () => {
      value = (value + 0x6d2b79f5) | 0;
      let result = Math.imul(value ^ (value >>> 15), value | 1);
      result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
      return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
    };
    next.snapshot = () => value;
    return next;
  }

  function setText(name, text) {
    if (elements[name].textContent !== text) elements[name].textContent = text;
  }

  function goldText(value) {
    return String(Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0);
  }

  function distance(from, to) {
    return Math.hypot(to.x - from.x, to.y - from.y);
  }

  function direction(x, y) {
    const size = Math.hypot(x, y);
    return size > 0.001 ? { x: x / size, y: y / size } : null;
  }

  function normalizeDifficulty(value) {
    return Object.hasOwn(difficulties, value) ? value : "easy";
  }

  function difficultyRules() {
    return difficulties[run?.difficulty] ?? difficulties.easy;
  }

  function isOpenGateLeaf(wall) {
    return (wall.gateLeaf && state.gateMarker?.openProgress >= 1) ||
      (wall.bossGateLeaf && state.bossGate?.progress >= 1);
  }

  function isOpen(x, y, radius) {
    if (x < radius || y < radius || x > state.map.width - radius || y > state.map.height - radius) return false;
    return state.obstacles.every((wall) => {
      if (isOpenGateLeaf(wall)) return true;
      const gapX = Math.max(0, Math.abs(x - wall.x) - wall.w / 2);
      const gapY = Math.max(0, Math.abs(y - wall.y) - wall.h / 2);
      return gapX * gapX + gapY * gapY >= radius * radius;
    });
  }

  function elevationAt({ x, y }) {
    return state.elevation ? content.heightAt(state.elevation, x, y) : 0;
  }

  function walkable(x, y, radius) {
    return isOpen(x, y, radius) && content.isDry(state.elevation, state.terrain, x, y, radius);
  }

  function openStep(from, x, y, radius) {
    return walkable(x, y, radius) && content.canTraverse(state.elevation, from.x, from.y, x, y);
  }

  function withinTier(from, to, tolerance = 0.65) {
    return Math.abs(elevationAt(from) - elevationAt(to)) <= tolerance;
  }

  function closeReach(from, to) {
    return withinTier(from, to) && content.canTraverse(state.elevation, from.x, from.y, to.x, to.y) &&
      content.isDry(state.elevation, state.terrain, (from.x + to.x) / 2, (from.y + to.y) / 2);
  }

  function move(actor, dx, dy, radius) {
    const { x, y } = actor;
    if (actor === state.player && state.elevation && dx && dy && openStep(actor, x + dx, y + dy, radius)
        && walkable(x + dx / 2, y + dy / 2, radius)) {
      actor.x += dx;
      actor.y += dy;
      return true;
    }
    if (dx && openStep(actor, actor.x + dx, actor.y, radius)) actor.x += dx;
    if (dy && openStep(actor, actor.x, actor.y + dy, radius)) actor.y += dy;
    return x !== actor.x || y !== actor.y;
  }

  function createPlayer(health, stats, spawn) {
    return {
      ...spawn, hp: health, maxHp: stats.maxHp, facingX: 1, facingY: 0,
      weapon: village.weaponFor(run?.classId).id,
      velocityX: 0, velocityY: 0,
      attackFlash: 0, invulnerable: 0, dashFlash: 0, attackCooldown: 0,
      parryExpiresAt: null, parryReadyAt: 0, pendingHits: [],
      attackVariant: 2, swingLife: 0, nextComboUntil: 0,
      dashCooldown: 0, dashRemaining: 0, dashX: 0, dashY: 0, dashStrikeUntil: 0,
    };
  }

  function enemyPatterns(floor, index) {
    const seed = ((run?.floorSeeds?.[floor - 1] ?? floor) ^ Math.imul(index + 1, 0x27d4eb2d)) >>> 0;
    const [min, max] = difficultyRules().patterns;
    const count = min === max ? min : min + Math.floor(randomFrom(seed)() * (max - min + 1));
    return { patternCount: count, patternSeed: seed };
  }

  function lateFloorProgress(floor) {
    const depth = Math.max(0, floor - 10);
    return depth / (15 + depth);
  }

  function createEnemy(enemy, index, floor = state.floor, damageMultiplier = 1, scalingVersion = currentEnemyScalingVersion) {
    const base = enemyTypes[enemy.kind];
    const difficulty = difficultyRules();
    const depth = Math.max(0, floor - 1);
    const previewDepth = Math.min(depth, previewFloorLimit - 1);
    const scaling = enemyScalingByVersion[scalingVersion];
    const lateProgress = lateFloorProgress(floor);
    const healthScale = scaling
      ? (1 + depth * scaling.healthPerFloor) * (1 + lateProgress * (scaling.lateHealth ?? 0))
      : 1 + depth * 0.064 + previewDepth ** 2 * 0.00025;
    const damageScale = scaling
      ? (1 + depth * scaling.damagePerFloor) * (1 + lateProgress * (scaling.lateDamage ?? 0))
      : 1 + depth * 0.04 + previewDepth ** 2 * 0.00015;
    const initialCooldown = scaling ? 0.83 - previewDepth * scaling.cooldownPerFloor
      : depth === 0 ? 0.83 : 0.66 - (previewDepth - 1) * 0.005;
    const creature = enemy.faction === "creature";
    const regularHealth = enemy.kind === "boss" ? 1 : (scaling?.regularHealth ?? 1);
    const hp = Math.round(base.hp * healthScale * regularHealth * (enemy.elite ? 1.24 : 1) * difficulty.health);
    return {
      ...enemy, ...enemyPatterns(floor, index), id: index, hp, maxHp: hp, windup: 0, attackRange: base.range,
      damage: Math.round(((base.damage + (enemy.elite ? 3 : 0)) * damageScale + (creature ? 3 : 0))
        * damageMultiplier),
      guarded: enemy.kind === "warden", marked: Boolean(enemy.target),
      stellar: floor === content.floorCount && enemy.kind === "boss",
      flash: 0, cooldown: initialCooldown + index % 4 * 0.13,
      facingX: -1, facingY: 0, steering: 0,
    };
  }

  function createRun(survivor) {
    const seeds = crypto.getRandomValues(new Uint32Array(content.floorCount + 1));
    const progress = survivor ? { ...survivor.progress, level: 1, xp: 0 }
      : rpg.createProgress(adminRun ? undefined : allocation);
    const classId = survivor?.classId ?? null;
    const stats = village.applyClass(rpg.getStats(progress), classId);
    const selectedDifficulty = elements["run-difficulty"].querySelector("input:checked")?.value;
    const difficulty = normalizeDifficulty(survivor?.difficulty ?? (adminRun ? "easy" : selectedDifficulty));
    return { random: randomFrom(seeds[0]), floorSeeds: seeds.slice(1), gearSlotMilestones: 0,
      gold: survivor?.gold ?? 0, seconds: 0, cleared: 0,
      rewards: survivor?.rewards ?? [], totalClears: survivor?.totalClears ?? 0, nextRewardId: survivor?.nextRewardId ?? 0,
      trials: [], progress, stats, classId, difficulty, quests: [], villageVisits: {}, nextWard: 0, nextPower: 0 };
  }

  function newRun(jumpFloor) {
    adminRun = jumpFloor !== undefined;
    runAccount = campaign?.userId() ?? null;
    run = createRun();
    renderGear();
    enterFloor(jumpFloor ?? 1, run.stats.maxHp);
  }

  function viewFloor(number, data, health, mode, damageMultiplier = 1) {
    const enemies = data.enemies.map((enemy, index) => createEnemy(
      enemy.kind === "boss" ? { ...enemy, bossProfile: data.bossProfile } : enemy, index, number, damageMultiplier));
    const pendingBoss = data.kind === "boss" ? enemies.find((enemy) => enemy.kind === "boss") : undefined;
    return {
      floor: number,
      kind: data.kind, theme: data.theme, region: data.region, revealed: false,
      map: { width: data.width, height: data.height },
      facility: data.facility ?? null,
      elevation: data.elevation ?? null,
      player: createPlayer(health, run?.stats ?? previewStats, data.spawn),
      enemies: pendingBoss ? enemies.filter((enemy) => enemy !== pendingBoss) : enemies,
      pendingBoss,
      obstacles: data.obstacles,
      terrain: (data.terrain ?? []).map((surface) => ({ ...surface, status: "idle" })),
      items: data.items.map((item) => ({ ...item, collected: false, active: item.kind !== "exit" })),
      hazard: data.hazard, hazardTiles: [], bossTargets: [], bossShockCooldown: 0, projectiles: [], playerProjectiles: [],
      pendingPlayerHits: [],
      timeLimit: data.timeLimit, alarm: false, patrolsArrived: false, hitCount: 0,
      bossPhaseTwo: false, bossFirstRelease: false, bossOverdrive: false, overdriveReleased: false,
      bossSignatureIndex: 0, shockBursts: 0, shockHits: 0,
      mortarTargets: [],
      ward: 0, overclock: 0,
      wave: 1, waveArrival: 0, effects: [], cameraShake: 0, cameraShakeEnabled: !reducedMotion,
      elapsed: 0, revealTimer: 0, usesBaseDamage: true, enemyScalingVersion: currentEnemyScalingVersion, mode,
    };
  }

  function awardGearSlots(activeRun, floor) {
    const reached = Math.floor(floor / 100);
    const previous = activeRun.gearSlotMilestones ?? 0;
    if (reached <= previous) return false;
    const extraGearSlots = [...(activeRun.progress.extraGearSlots ?? [])];
    for (let milestone = previous + 1; milestone <= reached; milestone++) {
      const seed = (activeRun.floorSeeds[milestone * 100 - 1] ?? milestone) ^ 0x4dad31c2;
      const index = Math.floor(randomFrom(seed)() * rpg.slots.length);
      extraGearSlots.push(rpg.slots[index].id);
    }
    activeRun.gearSlotMilestones = reached;
    activeRun.progress = { ...activeRun.progress, extraGearSlots };
    return true;
  }

  function enterFloor(number, health, routeId) {
    clearInput();
    elements["entry-continue"].hidden = true;
    if (awardGearSlots(run, number)) renderGear();
    saveCheckpoint(number, health, routeId);
    if (content.isShelterFloor(number)) {
      openShelter(number, health);
      return;
    }
    const floorSeed = run.floorSeeds[number - 1] ?? crypto.getRandomValues(new Uint32Array(1))[0];
    stage = content.createFloor(number, randomFrom(floorSeed), "combat", {}, { seed: floorSeed });
    const routeEffects = content.routes.find(({ id }) => id === routeId)?.effects ?? {};
    state = viewFloor(number, stage, health, "playing", routeEffects.enemyDamageMultiplier);
    state.routeId = routeId;
    state.routeEffects = routeEffects;
    state.ward = run.nextWard + (routeEffects.ward ?? 0);
    state.overclock = run.nextPower;
    run.nextWard = 0;
    run.nextPower = 0;
    if (state.hazard === "sparks") {
      const locations = [
        [0.2, 0.37], [0.38, 0.56], [0.55, 0.25], [0.31, 0.73], [0.64, 0.67], [0.81, 0.47], [0.82, 0.83],
      ].map(([x, y]) => ({ x: state.map.width * x, y: state.map.height * y }))
        .filter(({ x, y }) => walkable(x, y, 0.84));
      const offset = Math.floor(run.random() * Math.max(1, locations.length));
      state.sparkLocations = locations.slice(offset).concat(locations.slice(0, offset));
      state.sparkCycle = -1;
    }
    installCombatExit();
    installBossGate();
    renderFloorSteps();
    if (stage.rolls.length) startEntry();
    else beginFloor();
    syncHUD();
  }

  function installCombatExit(occupants) {
    const position = content.combatExit(stage, occupants);
    const marker = position ?? stage.spawn;
    state.gateMarker = { ...marker, type: "departure", active: false, openProgress: 0 };
    state.obstacles = state.obstacles.filter((wall) => !wall.gateDecor);
    if (position) state.obstacles.push(...content.exitGateWalls(position));
    state.items = state.items.filter((entry) => entry.kind !== "exit");
  }

  function saveCheckpoint(floor, health, route, scene) {
    if (adminRun) return false;
    const { random, stats, floorSeeds, ...data } = run;
    try {
      const checkpoint = { floor, health, route, randomSeed: random.snapshot(), scene,
        run: { ...data, floorSeeds: [...floorSeeds] } };
      if (campaign) campaign.save(checkpointKey, runAccount, checkpoint);
      else localStorage.setItem(checkpointKey, JSON.stringify(checkpoint));
      return true;
    } catch {
      return false;
    }
  }

  function readCheckpoint() {
    try {
      const saved = campaign ? campaign.read(checkpointKey) : JSON.parse(localStorage.getItem(checkpointKey));
      if (!saved?.run?.progress?.build || !Array.isArray(saved.run.rewards) || !Array.isArray(saved.run.floorSeeds) ||
          !Number.isInteger(saved.floor) || saved.floor < 1 || saved.floor > content.floorCount) return null;
      return saved;
    } catch {
      return null;
    }
  }

  function hasSavedScene(saved) {
    const scene = saved.scene;
    const snapshot = scene?.state;
    return scene?.version === 1 && snapshot?.floor === saved.floor &&
      scene.stage?.width > 0 && scene.stage?.height > 0 && snapshot.map?.width > 0 && snapshot.map?.height > 0 &&
      dialogModes.has(snapshot.mode) && Number.isFinite(snapshot.player?.x) && Number.isFinite(snapshot.player?.y) &&
      Number.isFinite(snapshot.player?.hp) && Array.isArray(snapshot.enemies) &&
      (snapshot.mode !== "rolling" || (Array.isArray(snapshot.entryRolls) && ["throw", "settle", "open"].includes(snapshot.entryPhase))) &&
      (snapshot.mode !== "gear" || snapshot.rewardOffer?.candidates?.length > 0) &&
      (snapshot.mode !== "branch" || (Array.isArray(snapshot.branchOffers) && snapshot.branchOffers.length > 0 &&
        snapshot.branchOffers.every((id) => content.routes.some((route) => route.id === id))));
  }

  function migrateSceneDifficulty(scene) {
    for (const [index, enemy] of scene.enemies.entries()) {
      if (!enemy.patternCount) Object.assign(enemy, enemyPatterns(scene.floor, enemy.id ?? index));
    }
    if (scene.usesBaseDamage) return;
    const legacy = { easy: { damage: 1, health: 1 }, normal: { damage: 1.12, health: 1.2 },
      hard: { damage: 1.28, health: 1.45 } }[run.difficulty];
    if (legacy.damage !== 1) {
      for (const entries of [scene.enemies, scene.projectiles, scene.mortarTargets, scene.player.pendingHits]) {
        for (const entry of entries ?? []) {
          if (Number.isFinite(entry.damage)) entry.damage = Math.round(entry.damage / legacy.damage);
        }
      }
    }
    const ratio = difficultyRules().health / legacy.health;
    if (ratio !== 1) {
      for (const enemy of scene.enemies) {
        const maxHp = Math.max(1, Math.round(enemy.maxHp * ratio));
        if (enemy.hp > 0) enemy.hp = Math.max(1, Math.round(enemy.hp * maxHp / enemy.maxHp));
        enemy.maxHp = maxHp;
      }
    }
    scene.usesBaseDamage = true;
  }

  function restoreScene({ stage: savedStage, state: savedState }) {
    clearInput();
    elements["entry-continue"].hidden = true;
    notify(null);
    stage = savedStage;
    state = savedState;
    if (state.player.maxHp !== run.stats.maxHp) updateProgress(run.progress, true);
    // Resumed fights keep the same curve for reinforcements as for their saved enemies.
    state.enemyScalingVersion ??= state.gradualFloorScaling ? 1 : 0;
    migrateSceneDifficulty(state);
    if (!state.shelter && state.gateMarker?.type !== "departure") {
      installCombatExit([state.player, ...livingEnemies()]);
    }
    if (state.pendingBoss && (!state.bossGate ||
        (!state.bossGate.embedded && state.bossArrivalAt === undefined))) {
      installBossGate();
    }
    state.cameraShakeEnabled = !reducedMotion;
    renderFloorSteps();
    switch (state.mode) {
      case "rolling":
        presentEntry();
        break;
      case "gear":
        presentReward(state.rewardOffer, run.selectedReward?.id);
        break;
      case "branch":
        chooseRoute(state.branchOffers);
        break;
      default:
        enterPlayableScene();
        break;
    }
    syncHUD();
  }

  function restoreCheckpoint(saved) {
    adminRun = false;
    runAccount = campaign?.userId() ?? null;
    try {
      const { storyChoices, scenesSeen, localPlans, ...runData } = saved.run;
      const equipped = new Set(runData.progress.gearIds);
      let legacyRecovery = 0;
      const inventory = runData.rewards.map((entry) => {
        if (entry.kind !== "gear") return entry;
        if (equipped.delete(entry.item.id)) legacyRecovery += entry.item.bonus?.healOnKill ?? 0;
        const item = rewards.storedGear(entry.item);
        const version = item.id.lastIndexOf("@");
        rpg.rewardGear({ ...item, id: item.id.slice(0, version) });
        return { ...entry, item };
      });
      const owned = inventory.filter(({ kind }) => kind === "gear").map(({ item }) => item.id);
      const progress = rpg.gainStat(rpg.removeGear(runData.progress, owned), "healOnKill", legacyRecovery);
      run = { ...runData, progress, rewards: inventory, difficulty: normalizeDifficulty(runData.difficulty),
        previewComplete: Boolean(runData.previewComplete) && saved.floor >= previewFloorLimit,
        classId: runData.classId ?? null, quests: village.migrateQuests(runData.quests), villageVisits: runData.villageVisits ?? {},
        random: randomFrom(saved.randomSeed), stats: village.applyClass(rpg.getStats(progress), runData.classId) };
      awardGearSlots(run, saved.floor);
      renderGear();
      if (hasSavedScene(saved)) {
        restoreScene(saved.scene);
      } else {
        const health = Math.min(run.stats.maxHp, Math.max(1, saved.health ?? run.stats.maxHp));
        enterFloor(saved.floor, health, saved.route);
      }
      return true;
    } catch {
      return false;
    }
  }

  function refreshAudioUI() {
    const playing = audio.active();
    elements["audio-toggle"].setAttribute("aria-pressed", String(playing));
    setText("audio-toggle", playing ? "음악 켬" : "음악 끔");
    setText("music-track", playing ? trackName : "");
    elements["music-track"].hidden = !playing || !trackName;
  }

  function syncMusic() {
    if (state.mode === "playing") {
      if (state.shelter) {
        trackName = audio.cue("shelter");
      } else {
        const boss = state.kind === "boss" && !state.pendingBoss;
        const roster = livingEnemies().map((enemy) => enemy.kind + (enemy.elite ? " elite" : "")).sort();
        const phase = boss ? (state.bossPhaseTwo ? 1 : 0) + (state.bossOverdrive ? 1 : 0) : state.wave - 1 + Number(state.alarm);
        trackName = audio.cue(boss ? "boss" : state.theme, { theme: state.theme, floor: state.floor, foes: roster.join("/"), phase });
      }
    } else {
      const menus = { title: "title", menu: "title", rolling: "entry", shelter: "shelter", tutorial: state.shelter ? "shelter" : "entry",
        gear: "reward", branch: "reward", defeat: "defeat", victory: "victory" };
      trackName = audio.cue(menus[state.mode]);
    }
    refreshAudioUI();
  }

  function clearInput() {
    keys.clear();
    touchPointers.clear();
    attackPointer = null;
    attackPointerPosition = null;
  }

  function hasRunDialog() {
    return elements["status-dialog"].open || elements["pause-dialog"].open;
  }

  function canOpenRunDialog() {
    return Boolean(run) && dialogModes.has(state.mode) && !window.TowerAdmin?.isOpen();
  }

  function setDetailList(name, entries) {
    elements[name]?.replaceChildren(...entries.flatMap(([label, value]) => {
      const term = document.createElement("dt");
      const detail = document.createElement("dd");
      term.textContent = label;
      detail.textContent = value;
      return [term, detail];
    }));
  }

  function renderStatusItems(name, entries, describe, emptyText) {
    const list = elements[name];
    if (!list) return;
    if (!entries.length) {
      const row = document.createElement("li");
      row.className = "pack-empty";
      row.textContent = emptyText;
      list.replaceChildren(row);
      return;
    }

    list.replaceChildren(...entries.map((entry, index) => {
      const row = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pack-item";
      button.disabled = !packAvailable();
      const title = document.createElement("strong");
      title.textContent = entry.item.title;
      const detail = document.createElement("small");
      detail.textContent = describe(entry.item);
      button.append(title, detail);
      button.addEventListener("click", () => {
        if (!elements["status-dialog"].open || !useOwnedReward(entry)) return;
        renderStatusDialog();
        if (elements["status-item-feedback"]) {
          setText("status-item-feedback", entry.item.title + (entry.kind === "gear" ? " 장착" : " 사용"));
        }
        const remaining = list.querySelectorAll("button:enabled");
        const next = remaining[Math.min(index, remaining.length - 1)] ?? elements["status-close"];
        next.focus({ preventScroll: true });
      });
      row.append(button);
      return row;
    }));
  }

  function renderStatusDialog() {
    syncAutoEquipSettings();
    const player = state.player;
    const progress = run.progress;
    const weapon = village.weaponFor(run.classId);
    const battleWeapon = playerWeapons[player.weapon] ?? playerWeapons.sword;
    const route = state.routeEffects ?? {};
    setDetailList("status-summary", [
      ["현재 층", state.floor + "층"], ["난이도", difficultyRules().name],
      ["직업", village.classById(run.classId)?.title ?? "등반가"], ["레벨", "Lv. " + progress.level],
      ["체력", Math.ceil(player.hp) + " / " + player.maxHp], ["소지 금화", goldText(run.gold) + " 금화"],
      ["보호막", String(Math.ceil(state.ward))],
    ]);
    const equipped = rpg.equippedBySlot(progress);
    setDetailList("status-gear", [["전투 무기", weapon.label + " · " + weapon.attackLabel],
      ...rpg.slots.flatMap(({ id, title }) => {
        const items = equipped.get(id) ?? [];
        return items.length ? items.map((item, index) =>
          [title + " " + (index + 1) + " / " + rpg.gearSlotCapacity(progress, id), [item.title, item.tag].filter(Boolean).join(" · ")])
          : [[title + " 0 / " + rpg.gearSlotCapacity(progress, id), "비어 있음"]];
      })]);
    const bag = packEntries(equipped);
    if (elements["status-auto-equip"]) elements["status-auto-equip"].disabled = !packAvailable();
    renderStatusItems("status-available-gear", bag.filter(({ kind }) => kind === "gear"), (item) => {
      const slot = rpg.slots.find(({ id }) => id === item.slot);
      const items = equipped.get(item.slot) ?? [];
      const replacement = items.length >= rpg.gearSlotCapacity(run.progress, item.slot) ? items[0].title + " 교체" : "";
      return [slot?.title ?? "장비", item.tag, replacement].filter(Boolean).join(" · ");
    }, "가방에 장비가 없습니다.");
    renderStatusItems("status-usable-items", bag.filter(({ kind }) => kind === "supply"),
      describeSupply, "사용할 품목이 없습니다.");
    setDetailList("status-stats", [
      ...rpg.attributes.map(({ id, title }) => [title, statValue(id, (progress.build[id] ?? 0) + (progress.earnedAttributes?.[id] ?? 0))]),
      ["기본 타격", statValue("damage", currentAttackDamage(battleWeapon, route))],
      ["사거리", statValue("attackRange", currentAttackRange(battleWeapon, route))],
      ["공격 간격", statValue("attackCooldown", currentAttackInterval(battleWeapon, route))],
      ["대쉬 재사용", statValue("dashCooldown", currentDashCooldown(route))],
      ["이동 속도", statValue("speed", currentMoveSpeed(route))],
      ["처치 시 회복", statValue("healOnKill", killRecovery()) + " / " + rpg.killRecoveryCap],
      ["받는 피해 감소", statValue("damageReduction", currentDamageReduction(route))],
    ]);
    const quests = run.quests.map((quest) => {
      const entry = document.createElement("li");
      const title = document.createElement("strong");
      const progressText = document.createElement("span");
      title.textContent = quest.title;
      progressText.textContent = village.questReady(quest) ? "완료 · 보상 수령 가능" : "진행 중 · " + quest.progress + " / " + quest.goal.count;
      entry.append(title, progressText);
      return entry;
    });
    if (!quests.length) {
      const empty = document.createElement("li");
      empty.textContent = "진행 중인 의뢰가 없습니다.";
      quests.push(empty);
    }
    elements["status-quests"].replaceChildren(...quests);
  }

  function toggleRunDialog(dialog) {
    if (dialog.open) {
      if (dialog === elements["pause-dialog"] && elements["settings-panel"]?.hidden === false) {
        showPauseSettings(false);
        return;
      }
      dialog.close();
      return;
    }
    if (!canOpenRunDialog() || hasRunDialog()) return;
    dialogFocus.set(dialog, document.activeElement);
    clearInput();
    if (dialog === elements["status-dialog"]) {
      if (elements["status-item-feedback"]) setText("status-item-feedback", "");
      renderStatusDialog();
    } else {
      showPauseSettings(false);
      elements["pause-save-error"].hidden = true;
      setText("pause-exit", adminRun ? "나가기" : "저장하고 나가기");
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function returnFromDialog({ currentTarget }) {
    const focus = dialogFocus.get(currentTarget);
    dialogFocus.delete(currentTarget);
    if (hasRunDialog()) return;
    clearInput();
    if (focus?.isConnected && !focus.closest("[hidden]")) focus.focus({ preventScroll: true });
  }

  function panel({ kicker, title, copy, options = [], primary, activate, questCards }) {
    clearInput();
    setText("overlay-kicker", kicker);
    setText("overlay-title", title);
    setText("overlay-copy", copy);
    elements["build-editor"].hidden = state.mode !== "menu";
    elements["gear-compare"].hidden = state.mode !== "gear";
    elements.overlay.dataset.mode = state.mode;
    shell.dataset.appMode = state.mode;
    canvas.tabIndex = -1;
    if (state.mode === "title") canvas.setAttribute("aria-hidden", "true");
    else canvas.removeAttribute("aria-hidden");
    elements.overlay.scrollTop = 0;
    elements["game-stage"].dataset.mode = state.mode;
    const choices = questCards ? questCards.map(renderQuestCard) : options.map(({ id, title, description, detail, choose, rpgChoice, rarity, disabled, icon, price }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "route-choice";
      if (id) button.dataset.choice = id;
      if (state.mode === "gear") button.setAttribute("aria-pressed", "false");
      if (rpgChoice) button.classList.add("rpg-choice");
      if (rarity) button.dataset.rarity = rarity;
      button.disabled = Boolean(disabled);
      if (icon) {
        const emblem = document.createElement("span");
        emblem.className = "choice-icon";
        emblem.setAttribute("aria-hidden", "true");
        emblem.textContent = icon;
        button.append(emblem);
      }
      for (const [tag, text] of [["strong", title], ["span", description], ["small", detail]]) {
        if (!text) continue;
        const part = document.createElement(tag);
        if (tag === "small") part.className = "choice-meta";
        part.textContent = text;
        button.append(part);
      }
      if (price) {
        const priceLabel = document.createElement("span");
        priceLabel.className = "choice-price";
        priceLabel.textContent = price;
        button.append(priceLabel);
      }
      button.addEventListener("click", choose);
      return button;
    });
    elements["overlay-choices"].replaceChildren(...choices);
    action = activate;
    elements["primary-action"].hidden = !primary;
    elements["primary-action"].disabled = false;
    if (primary) setText("primary-action", primary);
    elements.overlay.hidden = false;
    renderPack();
    syncMusic();
    setText("live-status", title);
    const firstOption = elements["overlay-choices"].querySelector(questCards ? ".quest-action-primary:enabled" : "button:enabled");
    const focusTarget = firstOption ?? (primary ? elements["primary-action"] : elements.overlay);
    if (focusTarget === elements.overlay) focusTarget.tabIndex = -1;
    focusTarget.focus({ preventScroll: true });
  }

  function remainingPoints() {
    return rpg.startingPoints - Object.values(allocation).reduce((total, points) => total + points, 0);
  }

  function setupTitle(menu = false) {
    adminRun = false;
    run = undefined;
    stage = null;
    state = viewFloor(1, entrance, previewStats.maxHp, "title");
    elements["entry-continue"].hidden = true;
    elements.overlay.dataset.titleMenu = String(menu);
    notify(null);
    renderGear();
    renderFloorSteps();
    syncHUD();
    const account = menu ? campaign?.menu(checkpointKey) : null;
    const checkpoint = menu && !account?.blocked ? readCheckpoint() : null;
    const options = [];
    if (checkpoint) options.push({
      id: "resume", title: "이어하기", description: checkpoint.floor + (hasSavedScene(checkpoint) ? "층 저장 지점 · " : "층 입장부터 · ") +
        difficulties[normalizeDifficulty(checkpoint.run.difficulty)].name,
      choose: () => {
        audio.unlock().then(refreshAudioUI);
        if (!restoreCheckpoint(checkpoint)) setupBuild();
      },
    });
    if (menu && !account?.blocked) options.push({
      id: "new-run", title: "새 등반", description: checkpoint ? "1층에 들어가면 새 기록이 저장됩니다." : "능력치 5점을 배분해 전투를 준비합니다.",
      choose: setupBuild,
    });
    options.push(...(account?.options ?? []));
    panel({ kicker: "", title: "Brassen Tower", copy: menu ? account?.message ?? "" : "전투를 돌파하며 탑을 오르는 액션 로그라이크 · 1–" + previewFloorLimit + "층 체험판",
      options, primary: menu ? undefined : "시작",
      activate: () => {
        audio.unlock().then(refreshAudioUI);
        setupTitle(true);
      } });
  }

  function updateBuild() {
    const remaining = remainingPoints();
    setText("build-points", String(remaining));
    for (const row of elements["build-stats"].children) {
      const [minus, plus] = row.querySelectorAll("button");
      const points = allocation[plus.dataset.stat];
      row.querySelector("output").textContent = String(points);
      minus.disabled = points <= 0;
      plus.disabled = remaining <= 0 || points >= rpg.maxStartingPointsPerStat;
    }
    const { maxHp, damage } = rpg.getStats(rpg.createProgress(allocation));
    state.player.hp = maxHp;
    state.player.maxHp = maxHp;
    setText("overlay-copy", "스탯별 최대 " + rpg.maxStartingPointsPerStat + "포인트 · 최대 체력 " + maxHp + " · 공격력 " + damage);
    elements["primary-action"].disabled = remaining > 0;
  }

  function setupBuild() {
    run = undefined;
    rpg.removeGear(rpg.createProgress(), new Set());
    stage = null;
    allocation = Object.fromEntries(rpg.attributes.map(({ id }) => [id, 0]));
    const defaultDifficulty = elements["run-difficulty"].querySelector('input[value="easy"]');
    defaultDifficulty.checked = true;
    state = viewFloor(1, entrance, previewStats.maxHp, "menu");
    notify(null);
    renderGear();
    renderFloorSteps();
    syncHUD();
    panel({
      kicker: "새 등반",
      title: "스탯 배분",
      copy: "",
      primary: "등반 시작",
      activate: () => {
        if (state.mode === "menu" && remainingPoints() === 0) newRun();
      },
    });
    elements["build-stats"].replaceChildren(...rpg.attributes.map(({ id, title, effect }) => {
      const row = document.createElement("div");
      row.className = "build-stat";
      const info = document.createElement("div");
      const label = document.createElement("strong");
      label.textContent = title;
      const detail = document.createElement("small");
      detail.textContent = effect;
      info.append(label, detail);
      const createStep = (step) => {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.stat = id;
        button.dataset.step = String(step);
        button.textContent = step > 0 ? "+" : "−";
        button.setAttribute("aria-label", title + (step > 0 ? " 올리기" : " 내리기"));
        return button;
      };
      const value = document.createElement("output");
      value.setAttribute("aria-label", title + " 투자 포인트");
      row.append(info, createStep(-1), value, createStep(1));
      return row;
    }));
    updateBuild();
    defaultDifficulty.focus({ preventScroll: true });
  }

  function enterPlayableScene() {
    state.mode = "playing";
    state.revealed = true;
    shell.dataset.appMode = state.mode;
    elements["game-stage"].dataset.mode = state.mode;
    elements.overlay.hidden = true;
    renderPack();
    syncMusic();
    setText("live-status", stage.title + ". " + stage.objective);
    canvas.removeAttribute("aria-hidden");
    canvas.tabIndex = 0;
    canvas.focus({ preventScroll: true });
  }

  function setEntryTiming() {
    state.reducedMotion = reducedMotion;
    state.entryElapsed = 0;
    state.entryTicks = 0;
    state.entrySettleAt = reducedMotion ? 0 : 1780;
    state.entryOpenAt = state.entrySettleAt;
    state.entryDuration = state.entryOpenAt + (reducedMotion ? 180 : 550);
    state.entryPhase = "throw";
  }

  function startEntry() {
    state.mode = "rolling";
    state.entryRolls = stage.rolls;
    setEntryTiming();
    presentEntry();
  }

  function presentEntry() {
    shell.dataset.appMode = state.mode;
    elements["game-stage"].dataset.mode = state.mode;
    elements.overlay.hidden = true;
    elements.notification.hidden = true;
    renderPack();
    syncMusic();
    setText("live-status", state.kind === "boss" ? "보스전 주사위 굴리는 중" : "주사위 굴리는 중");
    canvas.removeAttribute("aria-hidden");
    canvas.tabIndex = 0;
    canvas.focus({ preventScroll: true });
    if (state.entryPhase === "settle" || (state.entryPhase === "throw" && state.reducedMotion)) {
      settleEntry();
    } else if (state.entryPhase === "open") {
      setText("live-status", "전투 입구가 열립니다.");
    }
  }

  function settleEntry() {
    state.entryPhase = "settle";
    state.entryElapsed = state.entrySettleAt;
    const button = elements["entry-continue"];
    button.hidden = false;
    const entry = state.kind === "boss" ? "보스전. " : "";
    setText("live-status", entry + "주사위가 멈췄습니다. 스페이스바를 누르거나 전투 시작을 선택하세요.");
    if (!window.TowerAdmin?.isOpen()) button.focus({ preventScroll: true });
  }

  function openEntry() {
    if (state.mode !== "rolling" || state.entryPhase !== "settle" || window.TowerAdmin?.isOpen()) return;
    if (state.floor === 1 && pendingCoach() === "dice") {
      elements["coach-next"].focus({ preventScroll: true });
      return;
    }
    state.entryPhase = "open";
    state.entryDuration = state.entryOpenAt + (reducedMotion ? 180 : 550);
    clearInput();
    elements["entry-continue"].hidden = true;
    setText("live-status", "전투 입구가 열립니다.");
    canvas.focus({ preventScroll: true });
  }

  function advanceEntry(gap) {
    if (state.entryPhase === "settle") return;
    state.entryElapsed += Math.min(65, gap);
    if (state.entryPhase === "open") {
      if (state.entryElapsed >= state.entryDuration) beginFloor();
      return;
    }
    const count = Math.min(state.entryRolls.length, dieRebounds.length);
    while (!state.reducedMotion && state.entryTicks < count &&
        state.entryElapsed >= state.entrySettleAt * dieRebounds[state.entryTicks]) {
      audio.dieTick(state.entryTicks);
      state.entryTicks++;
    }
    if (state.entryElapsed >= state.entrySettleAt) settleEntry();
  }

  function beginFloor() {
    state.reducedMotion = false;
    state.revealTimer = reducedMotion ? 0 : 1.05;
    state.cameraShake = reducedMotion ? 0 : 0.14;
    enterPlayableScene();
    const messages = [state.floor === 1 ? "경비대 접근 · 가까이서 공격하세요" : stage.title];
    if (state.pendingBoss) messages.push("선발대를 모두 쓰러뜨리면 보스가 등장합니다");
    if (state.floor === 2 && state.elevation) messages.push("계단으로 상단과 하단을 오갈 수 있습니다");
    if (run.pendingGear) {
      messages.push(run.pendingGear + " 장착");
      run.pendingGear = undefined;
      addEffect("loot", state.player, 0.70);
    }
    const {
      damageBonus, clearGoldBonus, clearXpBonus, dashCooldownMultiplier, entryGold, entryXp,
    } = state.routeEffects;
    if (entryGold) {
      creditGold(entryGold);
      messages.push("입장 금화 +" + goldText(entryGold));
    }
    if (entryXp) {
      const gainedXp = Math.round(entryXp * (1 + run.stats.xpBonus));
      const growth = awardXp(entryXp);
      messages.push("입장 경험치 +" + gainedXp, ...growth);
    }
    if (damageBonus) messages.push("공격력 " + statValue("damage", damageBonus, true));
    if (clearGoldBonus) messages.push("통과 보상 금화 +" + goldText(clearGoldBonus));
    if (clearXpBonus) messages.push("통과 보상 XP +" + clearXpBonus);
    if (dashCooldownMultiplier) {
      messages.push("대쉬 재사용 시간 " + (dashCooldownMultiplier < 1 ? "단축" : "증가"));
    }
    if (state.ward) messages.push("보호막 " + state.ward);
    if (state.overclock) messages.push("공급품 공격력 +" + state.overclock);
    notify(messages.join(" · "));
  }

  function guideForScene() {
    if (!run || adminRun || hasRunDialog()) return [];
    if (state.floor === 1) {
      if (state.mode === "rolling" && state.entryPhase === "settle") return ["dice"];
      if (state.mode === "gear") return ["reward"];
      if (state.mode === "branch") return ["route"];
      if (state.mode === "playing") return state.departure ? ["departure"] : ["movement", "attack", "defense"];
    }
    if (state.mode !== "playing") return [];
    if (state.floor === 2 && !state.combatComplete) return ["status", "pack"];
    if (state.floor === 5 && state.shelter && !state.departure) return ["town"];
    return [];
  }

  function pendingCoach() {
    if (!elements["coach-tip"]) return undefined;
    return guideForScene().find((id) => !hasSeenCoach(id));
  }

  function coachPausesPlay() {
    return state.mode === "playing" && Boolean(pendingCoach());
  }

  function hasSeenCoach(id) {
    if (!seenCoaches.has(id)) {
      let dismissed = false;
      try { dismissed = localStorage.getItem("brassen-coach-" + id) === "1"; } catch {}
      seenCoaches.set(id, dismissed);
    }
    return seenCoaches.get(id);
  }

  function markCoachSeen(id) {
    seenCoaches.set(id, true);
    try { localStorage.setItem("brassen-coach-" + id, "1"); } catch {}
  }

  function positionCoach() {
    if (!coachAnchor) return;
    const tip = elements["coach-tip"];
    const bounds = coachAnchor.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = window.innerHeight;
    tip.hidden = !bounds.width || !bounds.height;
    if (tip.hidden) return;

    const edge = 8;
    const gap = 12;
    const box = tip.getBoundingClientRect();
    const rect = {
      left: Math.max(edge, Math.min(width - edge, bounds.left)),
      right: Math.max(edge, Math.min(width - edge, bounds.right)),
      top: Math.max(edge, Math.min(height - edge, bounds.top)),
      bottom: Math.max(edge, Math.min(height - edge, bounds.bottom)),
    };
    const centerX = (rect.left + rect.right) / 2;
    const centerY = (rect.top + rect.bottom) / 2;
    const options = {
      top: { x: centerX - box.width / 2, y: rect.top - gap - box.height },
      bottom: { x: centerX - box.width / 2, y: rect.bottom + gap },
      left: { x: rect.left - gap - box.width, y: centerY - box.height / 2 },
      right: { x: rect.right + gap, y: centerY - box.height / 2 },
    };
    const order = activeCoach === "pack" && bounds.top < height && bounds.bottom > 0
      ? ["left", "right", "top", "bottom"] : ["top", "bottom", "left", "right"];
    const fits = {
      top: options.top.y >= edge,
      bottom: options.bottom.y + box.height <= height - edge,
      left: options.left.x >= edge,
      right: options.right.x + box.width <= width - edge,
    };
    const side = order.find((candidate) => fits[candidate]) ?? (centerY >= height / 2 ? "top" : "bottom");
    const x = Math.max(edge, Math.min(width - box.width - edge, options[side].x));
    const y = Math.max(edge, Math.min(height - box.height - edge, options[side].y));
    const vertical = side === "top" || side === "bottom";
    const offset = vertical ? centerX - x : centerY - y;
    const limit = (vertical ? box.width : box.height) - 12;
    tip.dataset.side = side;
    tip.style.setProperty("--coach-left", x + "px");
    tip.style.setProperty("--coach-top", y + "px");
    tip.style.setProperty("--coach-arrow", Math.max(12, Math.min(limit, offset)) + "px");
  }

  function refreshCoach() {
    const tip = elements["coach-tip"];
    if (!tip) return;
    const remaining = guideForScene().filter((id) => !hasSeenCoach(id));
    const id = remaining[0];
    if (id === activeCoach) return;
    coachAnchor?.classList.remove("coach-target");
    coachAnchor = undefined;
    activeCoach = id;
    tip.hidden = true;
    if (!id) {
      delete tip.dataset.guide;
      return;
    }
    const step = coach[id];
    const touch = window.matchMedia?.("(pointer: coarse)")?.matches;
    coachAnchor = document.querySelector((touch && step.touch) || step.target);
    if (!coachAnchor) return;
    coachAnchor.classList.add("coach-target");
    tip.dataset.guide = id;
    setText("coach-next", remaining.length > 1 ? "다음" : "확인");
    setText("coach-text", (touch && step.touchText) || step.text);
    positionCoach();
    if (!tip.hidden && (state.mode === "playing" || state.mode === "rolling")) {
      clearInput();
      elements["coach-next"].focus({ preventScroll: true });
    }
  }

  function nextCoach() {
    if (!activeCoach) return;
    const previous = coachAnchor;
    markCoachSeen(activeCoach);
    refreshCoach();
    if (coachAnchor) {
      const rect = coachAnchor.getBoundingClientRect();
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        coachAnchor.scrollIntoView({ block: "nearest" });
        positionCoach();
      }
    } else if (state.mode === "playing") {
      canvas.focus({ preventScroll: true });
    } else if (previous?.matches("button, summary")) {
      previous.focus({ preventScroll: true });
    }
  }

  function openShelter(floor, health) {
    const seed = run.floorSeeds[floor - 1];
    const roll = randomFrom(seed);
    const plan = floor <= previewFloorLimit ? window.BrassenMapPlanner?.plan({ floor, seed, kind: "shelter", theme: "shelter",
      macro: 1 + Math.floor(roll() * 6), placement: 1 + Math.floor(roll() * 4), minor: 1 + Math.floor(roll() * 4) }) : null;
    const landing = shelter.create(floor, plan, { seed });
    stage = {
      ...landing, region: content.getRegion(floor), hazard: "none",
      objective: floor % 10 === 5 ? "장비를 정비하거나 의뢰를 받은 뒤 출발하세요." : "휴식하거나 장비를 정비한 뒤 출발하세요.",
    };
    state = viewFloor(floor, stage, health, "playing");
    state.landing = landing.fixture;
    state.shelter = landing;
    state.stations = landing.stations;
    notify(null);
    renderFloorSteps();
    enterPlayableScene();
    syncHUD();
  }

  function livingEnemies() {
    return state.enemies.filter((enemy) => enemy.hp > 0);
  }

  function renderFloorSteps() {
    const limit = adminRun ? content.floorCount : Math.max(previewFloorLimit, state.floor);
    const start = Math.max(1, Math.min(state.floor - 1, limit - 3));
    elements["floor-steps"].replaceChildren(...Array.from({ length: 4 }, (_, index) => {
      const floor = start + index;
      const step = document.createElement("span");
      step.className = "floor-step";
      step.textContent = floor + "층";
      if (floor <= (run?.cleared ?? 0)) {
        step.dataset.state = "cleared";
        step.setAttribute("aria-label", floor + "층 통과");
      } else if (floor === state.floor) {
        step.dataset.state = "current";
        step.setAttribute("aria-current", "step");
      } else {
        step.dataset.state = "locked";
      }
      return step;
    }));
  }

  function mapPolygon(context, points, fill, stroke) {
    context.beginPath();
    context.moveTo(...points[0]);
    for (const point of points.slice(1)) context.lineTo(...point);
    context.closePath();
    if (fill) {
      context.fillStyle = fill;
      context.fill();
    }
    if (stroke) {
      context.strokeStyle = stroke;
      context.stroke();
    }
  }

  function paintMinimapBackground(context, box) {
    const { width: cols, height: rows } = state.map;
    const unit = Math.min((box.width - 10) / (cols + rows), (box.height - 8) / (0.50 * (cols + rows)));
    const point = (x, y) => [box.width / 2 + (x - y - (cols - rows) / 2) * unit,
      box.height / 2 + (x + y - (cols + rows) / 2) * unit * 0.50];
    const shape = (x, y, w, h) => [point(x, y), point(x + w, y), point(x + w, y + h), point(x, y + h)];
    context.lineWidth = 1;
    mapPolygon(context, shape(0, 0, cols, rows), "#263d35", "#718e7e");
    const groundColors = { water: "#287b80", bridge: "#9d9f79", conduit: "#816e38", vent: "#764b36" };
    for (const { x, y, w, h, kind, status } of state.terrain) {
      const color = status === "active" ? "#ffd57d" : groundColors[kind];
      mapPolygon(context, shape(x - w / 2, y - h / 2, w, h), color);
    }
    if (state.elevation) {
      for (const { x, y, w, h } of state.elevation.decks) {
        mapPolygon(context, shape(x - w / 2, y - h / 2, w, h), "#536e70", "#9cb6a5");
      }
      for (const { x, y, w, h } of state.elevation.stairs) {
        mapPolygon(context, shape(x - w / 2, y - h / 2, w, h), "#e6b56f");
      }
    }
    for (const block of state.obstacles) {
      mapPolygon(context, shape(block.x - block.w / 2, block.y - block.h / 2, block.w, block.h),
        block.fixture ? "#9b845e" : block.structural ? "#566c71" : "#83917c",
        block.fixture ? "#cfb88b" : block.structural ? "#97b2b7" : null);
    }
    return { point };
  }

  function drawMinimap() {
    if (!state.revealed) return;
    const map = elements.minimap;
    const context = map.getContext("2d");
    if (!context) return;
    const box = map.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(box.width * dpr);
    const height = Math.round(box.height * dpr);
    if (width < 20 || height < 20) return;
    if (map.width !== width || map.height !== height) {
      map.width = width;
      map.height = height;
    }
    if (minimapBackground?.state !== state || minimapBackground.boxWidth !== box.width ||
        minimapBackground.boxHeight !== box.height || minimapBackground.dpr !== dpr ||
        minimapBackground.obstacles !== state.obstacles || minimapBackground.terrain !== state.terrain ||
        state.terrain.some((surface, index) => (surface.status === "active") !== minimapBackground.hazards[index])) {
      const image = minimapBackground?.image ?? document.createElement("canvas");
      image.width = width;
      image.height = height;
      const background = image.getContext("2d");
      background.setTransform(dpr, 0, 0, dpr, 0, 0);
      const projection = paintMinimapBackground(background, box);
      minimapBackground = {
        state, image, boxWidth: box.width, boxHeight: box.height, dpr,
        obstacles: state.obstacles, terrain: state.terrain,
        hazards: state.terrain.map((surface) => surface.status === "active"),
        ...projection,
      };
    }
    const { image, point } = minimapBackground;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.lineWidth = 1;
    for (const enemy of state.enemies) {
      if (enemy.hp <= 0) continue;
      const [x, y] = point(enemy.x, enemy.y);
      if (enemy.gateGuard) {
        mapPolygon(context, [[x - 3, y - 3], [x + 3, y - 3], [x + 2.5, y + 1], [x, y + 4.5], [x - 2.5, y + 1]],
          "#ffdd89", "#513a25");
        continue;
      }
      const size = enemy.kind === "boss" || enemy.marked ? 4 : 2;
      mapPolygon(context, [[x, y - size - 1], [x + size, y + size], [x - size, y + size]],
        enemy.marked ? "#ffd482" : ["sentry", "marksman", "mortar", "saboteur"].includes(enemy.kind) ? "#ef9af0" : "#f08c75");
    }
    const gate = state.gateMarker ?? state.stations?.find(({ kind }) => kind === "departure");
    if (gate) {
      const [x, y] = point(gate.x, gate.y);
      const open = state.shelter || gate.active;
      context.strokeStyle = open ? "#c5f7ae" : "#c1cbb9";
      if (open) {
        context.fillStyle = "#9ad879";
        context.fillRect(x - 3, y - 3, 6, 6);
      }
      context.strokeRect(x - 3, y - 3, 6, 6);
    }
    for (const item of state.items) {
      if (item.collected) continue;
      const [x, y] = point(item.x, item.y);
      mapPolygon(context, [[x, y - 4], [x + 4, y], [x, y + 4], [x - 4, y]], "#ffda8b", "#553c28");
    }
    const [x, y] = point(state.player.x, state.player.y);
    context.beginPath();
    context.arc(x, y, 3.4, 0, Math.PI * 2);
    context.fillStyle = "#90fbe0";
    context.fill();
    context.strokeStyle = "#123032";
    context.stroke();
  }

  function updateRunIndicators() {
    const active = state.revealed && state.mode === "playing" && !state.shelter;
    const hazard = state.revealed && state.hazard !== "none" ? stage.rule : "";
    setText("hazard-label", hazard);
    const tiers = state.revealed ? state.elevation : null;
    elements["elevation-label"].hidden = !tiers;
    elements["elevation-legend"].hidden = !tiers;
    if (tiers) {
      const z = elevationAt(state.player);
      const level = z < 0.04 ? "lower" : z > tiers.height - 0.04 ? "upper" : "stairs";
      setText("elevation-label", { lower: "하단", upper: "상단", stairs: "계단" }[level]);
      elements["elevation-label"].dataset.elevation = level;
      elements["elevation-label"].title = tiers.title;
    } else {
      setText("elevation-label", "");
      elements["elevation-label"].removeAttribute("data-elevation");
      elements["elevation-label"].removeAttribute("title");
    }
    const timer = elements["timer-label"];
    timer.hidden = !active || !state.timeLimit;
    if (!timer.hidden) {
      const left = Math.max(0, Math.ceil(state.timeLimit - state.elapsed));
      timer.dataset.urgent = String(left <= 12);
      setText("timer-label", state.alarm ? "경보 작동" : "경보까지 " + left + "초");
    }
    let threat = "";
    if (active && state.waveArrival) threat = "증원 접근 중";
    if (active && state.kind === "combat" && !state.waveArrival && state.hitCount === 0) threat = "무피격 +" + goldText(challengeGold) + " 금화";
    if (active && state.bossOverdrive) threat = "과열";
    setText("threat-label", threat);
    elements["threat-label"].hidden = !threat;
    const remaining = state.player.dashCooldown;
    elements["dash-state"].dataset.ready = String(remaining <= 0);
    setText("dash-state", remaining > 0 ? (Math.ceil(remaining * 10) / 10).toFixed(1) + "초" : "준비");
    const parryRemaining = state.player.parryReadyAt - state.elapsed;
    const parryState = parryRemaining > 0 ? "cooldown" : state.player.parryExpiresAt !== null ? "active" : "ready";
    elements["parry-state"].dataset.state = parryState;
    elements["parry-state"].dataset.ready = String(parryState === "ready");
    setText("parry-state", parryState === "cooldown" ? (Math.ceil(parryRemaining * 10) / 10).toFixed(1) + "초"
      : parryState === "active" ? "시도" : "준비");
  }

  function syncHUD() {
    const alive = livingEnemies();
    const maxHp = state.player.maxHp;
    const status = run ? rpg.getLevelStatus(run.progress) : null;
    setText("floor-value", state.floor + " / " + (adminRun ? content.floorCount : Math.max(previewFloorLimit, state.floor)));
    const region = state.revealed ? stage.region?.name ?? "" : "";
    setText("region-label", region);
    elements["region-label"].hidden = !region;
    setText("stage-title", state.revealed ? stage.title : "");
    elements["stage-title"].hidden = !state.revealed;
    const hasStatus = Boolean(run) && dialogModes.has(state.mode);
    elements["status-trigger"].hidden = !hasStatus;
    elements["pause-trigger"].hidden = !hasStatus;
    const objective = state.departure && !state.shelter ? departurePrompt()
      : state.bossArrivalAt !== undefined ? "보스가 관문을 통과하고 있습니다."
      : state.pendingBoss ? "선발대를 모두 쓰러뜨리세요." : stage?.objective;
    setText("objective", state.revealed ? objective : "");
    if (minimapSection.hidden !== !state.revealed) minimapSection.hidden = !state.revealed;
    setText("health-label", Math.ceil(state.player.hp) + " / " + maxHp);
    setText("gold-value", goldText(run?.gold));
    const healthFill = elements["health-fill"];
    const health = state.player.hp / maxHp;
    const healthWidth = health * 100 + "%";
    if (healthFill.style.width !== healthWidth) healthFill.style.width = healthWidth;
    healthFill.classList.toggle("low", health < 0.35);
    setText("hero-label", run ? village.classById(run.classId)?.title ?? "등반가" : "새 등반");
    setText("level-value", status ? "Lv. " + status.level : "Lv. –");
    let xpLabel = "– XP";
    if (status) xpLabel = status.needed === null ? "최고 레벨" : status.current + " / " + status.needed + " XP";
    setText("xp-label", xpLabel);
    const xpPercent = String(Math.round((status?.ratio ?? 0) * 100));
    const xpFill = elements["xp-fill"];
    if (xpFill.style.width !== xpPercent + "%") {
      xpFill.style.width = xpPercent + "%";
      xpFill.closest('[role="progressbar"]')?.setAttribute("aria-valuenow", xpPercent);
    }
    let progress = "교전 " + state.wave + " · 남은 적 " + alive.length;
    if (state.kind === "boss") {
      const boss = state.enemies.find((enemy) => enemy.kind === "boss");
      if (boss) {
        progress = (stage.bossName ?? "수호자") + " " + Math.ceil(boss.hp / boss.maxHp * 100) + "%";
        progress += state.bossPhaseTwo ? " · 2페이즈" : " · 1페이즈";
      } else if (state.pendingBoss) {
        progress = state.bossArrivalAt ? "보스 등장 중" : "선발대 · 남은 적 " + alive.length;
      }
    }
    if (!state.revealed || state.shelter || state.combatComplete) progress = "";
    setText("stage-progress", progress);
    updateRunIndicators();
  }

  function renderGear() {
    const equipped = run ? rpg.equippedBySlot(run.progress) : new Map();
    elements["gear-list"].replaceChildren(...rpg.slots.map((slot) => {
      const items = equipped.get(slot.id) ?? [];
      const box = document.createElement("div");
      box.className = items.length ? "gear-slot" : "gear-slot gear-slot-empty";
      box.dataset.slot = slot.id;
      const emblem = document.createElement("span");
      emblem.className = "gear-icon";
      emblem.textContent = slot.icon;
      emblem.setAttribute("aria-hidden", "true");
      const label = document.createElement("small");
      label.textContent = slot.title + " " + items.length + " / " + rpg.gearSlotCapacity(run?.progress, slot.id);
      const info = document.createElement("div");
      info.className = "gear-slot-items";
      info.append(label);
      if (!items.length) {
        const empty = document.createElement("strong");
        empty.className = "gear-name";
        empty.textContent = "비어 있음";
        info.append(empty);
      }
      for (const item of items) {
        const row = document.createElement("div");
        row.className = "gear-equipped-item";
        row.dataset.rarity = item.rarity;
        const name = document.createElement("strong");
        name.className = "gear-name";
        name.textContent = item.title;
        row.append(name);
        if (item.tag) {
          const tag = document.createElement("small");
          tag.className = "gear-tag";
          tag.textContent = item.tag;
          row.append(tag);
        }
        info.append(row);
      }
      box.append(emblem, info);
      return box;
    }));
  }

  function recordReward(kind, item, amount = 1) {
    const earnedAt = run.totalClears + Number(run.cleared < state.floor);
    run.rewards.push({ uid: run.nextRewardId++, earnedAt, kind, item, amount });
  }

  function creditGold(amount) {
    if (!amount) return;
    recordReward("gold", null, amount);
    run.gold += amount;
  }

  function spendGold(amount) {
    run.gold -= amount;
    for (const entry of run.rewards) {
      if (entry.kind !== "gold" || amount <= 0) continue;
      const applied = Math.min(entry.amount, amount);
      entry.amount -= applied;
      amount -= applied;
    }
    run.rewards = run.rewards.filter((entry) => entry.amount > 0);
  }

  function describeSupply({ effects }) {
    const descriptions = {
      gold: "금화 +", heal: "체력 회복 +", xp: "경험치 +", ward: "다음 시련 보호막 +", overclock: "다음 시련 공격력 +",
    };
    return Object.entries(effects).map(([key, value]) => descriptions[key] + (key === "gold" ? goldText(value) : value)).join(" · ");
  }

  function equippedRecords(equipped) {
    const remaining = [...equipped.values()].flat().map(({ id }) => id);
    return new Set(run.rewards.filter((entry) => {
      if (entry.kind !== "gear") return false;
      const index = remaining.indexOf(entry.item.id);
      if (index === -1) return false;
      remaining.splice(index, 1);
      return true;
    }));
  }

  function packEntries(equipped) {
    if (!run) return [];
    const worn = equippedRecords(equipped);
    return run.rewards.filter((entry) => entry.kind !== "gold" && !worn.has(entry)).reverse();
  }

  function ownedGearIds() {
    return run.rewards.filter((entry) => entry.kind === "gear").map((entry) => entry.item.id);
  }

  function renderPack() {
    const pack = elements["pack-list"];
    const equipped = run && rpg.equippedBySlot(run.progress);
    const entries = packEntries(equipped);
    if (elements["pack-count"]) setText("pack-count", String(entries.length));
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "pack-empty";
      empty.textContent = "보유품 없음";
      pack.replaceChildren(empty);
      return;
    }
    const safe = packAvailable();
    pack.replaceChildren(...entries.map((entry) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "pack-item";
      const title = document.createElement("strong");
      const detail = document.createElement("small");
      title.textContent = entry.item.title;
      const items = entry.kind === "gear" ? equipped.get(entry.item.slot) ?? [] : [];
      const replaced = entry.kind === "gear" && items.length >= rpg.gearSlotCapacity(run.progress, entry.item.slot) ? items[0] : null;
      button.disabled = !safe || entry.kind === "upgrade";
      detail.textContent = entry.kind === "gear"
        ? rpg.slots.find(({ id }) => id === entry.item.slot).title + " · " + entry.item.power + "층 보상" +
          (replaced ? " · " + replaced.title + " 교체" : "")
        : entry.kind === "supply" ? describeSupply(entry.item) : "공격력 +6 · 적용 중";
      button.append(title, detail);
      button.addEventListener("click", () => useOwnedReward(entry));
      return button;
    }));
  }

  function useOwnedReward(entry) {
    if (!packAvailable() || !run.rewards.includes(entry)) return false;
    if (entry.kind === "gear" && equippedRecords(rpg.equippedBySlot(run.progress)).has(entry)) return false;
    if (entry.kind === "gear") {
      updateProgress(rpg.equip(run.progress, entry.item.id), true);
      renderGear();
    } else if (entry.kind === "supply") {
      const { gold, heal, xp, ward, overclock } = entry.item.effects;
      run.rewards = run.rewards.filter((record) => record !== entry);
      creditGold(gold);
      if (heal) recoverHealth(heal);
      if (xp) awardXp(xp);
      run.nextWard += ward ?? 0;
      run.nextPower += overclock ?? 0;
    }
    if (state.mode === "gear" && run.selectedReward) showRewardComparison(run.selectedReward);
    if (state.mode === "branch") {
      setText("overlay-copy", "체력 " + Math.ceil(state.player.hp) + " / " + state.player.maxHp + " · 금화 " + goldText(run.gold));
    }
    if (state.mode === "playing" && state.shelter) saveVillage();
    syncHUD();
    renderPack();
    audio?.effect?.("loot");
    notify(entry.item.title + (entry.kind === "gear" ? " 장착" : " 사용"));
    return true;
  }

  function packAvailable() {
    return ["gear", "branch", "playing"].includes(state.mode);
  }

  function currentClassStats(progress) {
    return village.applyClass(rpg.getStats(progress), run.classId);
  }

  function updateProgress(progress, keepHealth = false) {
    const player = state.player;
    const stats = currentClassStats(progress);
    const health = keepHealth ? player.hp : player.hp + stats.maxHp - player.maxHp;
    run.progress = progress;
    run.stats = stats;
    player.maxHp = stats.maxHp;
    player.hp = player.hp > 0 ? Math.max(1, Math.min(stats.maxHp, health)) : 0;
    player.weapon = village.weaponFor(run.classId).id;
  }

  function recoverHealth(amount) {
    const player = state.player;
    if (player.hp <= 0 || amount <= 0) return 0;
    const before = player.hp;
    player.hp = Math.min(player.maxHp, before + amount);
    return player.hp - before;
  }

  function killRecovery() {
    return Math.min(rpg.killRecoveryCap, run.progress.earned.healOnKill ?? 0);
  }

  function recoveryAllowance(draw) {
    const remaining = rpg.killRecoveryCap - killRecovery();
    return remaining > 0 && draw() < killRecoveryOfferChance ? remaining : 0;
  }

  function applyGearRecovery(progress, item) {
    return item.killRecovery ? rpg.gainStat(progress, "healOnKill", item.killRecovery) : progress;
  }

  function awardXp(amount) {
    const previous = run.progress;
    const progress = rpg.gainXp(previous, Math.round(amount * (1 + run.stats.xpBonus)), run.random);
    updateProgress(progress, true);
    const levelsGained = progress.level - previous.level;
    const recovery = recoverHealth(state.player.maxHp * .05 * levelsGained);
    const gains = rpg.levelAttributeGains(previous, run.progress).map(({ title, amount }) => title + " +" + amount);
    if (gains.length) {
      audio?.effect?.("level");
      addEffect("level", state.player, 0.76);
      const messages = ["레벨 상승 · Lv. " + progress.level, ...gains];
      if (recovery > 0) messages.push("체력 " + statValue("maxHp", recovery, true));
      notify(messages.join(" · "), 3300);
    }
    return gains;
  }

  function notify(message, duration = 2200) {
    const element = elements.notification;
    if (!message) {
      element.hidden = true;
      return;
    }
    setText("notification", message);
    element.hidden = false;
    notificationUntil = performance.now() + duration;
  }

  function addEffect(kind, actor, life, amount) {
    state.effects.push({
      kind, x: actor.x, y: actor.y, life, maxLife: life, amount,
      facingX: actor.facingX, facingY: actor.facingY,
    });
  }

  function inputDirection() {
    const touches = [...touchPointers.values()];
    const isDown = (name) => movement[name].some((key) => keys.has(key)) || touches.includes(name);
    const x = Number(isDown("right")) - Number(isDown("left"));
    const y = Number(isDown("down")) - Number(isDown("up"));
    return direction(x + y, y - x);
  }

  function stairDirection(player, aim) {
    if (!aim || !state.elevation) return aim;
    const screenAim = direction(aim.x - aim.y, aim.x + aim.y);
    for (const stair of state.elevation.stairs) {
      const along = stair.axis;
      const across = along === "x" ? "y" : "x";
      const length = along === "x" ? stair.w : stair.h;
      const width = along === "x" ? stair.h : stair.w;
      if (Math.abs(player[along] - stair[along]) > length / 2 + 0.33 ||
          Math.abs(player[across] - stair[across]) > width / 2 - playerRadius * 0.6) continue;
      const projected = direction(along === "x" ? 1 : -1, 0.49 - stair.rise * state.elevation.height / length);
      const agreement = screenAim.x * projected.x + screenAim.y * projected.y;
      const forward = Math.abs(agreement) >= 0.60 ? Math.sign(agreement) : aim[along];
      if (Math.abs(forward) < 0.42) continue;
      const step = { x: player.x, y: player.y };
      step[along] += Math.sign(forward) * 0.18;
      if (!openStep(player, step.x, step.y, playerRadius)) continue;
      const guided = { [along]: Math.sign(forward), [across]: aim[across] * 0.16 };
      return direction(guided.x, guided.y);
    }
    return aim;
  }

  function setFacing(actor, aim) {
    if (!aim) return;
    actor.facingX = aim.x;
    actor.facingY = aim.y;
  }

  function enemiesInReach(range, ranged = false) {
    const player = state.player;
    return livingEnemies()
      .filter((enemy) => distance(player, enemy) <= range + enemyTypes[enemy.kind].radius &&
        (ranged || closeReach(player, enemy)) && hasLineOfSight(player, enemy, ranged))
      .sort((a, b) => distance(player, a) - distance(player, b));
  }

  function weaponAttackRange(weapon, stats, bonus = 0) {
    const reach = weapon.reach + stats.attackRange - 1.8 + bonus;
    return Math.max(.75, Math.min(weapon.projectile ? 8.6 : 3.15, reach));
  }

  function currentAttackRange(weapon, route) {
    return weaponAttackRange(weapon, run.stats, route.attackRangeBonus) * (state.hazard === "mist" ? 0.85 : 1);
  }

  function currentAttackInterval(weapon, route, stats = run.stats) {
    return rpg.attackInterval(stats, route.attackCooldownMultiplier ?? 1, weapon.intervalOffset, weapon.interval);
  }

  function currentMoveSpeed(route = {}, stats = run.stats) {
    return Math.max(1, Math.min(6, stats.speed * (route.speedMultiplier ?? 1)));
  }

  function currentDamageReduction(route = {}, stats = run.stats) {
    return Math.max(0, Math.min(0.4, stats.damageReduction + (route.damageReductionBonus ?? 0)));
  }

  function currentDashCooldown(route = {}, stats = run.stats) {
    const cooldown = stats.dashCooldown * (route.dashCooldownMultiplier ?? 1);
    return Math.max(dashDuration, cooldown - difficultyRules().dashCooldownReduction);
  }

  function comparisonStats(progress) {
    const stats = currentClassStats(progress);
    const weapon = playerWeapons[village.weaponFor(run.classId).id] ?? playerWeapons.sword;
    return { ...stats, attackRange: weaponAttackRange(weapon, stats), attackCooldown: currentAttackInterval(weapon, {}, stats),
      dashCooldown: currentDashCooldown({}, stats), speed: currentMoveSpeed({}, stats),
      damageReduction: currentDamageReduction({}, stats) };
  }

  function equipmentScore(progress) {
    const stats = comparisonStats(progress);
    const damagePerSecond = Math.max(1, stats.damage) / stats.attackCooldown;
    const effectiveHealth = stats.maxHp / (1 - stats.damageReduction);
    return Math.log(damagePerSecond) * 100 + Math.log(effectiveHealth) * 80 +
      Math.log(stats.speed) * 35 + Math.log(stats.attackRange) * 22 -
      Math.log(stats.dashCooldown) * 12 + stats.guardBreak * 12 +
      stats.finishingDamage * 0.35 + stats.dashStrike * 0.24 + stats.dashGrace * 10;
  }

  function bestEquipment(progress, onlySlot, newGear) {
    const inventory = run.rewards.filter(({ kind }) => kind === "gear").map(({ item }) => item);
    if (newGear) inventory.push(newGear);
    let result = progress;
    for (const { id: slot } of rpg.slots) {
      if (onlySlot && slot !== onlySlot) continue;
      const candidates = inventory.filter((item) => item.slot === slot);
      const worn = new Set((rpg.equippedBySlot(result).get(slot) ?? []).map(({ id }) => id));
      const empty = { ...result, gearIds: result.gearIds.filter((id) => !worn.has(id)) };
      let score = equipmentScore(result);
      const consider = (option) => {
        const value = equipmentScore(option);
        if (value > score + 0.00001) {
          result = option;
          score = value;
        }
      };
      const capacity = rpg.gearSlotCapacity(result, slot);
      if (capacity > 2) {
        const owned = new Map();
        for (const { id } of candidates) owned.set(id, (owned.get(id) ?? 0) + 1);
        for (let pass = 0; pass < capacity; pass++) {
          const before = result;
          const equipped = rpg.equippedBySlot(before).get(slot) ?? [];
          const removals = [...new Set(equipped.map(({ id }) => id))];
          const bases = removals.map((id) => rpg.unequip(before, id));
          if (equipped.length < capacity) bases.push(before);
          for (const base of bases) {
            consider(base);
            for (const [id, count] of owned) {
              if (equippedCount(base, id) < count) consider(rpg.equip(base, id));
            }
          }
          if (result === before) break;
        }
        continue;
      }
      consider(empty);
      for (const [index, item] of candidates.entries()) {
        const first = rpg.equip(empty, item.id);
        consider(first);
        for (let second = index + 1; second < candidates.length; second++) {
          consider(rpg.equip(first, candidates[second].id));
        }
      }
    }
    return result;
  }

  function equippedCount(progress, id) {
    return progress.gearIds.filter((gearId) => gearId === id).length;
  }

  function automaticGearUpgrade(gear) {
    const progress = run.progress;
    if (!preferences.autoEquip) return progress;
    const suggested = bestEquipment(progress, gear.slot, gear);
    return equippedCount(suggested, gear.id) > equippedCount(progress, gear.id) ? suggested : progress;
  }

  function receiveGear(gear, item) {
    const suggested = automaticGearUpgrade(gear);
    const upgraded = suggested !== run.progress;
    recordReward("gear", gear);
    updateProgress(applyGearRecovery(suggested, item), true);
    if (upgraded) renderGear();
    return upgraded;
  }

  function equipBestFromStatus() {
    if (!elements["status-dialog"].open || !packAvailable()) return;
    const best = bestEquipment(run.progress);
    const changed = best !== run.progress;
    if (changed) {
      updateProgress(best, true);
      renderGear();
      renderPack();
      if (state.mode === "gear" && run.selectedReward) showRewardComparison(run.selectedReward);
      if (state.mode === "branch") {
        setText("overlay-copy", "체력 " + Math.ceil(state.player.hp) + " / " + state.player.maxHp + " · 금화 " + goldText(run.gold));
      }
      if (state.mode === "playing" && state.shelter) saveVillage();
      syncHUD();
      renderStatusDialog();
    }
    const message = changed ? "추천 장비를 장착했습니다." : "이미 추천 장비를 장착 중입니다.";
    if (elements["status-item-feedback"]) setText("status-item-feedback", message);
    notify(message);
  }

  function currentAttackDamage(weapon, route) {
    const workshopPower = run.rewards.filter((entry) => entry.kind === "upgrade").length * 6;
    return (run.stats.damage + (route.damageBonus ?? 0) + state.overclock + workshopPower) * (weapon.power ?? 1);
  }

  function compareGearOffer(item) {
    const gear = rpg.rewardGear(rewards.storedGear(item));
    const { replaced, changes } = rpg.compareGear(run.progress, gear.id, comparisonStats);
    const recoveryChange = rpg.compareStats(run.progress, applyGearRecovery(run.progress, item), comparisonStats);
    return { gear, replaced, changes: changes.concat(recoveryChange) };
  }

  function waitingForCombatStart(delay) {
    return !state.shelter && !state.combatComplete &&
      (state.bossArrivalAt !== undefined || state.elapsed + 0.000001 < delay);
  }

  function attack() {
    const player = state.player;
    if (state.mode !== "playing" || state.shelter || state.combatComplete || waitingForCombatStart(playerStartDelay) ||
        player.attackCooldown > Number.EPSILON || player.pendingStrike || player.dashRemaining > 0 ||
        performance.now() < nextAttackTime) return;
    const route = state.routeEffects ?? {};
    const weapon = playerWeapons[player.weapon] ?? playerWeapons.sword;
    const ranged = Boolean(weapon.projectile);
    const range = currentAttackRange(weapon, route);
    const target = preferences.autoAim ? enemiesInReach(range, ranged)[0] : null;
    const manual = !preferences.autoAim && attackPointerPosition;
    const aimPoint = target ?? (manual ? renderer.screenToWorld(canvas, manual.x, manual.y, state) : null);
    if (aimPoint) setFacing(player, direction(aimPoint.x - player.x, aimPoint.y - player.y));
    player.attackCooldown = currentAttackInterval(weapon, route);
    player.attackVariant = state.elapsed < player.nextComboUntil ? (player.attackVariant + 1) % 3 : 0;
    player.nextComboUntil = state.elapsed + 0.62;
    player.swingDuration = Math.min(weapon.swing ?? swingDurations[player.attackVariant], player.attackCooldown + 0.04);
    player.swingImpact = weapon.impact ?? .37;
    player.swingLife = player.swingDuration;
    player.attackFlash = player.swingDuration;
    // Input can arrive between frames, so the simulation cooldown alone can subtract time before the attack.
    nextAttackTime = performance.now() + player.attackCooldown * 1000;
    player.pendingStrike = { at: state.elapsed + player.swingDuration * player.swingImpact, range, weapon,
      x: player.facingX, y: player.facingY, altitude: aimPoint ? elevationAt(aimPoint) : elevationAt(player),
      targetDistance: aimPoint ? distance(player, aimPoint) : range };
  }

  function playerStrikeHealthLimit(enemy) {
    if (enemy.kind !== "boss") return 0;
    if (!state.bossPhaseTwo) return Math.floor(enemy.maxHp / 2);
    if (!state.bossFirstRelease) return Infinity;
    if (!enemy.bossProfile?.sequence?.length && !state.overdriveReleased) return Math.floor(enemy.maxHp * .27);
    return 0;
  }

  function registerPlayerStrike(enemy, weapon, aim) {
    if (enemy.hp <= playerStrikeHealthLimit(enemy)) return false;
    const pending = state.pendingPlayerHits ??= [];
    if (pending.length === 0 && performance.now() >= nextPlayerDamageTime) {
      return applyPlayerStrike(enemy, weapon, aim);
    }
    pending.push({ enemyId: enemy.id, weapon, aim });
    return true;
  }

  function releasePlayerHits() {
    const pending = state.pendingPlayerHits;
    if (!pending?.length || performance.now() < nextPlayerDamageTime) return;
    while (pending.length) {
      const { enemyId, weapon, aim } = pending.shift();
      const enemy = state.enemies.find((entry) => entry.id === enemyId);
      if (enemy && applyPlayerStrike(enemy, weapon, aim)) return;
    }
  }

  function applyPlayerStrike(enemy, weapon, aim) {
    const player = state.player;
    const healthLimit = playerStrikeHealthLimit(enemy);
    if (enemy.hp <= healthLimit) return false;
    const route = state.routeEffects ?? {};
    const damage = currentAttackDamage(weapon, route);
    const dashDamage = state.elapsed < player.dashStrikeUntil ? run.stats.dashStrike + (route.dashStrikeBonus ?? 0) : 0;
    player.dashStrikeUntil = 0;
    const finishing = enemy.hp <= enemy.maxHp * 0.30 ? run.stats.finishingDamage : 0;
    const counter = state.elapsed < (player.counterUntil ?? 0) ? damage * (weapon.counter ?? 0) : 0;
    player.counterUntil = 0;
    const frontal = !aim || aim.x * enemy.facingX + aim.y * enemy.facingY <= -0.38;
    const guardBreak = Math.min(1, run.stats.guardBreak + (route.guardBreakBonus ?? 0) + (weapon.pierce ?? 0));
    const armor = enemy.guarded && frontal ? 0.26 + 0.74 * guardBreak : 1;
    nextPlayerDamageTime = performance.now() + rpg.minimumAttackInterval * 1000;
    enemy.hp = Math.max(healthLimit, enemy.hp - Math.max(1, Math.round((damage + dashDamage + finishing + counter) * armor)));
    enemy.flash = 0.16;
    if (weapon.stagger && enemy.kind !== "boss" && !enemy.guarded && state.elapsed >= (enemy.staggerReadyAt ?? 0)) {
      if (state.enemyScalingVersion >= 5) {
        enemy.staggerReadyAt = state.elapsed + weapon.stagger + enemyTypes[enemy.kind].windup + .25;
      }
      enemy.windup = 0;
      enemy.chargeTime = 0;
      delete enemy.coordinatingTurn;
      cancelSupportAttack(enemy);
      enemy.recover = Math.max(enemy.recover ?? 0, weapon.stagger);
      enemy.cooldown = Math.max(enemy.cooldown, weapon.stagger);
    }
    if (!reducedMotion && player.attackVariant === 2) state.cameraShake = Math.max(state.cameraShake, 0.12);
    audio?.effect?.("enemy-hit", armor < .50 ? "armor" : undefined);
    addEffect(armor < 0.50 ? "charge" : "hit", enemy, 0.28);
    if (!enemy.hp) {
      enemy.windup = 0;
      cancelSupportAttack(enemy);
      if (enemy.kind === "boss") {
        state.bossTargets = [];
        state.projectiles = state.projectiles.filter((bolt) => !bolt.bossStyle);
      }
      addEffect("fall", enemy, 0.42);
      if (enemy.elite || enemy.kind === "boss") addEffect("loot", enemy, 0.52);
      const recovery = recoverHealth(killRecovery());
      if (recovery > 0) addEffect("recovery", player, 0.7, recovery);
      awardXp(rpg.killXp(enemy));
      trackQuests({ type: "kill", kind: enemy.kind, faction: enemy.faction, elite: enemy.elite });
    }
    return true;
  }

  function advanceStrike() {
    const player = state.player;
    const strike = player.pendingStrike;
    if (!strike || strike.at > state.elapsed) return;
    player.pendingStrike = undefined;
    const { weapon } = strike;
    audio?.effect?.("attack", weapon.projectile ?? (weapon.stagger ? "heavy" : "blade"));
    if (weapon.projectile) {
      const speed = weapon.speed;
      const height = elevationAt(player);
      const rise = (strike.altitude - height) / Math.max(0.5, strike.targetDistance);
      state.playerProjectiles.push({ kind: weapon.projectile, weapon, x: player.x, y: player.y, absoluteZ: height + .58,
        vx: strike.x * speed, vy: strike.y * speed, vz: rise * speed, life: strike.range / speed });
      return;
    }
    const step = Math.min(weapon.step ?? 0, Math.max(0, strike.targetDistance - .56));
    if (step > 0) move(player, strike.x * step, strike.y * step, playerRadius);
    for (const enemy of enemiesInReach(strike.range)) {
      const aim = direction(enemy.x - player.x, enemy.y - player.y);
      const dot = aim ? aim.x * strike.x + aim.y * strike.y : 1;
      if (dot >= weapon.angle && registerPlayerStrike(enemy, weapon, aim)) return;
    }
  }

  function advancePlayerProjectiles(delta) {
    if (!state.playerProjectiles.length) return;
    const enemies = livingEnemies();
    for (const bolt of state.playerProjectiles) {
      const travel = Math.min(delta, bolt.life);
      const ray = boltPath(bolt, travel);
      let impact = worldContact(ray, .12);
      let target;
      for (const enemy of enemies) {
        if (enemy.hp <= 0) continue;
        const time = boltBodyContact(ray, enemy, enemyTypes[enemy.kind].radius + .12, .58, .47, impact);
        if (time >= impact) continue;
        target = enemy;
        impact = time;
      }
      bolt.life -= travel;
      advanceBoltAlong(bolt, ray, travel, Math.min(1, impact));
      if (impact <= 1) bolt.life = 0;
      if (target) registerPlayerStrike(target, bolt.weapon, direction(bolt.vx, bolt.vy));
    }
    state.playerProjectiles = state.playerProjectiles.filter((bolt) => bolt.life > 0);
  }

  function dash() {
    const player = state.player;
    if (state.mode !== "playing" || waitingForCombatStart(playerStartDelay) || player.dashCooldown > 0) return;
    const aim = inputDirection() || { x: player.facingX, y: player.facingY };
    setFacing(player, aim);
    player.pendingStrike = undefined;
    player.swingLife = 0;
    player.attackFlash = 0;
    player.velocityX = 0;
    player.velocityY = 0;
    player.dashX = aim.x;
    player.dashY = aim.y;
    player.dashRemaining = dashDuration;
    player.dashFlash = 0.30;
    player.dashCooldown = currentDashCooldown(state.routeEffects);
    if (run.stats.dashStrike + (state.routeEffects?.dashStrikeBonus ?? 0) > 0) {
      player.dashStrikeUntil = state.elapsed + 1;
    }
    player.invulnerable = Math.max(player.invulnerable, 0.23 + run.stats.dashGrace);
    audio?.effect?.("dash");
    addEffect("dash", player, 0.30);
  }

  function visitDetails(floor = state.floor) {
    return run.villageVisits[floor] ??= { claimed: [], purchases: [] };
  }

  function saveVillage() {
    saveCheckpoint(state.floor, state.player.hp);
  }

  function trackQuests(event) {
    run.quests = village.advanceQuests(run.quests, { ...event, floor: state.floor });
  }

  function villagePanel(title, copy, options, back = enterPlayableScene) {
    state.mode = "shelter";
    panel({ kicker: title === stage.title ? state.floor + "층" : state.floor + "층 · " + stage.title, title, copy, options,
      primary: back === enterPlayableScene ? "닫기" : "이전", activate: back });
  }

  function renderQuestCard({ quest, status, actions = [] }) {
    const card = document.createElement("article");
    card.className = "quest-card";
    card.dataset.status = status;
    card.dataset.quest = quest.id;
    const heading = document.createElement("div");
    heading.className = "quest-card-heading";
    const title = document.createElement("h3");
    title.textContent = quest.title;
    const badge = document.createElement("strong");
    badge.className = "quest-status";
    badge.textContent = {
      offered: "수락 대기", limited: "수락 한도 도달", inProgress: "진행 중",
      completed: "완료", claimed: "보상 수령 완료", rejected: "거절함",
    }[status];
    heading.append(title, badge);
    const description = document.createElement("p");
    description.textContent = quest.description;
    const detail = document.createElement("small");
    const reward = "금화 +" + goldText(quest.reward.gold) + " · 경험치 +" + quest.reward.xp;
    detail.textContent = quest.progress === undefined ? reward : "진행 " + quest.progress + " / " + quest.goal.count + " · " + reward;
    card.append(heading, description, detail);

    if (actions.length) {
      const controls = document.createElement("div");
      controls.className = "quest-actions";
      for (const { id, label, choose, primary, disabled } of actions) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "quest-action";
        button.classList.toggle("quest-action-primary", Boolean(primary));
        button.dataset.choice = id;
        button.textContent = label;
        button.setAttribute("aria-label", quest.title + " " + label);
        button.disabled = Boolean(disabled);
        button.addEventListener("click", choose);
        controls.append(button);
      }
      card.append(controls);
    }
    return card;
  }

  function questBoard() {
    const visit = visitDetails();
    const rejected = visit.rejected ??= [];
    const claimed = visit.claimed ??= [];
    const progress = run.quests.map((quest) => {
      const ready = village.questReady(quest);
      return { quest, status: ready ? "completed" : "inProgress",
        actions: ready ? [{ id: "quest-claim-" + quest.id, label: "보상 받기", primary: true, choose: () => {
          if (!run.quests.includes(quest) || !village.questReady(quest)) return;
          run.quests = run.quests.filter((entry) => entry.id !== quest.id);
          const origin = visitDetails(quest.startedAt);
          (origin.claimed ??= []).push(quest.id);
          if (origin !== visit) claimed.push(quest.id);
          applyVillageEffects(quest.reward);
          saveVillage();
          questBoard();
        } }] : [] };
    });
    const active = new Set(run.quests.map(({ id }) => id));
    const limited = run.quests.length >= village.maxQuests;
    const available = adminRun || state.floor < previewFloorLimit;
    const offers = village.questOffers(state.floor, run.floorSeeds[state.floor - 1])
      .filter(({ id }) => !active.has(id) && (available || claimed.includes(id) || rejected.includes(id)));
    for (const id of claimed) {
      const floor = Number(id.split(":")[0]);
      if (floor === state.floor || active.has(id)) continue;
      const quest = village.questOffers(floor, run.floorSeeds[floor - 1]).find((offer) => offer.id === id);
      if (quest) offers.push(quest);
    }
    const listings = offers.map((quest) => {
      if (claimed.includes(quest.id)) return { quest, status: "claimed" };
      if (rejected.includes(quest.id)) return { quest, status: "rejected" };
      return { quest, status: limited ? "limited" : "offered", actions: [
        { id: "quest-accept-" + quest.id, label: "수락", primary: true, disabled: limited, choose: () => {
          if (claimed.includes(quest.id) || rejected.includes(quest.id)) return;
          const next = village.acceptQuest(run.quests, quest, state.floor);
          if (next === run.quests) return;
          run.quests = next;
          saveVillage();
          questBoard();
        } },
        { id: "quest-reject-" + quest.id, label: "거절", choose: () => {
          if (run.quests.some(({ id }) => id === quest.id) || claimed.includes(quest.id) || rejected.includes(quest.id)) return;
          rejected.push(quest.id);
          saveVillage();
          questBoard();
        } },
      ] };
    });
    state.mode = "shelter";
    const count = "등록한 의뢰 " + run.quests.length + " / " + village.maxQuests;
    panel({ kicker: state.floor + "층 · " + stage.title, title: "의뢰 게시판",
      copy: available ? count : count + "\n마지막 쉼터에서는 완료한 의뢰의 보상을 받을 수 있습니다.",
      questCards: [...progress, ...listings], primary: "닫기", activate: enterPlayableScene });
  }

  function villageShop(page) {
    const gold = "보유 금화 " + goldText(run.gold);
    if (!page) {
      const options = [
        { id: "shop-buy", title: "잡화 구매", choose: () => villageShop("buy") },
        { id: "shop-sell", title: "전리품 판매", choose: () => villageShop("sell") },
      ];
      villagePanel("상점", gold, options);
      return;
    }
    const visit = visitDetails();
    const worn = page === "sell" ? equippedRecords(rpg.equippedBySlot(run.progress)) : null;
    const shopSeed = (run.floorSeeds[state.floor - 1] ?? 0) ^ 0x4dad31c2;
    const allowance = page === "buy" ? recoveryAllowance(randomFrom(shopSeed)) : 0;
    const options = page === "buy"
      ? village.shopStock(state.floor, run.floorSeeds[state.floor - 1]).map(({ id, item: stockItem, price }) => {
        const item = rewards.withKillRecovery(stockItem, allowance);
        const sold = visit.purchases.length > 0;
        const comparison = item.kind === "gear" ? compareGearOffer(item) : null;
        const detail = comparison
          ? comparison.changes.map(({ key, label, delta }) => label + " " + statValue(key, delta, true)).join(" · ")
          : item.kind === "stat" ? item.description : describeSupply(item);
        return { id: "buy-" + id, title: item.title, description: sold ? (visit.purchases.includes(id) ? "구매 완료" : "이 층의 구매 한도 도달") : detail || "장착 능력치 동일",
          price: goldText(price) + " 금화", disabled: sold || run.gold < price, choose: () => {
            if (visit.purchases.length > 0 || run.gold < price) return;
            spendGold(price);
            audio?.effect?.("purchase");
            if (item.kind === "stat") updateProgress(rpg.gainStat(run.progress, item.stat, item.amount));
            else if (comparison) receiveGear(comparison.gear, item);
            else recordReward(item.kind, item);
            visit.purchases.push(id);
            saveVillage();
            villageShop("buy");
          } };
      })
      : run.rewards.filter((entry) => entry.item && village.sellPrice(entry.item) > 0).map((entry) => {
        const price = village.sellPrice(entry.item);
        const equipped = worn.has(entry);
        const slot = rpg.slots.find(({ id }) => id === entry.item.slot);
        const detail = entry.kind === "gear" ? slot?.title ?? "장비" : "소모품";
        return { id: "sell-" + entry.uid, title: entry.item.title, price: "+" + goldText(price) + " 금화", detail,
          description: equipped ? "장착 중 · 판매하면 해제" : undefined, choose: () => {
          if (!run.rewards.includes(entry)) return;
          run.rewards = run.rewards.filter((reward) => reward !== entry);
          if (entry.kind === "gear") {
            const progress = equipped ? rpg.unequip(run.progress, entry.item.id) : run.progress;
            updateProgress(rpg.removeGear(progress, ownedGearIds()), true);
            renderGear();
          }
          creditGold(price);
          saveVillage();
          villageShop("sell");
        } };
      });
    villagePanel(page === "buy" ? "잡화 구매" : "전리품 판매",
      page === "buy" ? gold + " · 층마다 1개 구매 가능"
        : options.length ? gold : "판매할 전리품이 없습니다. · " + gold, options, () => villageShop());
  }

  function applyVillageEffects({ gold, heal, xp, ward, overclock } = {}) {
    creditGold(gold);
    if (heal) recoverHealth(heal);
    if (xp) awardXp(xp);
    run.nextWard += ward ?? 0;
    run.nextPower += overclock ?? 0;
  }

  function villageShrine() {
    const floor = state.floor;
    const visit = visitDetails();
    const seed = run.floorSeeds[floor - 1];
    const offers = visit.classChoice ? [] : village.classOptions(floor, run.classId, seed);
    const jobs = offers.map((job) => ({
      id: "class-" + job.id, title: job.title, description: job.description,
      detail: [village.weaponFor(job.id).label, village.weaponFor(job.id).attackLabel, job.detail].join(" · "),
      choose: () => {
        if (state.floor !== floor || visit.classChoice) return;
        visit.classChoice = job.id;
        run.classId = job.id;
        updateProgress(run.progress);
        saveVillage();
        villageShrine();
      },
    }));
    jobs.push({ id: "shrine-event", title: "기도하기", description: visit.prayed ? "이미 기도했습니다." : "신전의 응답을 살핍니다.",
      disabled: Boolean(visit.prayed), choose: () => {
        if (visit.prayed) return;
        visit.prayed = true;
        const event = village.shrineEvent(floor, seed);
        applyVillageEffects(event?.effects);
        saveVillage();
        villagePanel(event?.title ?? "고요한 신전", event?.description ?? "촛불이 잠깐 흔들립니다.", [], villageShrine);
      } });
    const job = village.classById(run.classId);
    const weapon = village.weaponFor(run.classId);
    const timing = visit.classChoice ? "이 층에서 직업 선택을 마쳤습니다."
      : offers.length ? "이 층에서 직업을 한 번 선택할 수 있습니다." : "직업 선택은 50층마다 열립니다.";
    const detail = job ? "현재 직업 · " + job.title + "\n무기 · " + weapon.label + " · " + weapon.attackLabel : "";
    villagePanel(floor === 10 ? "성당" : "신전", detail ? detail + "\n" + timing : timing, jobs);
  }

  function stationInReach(station) {
    if (!station) return false;
    const player = state.player;
    const bench = station.kind === "workbench" && state.obstacles.find((entry) => entry.shelterDecor &&
      entry.x === station.x && entry.y === station.y);
    if (!bench) return distance(player, station) <= 1.32;
    const gapX = Math.max(0, Math.abs(player.x - bench.x) - bench.w / 2);
    const gapY = Math.max(0, Math.abs(player.y - bench.y) - bench.h / 2);
    return Math.hypot(gapX, gapY) <= 0.63;
  }

  function useShelterStation(station) {
    if (station.kind === "departure") return;
    if (!stationInReach(station)) {
      notify("표시된 시설에 다가가 상호작용하세요.", 1300);
      return;
    }
    if (station.kind === "board") return questBoard();
    if (station.kind === "shop") return villageShop();
    if (station.kind === "shrine") return villageShrine();
    if (station.kind === "campfire") {
      const visit = visitDetails();
      const { player } = state;
      if (visit.campfire || player.hp >= player.maxHp) {
        notify(visit.campfire ? "이미 모닥불에서 쉬었습니다." : "체력이 가득 찼습니다.");
        return;
      }
      const { campfireRecovery } = difficultyRules();
      const healing = campfireRecovery === 1 ? player.maxHp : Math.round(player.maxHp * campfireRecovery);
      const restored = Math.min(healing, player.maxHp - player.hp);
      player.hp = Math.min(player.maxHp, player.hp + healing);
      visit.campfire = true;
      saveVillage();
      addEffect("loot", station, 0.6);
      notify("모닥불 · 체력 +" + Math.ceil(restored));
      return;
    }
    if (station.kind !== "workbench") return;
    const visit = visitDetails();
    if (visit.service) {
      notify("이번 쉼터에서는 이미 정비를 마쳤습니다.");
      return;
    }
    if (run.gold < 30) {
      notify("장비 개조에는 금화 30개가 필요합니다.");
      return;
    }
    spendGold(30);
    recordReward("upgrade", { title: "쉼터 무기 개조" });
    notify("무기 개조 · 공격력 +6");
    renderPack();
    visit.service = station.kind;
    saveVillage();
    addEffect("loot", station, 0.6);
  }

  function interact() {
    if (state.mode !== "playing" || !state.shelter) return;
    const station = state.stations.filter((entry) => entry.kind !== "departure" && stationInReach(entry))
      .sort((a, b) => distance(state.player, a) - distance(state.player, b))[0];
    if (station) useShelterStation(station);
  }

  function completeParry() {
    state.player.parryExpiresAt = null;
    if (state.player.weapon === "hooks") state.player.counterUntil = state.elapsed + .75;
    audio?.effect?.("parry");
    addEffect("parry", state.player, .40);
    notify("패링 성공", 900);
  }

  function parry() {
    const player = state.player;
    const now = state.elapsed + Math.min(1 / 30, Math.max(0, performance.now() - previousTime) / 1000);
    if (state.mode !== "playing" || state.shelter || state.combatComplete || player.hp <= 0 ||
        waitingForCombatStart(playerStartDelay) || player.parryExpiresAt !== null || player.parryReadyAt > now) return;
    const hit = player.pendingHits.findIndex((entry) => entry.contactCount === state.hitCount && now <= entry.deadline);
    if (hit !== -1) {
      player.pendingHits.splice(hit, 1);
      completeParry();
      return;
    }
    player.parryExpiresAt = now + parryWindow;
  }

  function receiveEnemyHit(damage, shock = false) {
    const player = state.player;
    if (player.invulnerable > 0 || player.hp <= 0) return false;
    if (player.parryExpiresAt !== null && state.elapsed <= player.parryExpiresAt) {
      completeParry();
    } else {
      // Keep contact reversible only for the late half of the parry window.
      player.pendingHits.push({ damage, shock, contactCount: state.hitCount, deadline: state.elapsed + parryWindow });
    }
    return true;
  }

  function resolveParry() {
    const player = state.player;
    if (player.parryExpiresAt !== null && state.elapsed > player.parryExpiresAt) {
      player.parryReadyAt = player.parryExpiresAt + failedParryCooldown;
      player.parryExpiresAt = null;
      notify("패링 실패 · 5초 후 다시 시도할 수 있습니다.", 1400);
    }
    while (player.pendingHits.length && state.elapsed > player.pendingHits[0].deadline) {
      const hit = player.pendingHits.shift();
      if (hit.contactCount === state.hitCount && damagePlayer(hit.damage, true) && hit.shock) state.shockHits++;
    }
  }

  function damagePlayer(amount, contactConfirmed = false) {
    const player = state.player;
    if ((!contactConfirmed && player.invulnerable > 0) || player.hp <= 0) return false;
    const reduction = currentDamageReduction(state.routeEffects);
    const damage = Math.max(1, Math.round(amount * difficultyRules().damage * (1 - reduction)));
    const blocked = Math.min(state.ward, damage);
    state.ward -= blocked;
    player.hp = Math.max(0, player.hp - (damage - blocked));
    if (blocked === damage) notify("보호막이 피해 " + blocked + "를 막았습니다.", 1000);
    else if (state.kind === "combat" && state.hitCount === 0) notify("무피격 보너스 종료", 1000);
    state.hitCount++;
    player.invulnerable = Math.max(player.invulnerable, 0.56);
    state.cameraShake = Math.max(state.cameraShake, 0.19);
    if (blocked === damage) audio?.effect?.("enemy-hit", "armor");
    else audio?.effect?.("hurt");
    addEffect(blocked === damage ? "charge" : "hit", player, 0.35);
    return true;
  }

  function flightSpan(origin, step, low, high) {
    if (step === 0) return origin >= low && origin <= high ? [0, 1] : null;
    const a = (low - origin) / step;
    const b = (high - origin) / step;
    const start = Math.max(0, Math.min(a, b));
    const end = Math.min(1, Math.max(a, b));
    return start <= end ? [start, end] : null;
  }

  function flightBox(ray, left, right, back, front) {
    const x = flightSpan(ray.x, ray.dx, left, right);
    if (!x) return null;
    const y = flightSpan(ray.y, ray.dy, back, front);
    if (!y) return null;
    const start = Math.max(x[0], y[0]);
    const end = Math.min(x[1], y[1]);
    return start <= end ? [start, end] : null;
  }

  function flightCircle(ray, x, y, radius) {
    const offsetX = ray.x - x;
    const offsetY = ray.y - y;
    const fromEdge = offsetX * offsetX + offsetY * offsetY - radius * radius;
    const speed = ray.dx * ray.dx + ray.dy * ray.dy;
    if (speed === 0) return fromEdge <= 0 ? [0, 1] : null;
    const dot = offsetX * ray.dx + offsetY * ray.dy;
    const discriminant = dot * dot - speed * fromEdge;
    if (discriminant < 0) return null;
    const root = Math.sqrt(discriminant);
    const start = Math.max(0, (-dot - root) / speed);
    const end = Math.min(1, (-dot + root) / speed);
    return start <= end ? [start, end] : null;
  }

  function wallContact(ray, radius) {
    const bounds = flightBox(ray, radius, state.map.width - radius, radius, state.map.height - radius);
    if (!bounds || bounds[0] > 0) return 0;
    let impact = bounds[1] < 1 ? bounds[1] : Infinity;
    for (const wall of state.obstacles) {
      if (isOpenGateLeaf(wall)) continue;
      const left = wall.x - wall.w / 2, right = wall.x + wall.w / 2;
      const back = wall.y - wall.h / 2, front = wall.y + wall.h / 2;
      const expanded = flightBox(ray, left - radius, right + radius, back - radius, front + radius);
      if (!expanded || expanded[0] >= impact) continue;
      if (radius === 0) {
        impact = expanded[0];
        continue;
      }
      // The union of two strips and round corners matches the same clearance as isOpen.
      const sides = flightBox(ray, left - radius, right + radius, back, front);
      const ends = flightBox(ray, left, right, back - radius, front + radius);
      impact = Math.min(impact, sides?.[0] ?? Infinity, ends?.[0] ?? Infinity);
      if (impact <= expanded[0]) continue;
      for (const x of [left, right]) {
        for (const y of [back, front]) impact = Math.min(impact, flightCircle(ray, x, y, radius)?.[0] ?? Infinity);
      }
    }
    return impact;
  }

  function floorContact(ray, radius) {
    const hitHeight = (startHeight, slope, from, to) => {
      const clearance = ray.z - radius - startHeight;
      const slopeDelta = ray.dz - slope;
      if (clearance + from * slopeDelta <= 0) return from;
      return slopeDelta < 0 && clearance + to * slopeDelta <= 0 ? -clearance / slopeDelta : Infinity;
    };
    let impact = hitHeight(0, 0, 0, 1);
    const elevation = state.elevation;
    if (!elevation) return impact;
    for (const surface of [...elevation.decks, ...elevation.stairs]) {
      const crossings = flightBox(ray, surface.x - surface.w / 2, surface.x + surface.w / 2,
        surface.y - surface.h / 2, surface.y + surface.h / 2);
      if (!crossings || crossings[0] >= impact) continue;
      if (!surface.axis) impact = Math.min(impact, hitHeight(elevation.height, 0, ...crossings));
      else {
        const xAxis = surface.axis === "x";
        const incline = elevation.height * surface.rise / (xAxis ? surface.w : surface.h);
        const startHeight = elevation.height * .5 + (xAxis ? ray.x - surface.x : ray.y - surface.y) * incline;
        impact = Math.min(impact, hitHeight(startHeight, (xAxis ? ray.dx : ray.dy) * incline, ...crossings));
      }
    }
    return impact;
  }

  function worldContact(ray, radius) {
    return Math.min(wallContact(ray, radius), floorContact(ray, radius));
  }

  function linePath(from, to, z = 0, dz = 0) {
    return { x: from.x, y: from.y, z, dx: to.x - from.x, dy: to.y - from.y, dz };
  }

  function boltPath(bolt, travel) {
    return { x: bolt.x, y: bolt.y, z: bolt.absoluteZ, dx: bolt.vx * travel, dy: bolt.vy * travel, dz: (bolt.vz ?? 0) * travel };
  }

  function advanceBoltAlong(bolt, ray, travel, time) {
    bolt.x = ray.x + ray.dx * time;
    bolt.y = ray.y + ray.dy * time;
    bolt.absoluteZ = ray.z + ray.dz * time;
    bolt.flightAge = (bolt.flightAge ?? 0) + travel * time;
  }

  function boltBodyContact(ray, actor, radius, centerHeight, band, limit) {
    const circle = flightCircle(ray, actor.x, actor.y, radius);
    if (!circle || circle[0] >= limit) return Infinity;
    const height = elevationAt(actor) + centerHeight;
    const vertical = flightSpan(ray.z, ray.dz, height - band, height + band);
    if (!vertical) return Infinity;
    const start = Math.max(circle[0], vertical[0]);
    if (start >= limit || start > Math.min(circle[1], vertical[1])) return Infinity;
    const contact = { x: ray.x + ray.dx * start, y: ray.y + ray.dy * start };
    // A hurt circle may overlap the round beyond the edge of a thin divider.
    return wallContact(linePath(contact, actor), 0) === Infinity ? start : Infinity;
  }

  function hasLineOfSight(from, to, raisedShot = false) {
    if (!raisedShot) return wallContact(linePath(from, to), .10) === Infinity;
    const height = elevationAt(from);
    const ray = linePath(from, to, height + .56, elevationAt(to) - height);
    const clearance = from === state.player ? .12 : .14;
    return worldContact(ray, clearance) === Infinity;
  }

  function advanceHostileBolt(bolt, travel) {
    const ray = boltPath(bolt, travel);
    const wall = worldContact(ray, bolt.radius);
    const target = boltBodyContact(ray, state.player, playerRadius + bolt.radius, .56, .32, wall);
    advanceBoltAlong(bolt, ray, travel, Math.min(1, wall, target));
    if (target <= 1) {
      receiveEnemyHit(bolt.damage, Boolean(bolt.bossStyle));
      bolt.life = 0;
    } else if (wall <= 1) {
      if (bolt.bossStyle) state.effects.push({
        kind: "boss-impact", x: bolt.x, y: bolt.y, absoluteZ: bolt.absoluteZ,
        bossStyle: bolt.bossStyle, effect: bolt.effect, life: .22, maxLife: .22,
      });
      else addEffect("charge", bolt, 0.15);
      bolt.life = 0;
    }
  }

  function fireBolt(enemy, damage, aim, target, velocity = 8.2, signature) {
    if (!aim) return;
    const altitude = elevationAt(enemy);
    const rise = target ? (elevationAt(target) - altitude) / Math.max(distance(enemy, target), 0.1) : 0;
    const bolt = { x: enemy.x, y: enemy.y, absoluteZ: altitude + .56, vz: rise * velocity,
      vx: aim.x * velocity, vy: aim.y * velocity, radius: .14, damage,
      life: signature ? (signature.shotReach - .34) / velocity : 1.35,
      bossStyle: signature?.bossStyle, effect: signature?.effect };
    advanceHostileBolt(bolt, .34 / velocity);
    if (bolt.life > 0) state.projectiles.push(bolt);
  }

  function fireAimedBolt(enemy, spread = 0, velocity) {
    const target = { x: enemy.aimX, y: enemy.aimY };
    const aim = direction(target.x - enemy.x, target.y - enemy.y);
    if (!aim) return;
    const angle = Math.atan2(aim.y, aim.x) + spread;
    fireBolt(enemy, enemy.damage, { x: Math.cos(angle), y: Math.sin(angle) }, target, velocity);
    audio?.effect?.("enemy-shot");
    addEffect("charge", enemy, 0.23);
  }

  function contains(surface, actor) {
    return Math.abs(actor.x - surface.x) <= surface.w / 2 && Math.abs(actor.y - surface.y) <= surface.h / 2;
  }

  function updateTerrain() {
    for (const surface of state.terrain) {
      const cycle = terrainCycles[surface.kind];
      if (!cycle) continue;
      const clock = state.elapsed + (surface.phase ?? 0) * cycle.period;
      const beat = clock % cycle.period;
      const round = Math.floor(clock / cycle.period);
      surface.status = beat >= cycle.activeAt && beat < cycle.stopsAt && state.elapsed > 0.95 ? "active"
        : beat >= cycle.warningAt && beat < cycle.stopsAt ? "warning" : "idle";
      if (surface.status === "active" && surface.lastHit !== round && contains(surface, state.player) && withinTier(surface, state.player)) {
        const damage = cycle.damage * (1 + Math.max(0, state.floor - 3) * 0.022);
        if (damagePlayer(damage)) surface.lastHit = round;
      }
    }
  }

  const secondEnemyPatterns = {
    guard: { style: "cone", reach: 2.38, cosine: 0.24, windup: 0.74 },
    runner: { style: "dash", reach: 2.80, width: 0.51, velocity: 9.2, windup: 0.60 },
    sentry: { style: "fan", spread: 0.22, windup: 0.86 },
    lancer: { style: "cone", reach: 3.18, cosine: 0.34, windup: 0.78 },
    mortar: { style: "cluster", windup: 1.02 },
    warden: { style: "dash", reach: 3.55, width: 0.61, velocity: 7.3, windup: 0.85 },
    skirmisher: { style: "cone", reach: 2.52, cosine: 0.04, windup: 0.70 },
    breaker: { style: "rail", reach: 4.35, width: 0.91, windup: 0.94 },
    marksman: { style: "lead", velocity: 12.7, windup: 0.91 },
    saboteur: { style: "mine-line", windup: 0.88 },
  };

  function walkingAttackTarget(enemy, aim, distance, radius) {
    let position = { x: enemy.x, y: enemy.y };
    const steps = Math.ceil(distance / 0.22);
    for (let index = 1; index <= steps; index++) {
      const offset = distance * index / steps;
      const x = enemy.x + aim.x * offset;
      const y = enemy.y + aim.y * offset;
      if (!openStep(position, x, y, radius)) break;
      position = { x, y };
    }
    return position;
  }

  function advanceLancer(enemy, delta) {
    const charge = enemy.releasedCharge;
    if (charge) {
      const target = { x: enemy.aimX, y: enemy.aimY };
      const remaining = distance(enemy, target);
      const step = Math.min(delta * charge.velocity, remaining);
      const x = enemy.x + enemy.facingX * step;
      const y = enemy.y + enemy.facingY * step;
      if (step > 0 && openStep(enemy, x, y, enemyTypes[enemy.kind].radius)) {
        enemy.x = x;
        enemy.y = y;
        enemy.moving = true;
        if (!enemy.chargeHit && distance(enemy, state.player) <= charge.width + playerRadius &&
            closeReach(enemy, state.player) && hasLineOfSight(enemy, state.player)) {
          enemy.chargeHit = true;
          receiveEnemyHit(enemy.damage);
        }
      } else {
        enemy.chargeTime = 0;
      }
      enemy.chargeTime = Math.max(0, enemy.chargeTime - delta);
      if (distance(enemy, target) < 0.02 || enemy.chargeTime === 0) {
        enemy.chargeTime = 0;
        enemy.releasedCharge = undefined;
        enemy.recover = Math.max(enemy.recover, 0.38);
      }
      return;
    }
    enemy.chargeTime -= delta;
    const x = enemy.x + enemy.facingX * delta * 10;
    const y = enemy.y + enemy.facingY * delta * 10;
    if (!openStep(enemy, x, y, enemyTypes.lancer.radius) || distance(enemy, { x: enemy.aimX, y: enemy.aimY }) < 0.22) {
      enemy.chargeTime = 0;
      return;
    }
    enemy.x = x;
    enemy.y = y;
    enemy.moving = true;
    if (!enemy.chargeHit && distance(enemy, state.player) < 0.75 && closeReach(enemy, state.player)) {
      enemy.chargeHit = true;
      receiveEnemyHit(enemy.damage);
    }
  }

  function mortarSalvo(enemy, player, attackRate) {
    const mark = (x, y, remaining) => ({
      x: Math.max(playerRadius, Math.min(state.map.width - playerRadius, x)),
      y: Math.max(playerRadius, Math.min(state.map.height - playerRadius, y)),
      kind: "mortar", radius: 1.32 + playerRadius * .4, remaining, active: false, damage: enemy.damage,
      coordinatedBy: enemy.coordinatedBy,
    });
    state.mortarTargets.push(mark(player.x, player.y, enemy.windup));
    if (enemy.attackCue?.style === "cluster") {
      const aim = direction(player.x - enemy.x, player.y - enemy.y) ?? { x: 1, y: 0 };
      for (const side of [-1, 1]) {
        const x = player.x + aim.x * 1.15 - aim.y * side * 2.15;
        const y = player.y + aim.y * 1.15 + aim.x * side * 2.15;
        if (!walkable(x, y, 0.38) || !withinTier(player, { x, y })) continue;
        state.mortarTargets.push({ ...mark(x, y, enemy.windup + (side < 0 ? 0.24 : 0.43) / attackRate), radius: 1.20 });
      }
      return;
    }
    if (state.floor >= 8) {
      const aim = inputDirection() || direction(player.x - enemy.x, player.y - enemy.y) || { x: 1, y: 0 };
      state.mortarTargets.push(mark(player.x + aim.x * 2.6, player.y + aim.y * 2.6, enemy.windup + 0.28 / attackRate));
    }
  }

  function layMines(enemy, player, barrier = false) {
    const aim = inputDirection() || direction(player.x - enemy.x, player.y - enemy.y);
    const placements = [player];
    if (barrier && aim) {
      for (const side of [-1, 1]) {
        placements.push({ x: player.x + aim.x * 0.50 - aim.y * side * 1.75,
          y: player.y + aim.y * 0.50 + aim.x * side * 1.75 });
      }
    } else if (aim) {
      placements.push({ x: player.x + aim.x * 2.25, y: player.y + aim.y * 2.25 });
      if (difficultyRules().mines > 2) placements.push({ x: player.x - aim.y * 1.7, y: player.y + aim.x * 1.7 });
    }
    for (const [index, { x, y }] of placements.entries()) {
      if (!walkable(x, y, 0.38) || !withinTier({ x, y }, player) || !hasLineOfSight(enemy, { x, y })) continue;
      state.mortarTargets.push({ x, y, kind: "mine", radius: 0.93, remaining: 0.74 + index * 0.19,
        active: false, damage: enemy.damage });
    }
  }

  function aimEnemyPattern(enemy, cue, player, aim, gap, radius) {
    let target = player;
    if ((cue.style === "dash" || cue.style === "rail") && aim) {
      const travel = cue.style === "dash" ? Math.min(gap + 0.45, cue.reach) : cue.reach;
      target = walkingAttackTarget(enemy, aim, travel, radius);
    } else if (cue.style === "lead") {
      const motion = inputDirection() ?? direction(player.velocityX ?? 0, player.velocityY ?? 0);
      if (motion) {
        const lead = Math.min(2.25, 1.0 + gap * 0.18);
        const predicted = { x: player.x + motion.x * lead, y: player.y + motion.y * lead };
        if (walkable(predicted.x, predicted.y, playerRadius) && withinTier(player, predicted) &&
            hasLineOfSight(enemy, predicted, true)) target = predicted;
      }
    }
    enemy.aimX = target.x;
    enemy.aimY = target.y;
  }

  function releaseEnemyPattern(enemy, cue, player) {
    const target = { x: enemy.aimX, y: enemy.aimY };
    const aim = direction(target.x - enemy.x, target.y - enemy.y) ?? { x: enemy.facingX, y: enemy.facingY };
    switch (cue.style) {
      case "fan":
        for (const spread of [-cue.spread, 0, cue.spread]) fireAimedBolt(enemy, spread);
        break;
      case "lead":
        fireAimedBolt(enemy, 0, cue.velocity);
        break;
      case "dash": {
        const travel = distance(enemy, target);
        if (travel <= 0.02) break;
        setFacing(enemy, aim);
        enemy.chargeTime = travel / cue.velocity;
        enemy.chargeHit = false;
        enemy.releasedCharge = cue;
        addEffect("charge", enemy, 0.30);
        break;
      }
      case "cone": {
        const toward = direction(player.x - enemy.x, player.y - enemy.y);
        addEffect("danger", enemy, 0.24);
        if ((!toward || aim.x * toward.x + aim.y * toward.y >= cue.cosine) && distance(enemy, player) <= cue.reach &&
            closeReach(enemy, player) && hasLineOfSight(enemy, player)) receiveEnemyHit(enemy.damage);
        break;
      }
      case "rail": {
        const reach = distance(enemy, target);
        for (let index = 0; index < 3; index++) {
          const offset = 1.15 + index * 1.45;
          if (offset > reach) break;
          state.mortarTargets.push({ x: enemy.x + aim.x * offset, y: enemy.y + aim.y * offset, radius: cue.width,
            kind: "aftershock", remaining: 0.48 + index * 0.18, damage: enemy.damage, active: false });
        }
        break;
      }
      case "mine-line":
        layMines(enemy, target, true);
        break;
    }
  }

  function updateMortars(delta) {
    for (const marker of state.mortarTargets) {
      marker.remaining -= delta;
      if (marker.kind === "mine") {
        marker.active = marker.remaining <= 0;
        if (marker.active && marker.remaining > -2.4 && distance(marker, state.player) <= marker.radius &&
            withinTier(marker, state.player) && hasLineOfSight(marker, state.player) && receiveEnemyHit(marker.damage)) {
          marker.remaining = -2.4;
          addEffect("danger", marker, .25);
        }
        continue;
      }
      if (!marker.active && marker.coordinatedBy && !coordinatedAttackActive(marker.coordinatedBy)) {
        marker.remaining = -.31;
        continue;
      }
      if (marker.remaining > 0 || marker.active) continue;
      marker.active = true;
      if (marker.kind === "mortar") audio?.effect?.("mortar");
      state.cameraShake = Math.max(state.cameraShake, 0.15);
      if (distance(marker, state.player) <= marker.radius && withinTier(marker, state.player) &&
          (marker.kind !== "aftershock" || hasLineOfSight(marker, state.player))) receiveEnemyHit(marker.damage);
    }
    state.mortarTargets = state.mortarTargets.filter((marker) => marker.remaining > (marker.kind === "mine" ? -2.4 : -0.30));
  }

  function updateBolts(delta) {
    for (const bolt of state.projectiles) {
      const travel = Math.min(delta, bolt.life);
      bolt.life -= travel;
      advanceHostileBolt(bolt, travel);
    }
    state.projectiles = state.projectiles.filter((bolt) => bolt.life > 0);
  }

  const supportKinds = new Set(["sentry", "marksman", "mortar"]);
  const frontlineKinds = new Set(["guard", "runner", "lancer", "warden", "skirmisher", "breaker"]);
  const supportPositions = new WeakMap();

  function combatFormation(enemies) {
    const front = enemies.filter(({ kind }) => frontlineKinds.has(kind));
    const support = enemies.filter(({ kind }) => supportKinds.has(kind));
    if (!front.length || !support.length) return null;
    const player = state.player;
    const lead = front.reduce((closest, enemy) => distance(enemy, player) < distance(closest, player) ? enemy : closest);
    if (distance(lead, player) > 11.2 || !support.some((enemy) => distance(enemy, lead) < 12)) return null;
    return { lead, front, support };
  }

  function allyInFireLane(origin, target, front) {
    const aim = direction(target.x - origin.x, target.y - origin.y);
    if (!aim) return false;
    const length = distance(origin, target);
    return front.some((enemy) => {
      const x = enemy.x - origin.x;
      const y = enemy.y - origin.y;
      const along = aim.x * x + aim.y * y;
      return along > .42 && along < length - .26 && Math.abs(aim.x * y - aim.y * x) < enemyTypes[enemy.kind].radius + .18
        && withinTier(origin, enemy);
    });
  }

  function supportSteering(enemy, formation, type, clearSight) {
    const player = state.player;
    const mortar = enemy.kind === "mortar";
    const gap = distance(enemy, player);
    const fireLaneClear = mortar || !allyInFireLane(enemy, player, formation.front);
    const flank = direction(formation.lead.x - player.x, formation.lead.y - player.y) ??
      direction(enemy.x - player.x, enemy.y - player.y) ?? { x: 1, y: 0 };
    const trail = (enemy.x - formation.lead.x) * flank.x + (enemy.y - formation.lead.y) * flank.y;
    const minimum = mortar ? 4.9 : 3.8;
    if (clearSight && fireLaneClear && gap >= minimum && trail > -.40 && gap <= type.range * .91) {
      supportPositions.delete(enemy);
      return null;
    }

    const route = { state, walkable, openStep };
    const cached = supportPositions.get(enemy);
    if (cached && state.elapsed < cached.until && distance(cached.player, player) < 1.25) {
      return cached.destination ? window.TowerPursuit.direction(enemy, null, type.radius,
        { ...route, destination: cached.destination }) : null;
    }
    const preferred = Math.min(mortar ? 6.35 : 5.35, Math.max(minimum + .55, distance(formation.lead, player) + 1.15));
    const side = formation.support.indexOf(enemy) % 2 ? -1 : 1;
    const positions = [];
    for (const radius of [preferred, preferred - .85, preferred + .75]) {
      for (const offset of [side * 1.6, -side * 1.6, side * 2.7, -side * 2.7, 0]) {
        const destination = { x: player.x + flank.x * radius - flank.y * offset,
          y: player.y + flank.y * radius + flank.x * offset };
        const range = distance(destination, player);
        if (range < minimum || range > type.range * .92 || !walkable(destination.x, destination.y, type.radius) ||
            (!mortar && (!hasLineOfSight(destination, player, true) || allyInFireLane(destination, player, formation.front)))) continue;
        const crowd = formation.support.some((ally) => ally !== enemy && distance(ally, destination) < 1.15);
        positions.push({ destination, cost: distance(enemy, destination) + (offset * side < 0 ? .55 : 0) + (crowd ? 2.2 : 0) });
      }
    }

    for (const { destination } of positions.sort((a, b) => a.cost - b.cost).slice(0, 4)) {
      const steering = window.TowerPursuit.direction(enemy, null, type.radius, { ...route, destination });
      if (!steering) continue;
      supportPositions.set(enemy, { destination, player: { x: player.x, y: player.y }, until: state.elapsed + .50 });
      return steering;
    }
    supportPositions.set(enemy, { player: { x: player.x, y: player.y }, until: state.elapsed + .32 });
    return null;
  }

  function enemyAttackRate(kind) {
    return supportKinds.has(kind) ? Math.min(1.5, 1 + (state.floor - 1) * .01) : 1;
  }

  function nextEnemyCue(enemy) {
    const turn = (enemy.patternSeed ?? enemy.id) ^ (enemy.patternTurn ?? 0);
    return enemy.patternCount === 2 && (turn & 1) !== 0 ? secondEnemyPatterns[enemy.kind] : undefined;
  }

  function beginEnemyAttack(enemy, cue, windup, attackRate, reach, enraged = false) {
    const kind = enemy.kind;
    const type = enemyTypes[kind];
    const player = state.player;
    const aim = direction(player.x - enemy.x, player.y - enemy.y);
    const gap = distance(enemy, player);
    const pressured = state.alarm || (state.hazard === "pressure" && state.elapsed >= 20);
    enemy.windup = windup;
    enemy.attackCue = cue;
    enemy.attackRange = reach;
    enemy.patternTurn = (enemy.patternTurn ?? 0) + 1;
    enemy.cooldown = windup + Math.max(.38, type.cooldown * difficultyRules().interval * (pressured ? .77 : 1) *
      (enemy.faction === "creature" ? .88 : 1) * (enraged ? .83 : 1)) / attackRate;
    enemy.guarded = false;
    if (cue && !(enemy.coordinatedBy && cue.style === "lead")) {
      aimEnemyPattern(enemy, cue, player, aim, gap, type.radius);
    } else if (kind === "sentry" || kind === "marksman" || kind === "skirmisher" || kind === "saboteur") {
      enemy.aimX = player.x;
      enemy.aimY = player.y;
    } else if (kind === "lancer" && aim) {
      const travel = Math.min(4.6, gap + .42);
      enemy.aimX = enemy.x + aim.x * travel;
      enemy.aimY = enemy.y + aim.y * travel;
    }
    if (kind === "mortar") mortarSalvo(enemy, player, attackRate);
  }

  function cancelSupportAttack(enemy) {
    const signal = enemy.coordinatedBy;
    if (!signal) return;
    delete enemy.coordinatedBy;
    if (enemy.kind === "mortar") {
      state.mortarTargets = state.mortarTargets.filter((marker) => marker.active ||
        marker.coordinatedBy?.id !== signal.id || marker.coordinatedBy.turn !== signal.turn);
    }
  }

  function coordinatedAttackActive(signal) {
    return state.enemies.some((enemy) => enemy.id === signal.id && enemy.hp > 0 && enemy.coordinatingTurn === signal.turn);
  }

  function coordinateSupport(lead, leadCue, windup, formation, delta) {
    const player = state.player;
    const gap = distance(lead, player);
    const chargeDelay = leadCue?.style === "dash" ? Math.max(0, gap - leadCue.width - playerRadius) / leadCue.velocity
      : leadCue?.style === "rail" ? .48 + Math.max(0, Math.min(2, Math.round((gap - 1.15) / 1.45))) * .18
      : lead.kind === "lancer" ? Math.max(0, gap - .75) / 10 : 0;
    for (const shooter of formation.support) {
      if (shooter.cooldown > delta || shooter.windup > 0 || shooter.volleyAt != null || distance(shooter, lead) >= 12) continue;
      const kind = shooter.kind;
      const type = enemyTypes[kind];
      const shotGap = distance(shooter, player);
      const mortar = kind === "mortar";
      if (shotGap < Math.max(mortar ? 4.8 : 3.5, gap + .45) || shotGap > type.range * .94 ||
          (!mortar && (!hasLineOfSight(shooter, player, true) || allyInFireLane(shooter, player, formation.front)))) continue;
      const cue = nextEnemyCue(shooter);
      const rate = enemyAttackRate(kind);
      const flight = mortar ? 0 : Math.max(0, shotGap - .34 - playerRadius - .14) / (cue?.velocity ?? 8.2);
      const normalWindup = (cue?.windup ?? type.windup * difficultyRules().windup) / rate;
      const minimumTell = Math.max(.38, normalWindup * .76);
      // Time the projectile contact after the melee hit, rather than making both enemies release simultaneously.
      const leadWindup = Math.max(windup, minimumTell + flight - chargeDelay - .18);
      if (leadWindup - windup > .48) continue;
      const turn = (lead.patternTurn ?? 0) + 1;
      lead.coordinatingTurn = turn;
      shooter.coordinatedBy = { id: lead.id, turn };
      shooter.engaged = true;
      setFacing(shooter, direction(player.x - shooter.x, player.y - shooter.y));
      beginEnemyAttack(shooter, cue, leadWindup + chargeDelay + .18 - flight, rate, type.range);
      return leadWindup;
    }
    return windup;
  }

  function updateEnemy(enemy, allies, delta, formation) {
    const player = state.player;
    const type = enemyTypes[enemy.kind];
    const difficulty = difficultyRules();
    const marksman = enemy.kind === "marksman";
    const saboteur = enemy.kind === "saboteur";
    const skirmisher = enemy.kind === "skirmisher";
    const breaker = enemy.kind === "breaker";
    const ranged = enemy.kind === "sentry" || marksman;
    const runner = enemy.kind === "runner";
    const mortar = enemy.kind === "mortar";
    const attackRate = enemyAttackRate(enemy.kind);
    const lancer = enemy.kind === "lancer";
    const boss = enemy.kind === "boss";
    const signatureBoss = boss && Boolean(enemy.bossProfile?.sequence?.length);
    const creature = enemy.faction === "creature";
    const enraged = boss && state.bossPhaseTwo;
    const pressured = state.alarm || (state.hazard === "pressure" && state.elapsed >= 20);
    enemy.flash = Math.max(0, enemy.flash - delta);
    enemy.recover = Math.max(0, (enemy.recover ?? 0) - delta);
    enemy.moving = false;
    enemy.cooldown = Math.max(0, enemy.cooldown - delta);
    enemy.attackRange = (enemy.windup > 0 ? enemy.attackCue?.reach : undefined) ?? (type.range + (enraged ? 0.22 : 0));
    enemy.guarded = enemy.kind === "warden" && enemy.windup <= 0 && enemy.recover <= 0 && !(enemy.chargeTime > 0);
    if (enraged && !state.bossFirstRelease) return;

    if (enemy.volleyAt != null && state.elapsed >= enemy.volleyAt) {
      const side = (enemy.id + enemy.volleyShots) % 2 ? 1 : -1;
      fireAimedBolt(enemy, side * 0.085);
      enemy.volleyShots--;
      enemy.volleyAt = enemy.volleyShots > 0 ? state.elapsed + 0.24 / attackRate : undefined;
    }

    if (signatureBoss && state.bossTargets.length) {
      enemy.windup = Math.max(0, enemy.windup - delta);
      // Finish a pursuit already in progress in a save from an older build.
      if (!state.bossTargets[0].bossStyle && enemy.bossMove === "pursuit" && enemy.windup > 0 && enemy.windup < 0.48) {
        const target = { x: enemy.aimX, y: enemy.aimY };
        const lunge = direction(target.x - enemy.x, target.y - enemy.y);
        if (lunge && distance(enemy, target) > 0.76) {
          enemy.moving = move(enemy, lunge.x * delta * 5.1, lunge.y * delta * 5.1, type.radius);
        }
      }
      return;
    }
    if (signatureBoss) enemy.windup = 0;

    if (enemy.chargeTime > 0) {
      advanceLancer(enemy, delta);
      return;
    }

    if (enemy.windup > 0) {
      if (enemy.coordinatedBy && !coordinatedAttackActive(enemy.coordinatedBy)) {
        cancelSupportAttack(enemy);
        enemy.windup = 0;
        enemy.attackCue = undefined;
        enemy.cooldown = Math.min(enemy.cooldown, .30);
        return;
      }
      if (skirmisher && !enemy.attackCue && enemy.windup > type.windup * 0.59) {
        const step = delta * (enemy.id % 2 ? 2.3 : -2.3);
        enemy.moving = move(enemy, -enemy.facingY * step, enemy.facingX * step, type.radius);
      }
      enemy.windup = Math.max(0, enemy.windup - delta);
      if (enemy.windup === 0) {
        delete enemy.coordinatedBy;
        enemy.recover = breaker ? 0.62 : boss || mortar || enemy.kind === "warden" ? 0.40 : 0.28;
        if (enemy.attackCue) {
          const cue = enemy.attackCue;
          enemy.attackCue = undefined;
          releaseEnemyPattern(enemy, cue, player);
          return;
        }
        if (ranged) {
          fireAimedBolt(enemy);
          if (marksman) {
            enemy.volleyShots = difficulty.shots - 1;
            enemy.volleyAt = state.elapsed + 0.24 / attackRate;
          }
          return;
        }
        if (mortar) return;
        if (saboteur) {
          layMines(enemy, { x: enemy.aimX, y: enemy.aimY });
          return;
        }
        if (lancer) {
          enemy.chargeTime = Math.min(0.46, distance(enemy, { x: enemy.aimX, y: enemy.aimY }) / 10);
          enemy.chargeHit = false;
          addEffect("charge", enemy, 0.30);
          return;
        }
        addEffect("danger", enemy, boss ? 0.40 : 0.24);
        const line = skirmisher ? direction(enemy.aimX - enemy.x, enemy.aimY - enemy.y) : null;
        const toward = line && direction(player.x - enemy.x, player.y - enemy.y);
        if (breaker) state.mortarTargets.push({ x: enemy.x, y: enemy.y, radius: 3.04 + playerRadius * .4, kind: "aftershock",
          remaining: 0.80, damage: Math.round(enemy.damage * 0.64), active: false });
        if ((!toward || line.x * toward.x + line.y * toward.y >= 0.60) && distance(enemy, player) <= enemy.attackRange &&
            closeReach(enemy, player) && hasLineOfSight(enemy, player)) {
          receiveEnemyHit(enemy.damage + (enraged ? 4 : 0));
        }
      }
      return;
    }

    const gap = distance(enemy, player);
    const aim = direction(player.x - enemy.x, player.y - enemy.y);
    const sight = ranged ? (gap < type.range * 1.10 && hasLineOfSight(enemy, player, true))
      : lancer || saboteur ? (gap < type.range * 1.10 && hasLineOfSight(enemy, player) && closeReach(enemy, player))
      : mortar || (closeReach(enemy, player) &&
        (!formation || !frontlineKinds.has(enemy.kind) || hasLineOfSight(enemy, player)));
    const detection = 10.5 + (creature ? 1.65 : 0);
    const heardCombat = gap < detection + 3 && allies.some((ally) => ally !== enemy
      && (ally.windup > 0 || ally.flash > 0) && distance(ally, enemy) < 5.2);
    const supporting = (ranged || mortar) && formation && distance(formation.lead, enemy) < 12;
    if (gap < detection || enemy.hp < enemy.maxHp || boss || heardCombat || (supporting && formation.lead.engaged)) {
      enemy.engaged = true;
    }
    setFacing(enemy, aim);
    const cue = nextEnemyCue(enemy);
    const reach = cue?.reach ?? enemy.attackRange;
    const supportStep = supporting && enemy.engaged ? supportSteering(enemy, formation, type, sight) : null;
    const fireBlocked = supporting && ranged && allyInFireLane(enemy, player, formation.front);
    const lead = supporting && formation.lead;
    const waitingForCharge = lead && lead.cooldown <= .30 && lead.windup <= 0 && !(lead.chargeTime > 0) &&
      distance(lead, player) < enemyTypes[lead.kind].range + .9 && closeReach(lead, player) &&
      hasLineOfSight(lead, player);
    if (!supportStep && !fireBlocked && !waitingForCharge && !signatureBoss && sight && gap <= reach * .94 && enemy.cooldown <= 0
        && (ranged || mortar || lancer || hasLineOfSight(enemy, player))) {
      const baseWindup = (cue?.windup ?? type.windup * difficulty.windup * (enraged ? .86 : 1)) / attackRate;
      const nearbyWindup = !ranged && !mortar && !lancer && !boss && allies.some((ally) => ally !== enemy
        && Math.abs(ally.windup - baseWindup) < .14 && distance(ally, player) < 2.4);
      if (nearbyWindup) return;
      delete enemy.coordinatingTurn;
      const windup = enemy === formation?.lead ? coordinateSupport(enemy, cue, baseWindup, formation, delta) : baseWindup;
      beginEnemyAttack(enemy, cue, windup, attackRate, reach, enraged);
      return;
    }
    const flankWithLead = formation && enemy !== formation.lead && frontlineKinds.has(enemy.kind) &&
      distance(enemy, formation.lead) < 6 && gap > reach * .94 && gap < 7.2;
    const pursue = !sight || gap > (ranged || mortar || saboteur ? type.range * 0.86 : Math.min(enemy.attackRange * 0.76, 1.42));
    const retreat = (ranged || mortar || saboteur) && sight && gap < (ranged ? 3.2 : 2.75);
    if (aim && enemy.engaged && (supportStep || pursue || retreat)) {
      const bossSpeed = signatureBoss ? (bossPacing[enemy.bossProfile.style]?.speed ?? 1) : 1;
      const scaling = enemyScalingByVersion[state.enemyScalingVersion];
      const regularPursuit = boss ? 1 : (scaling?.regularPursuit ?? 1);
      const pursuitSpeed = ranged || mortar || saboteur ? 1
        : regularPursuit * (1 + lateFloorProgress(state.floor) * (scaling?.latePursuit ?? 0));
      const speed = (type.speed + (creature ? (runner ? 0.33 : 0.24) : 0)) * bossSpeed * difficulty.speed * pursuitSpeed;
      const step = speed * (enraged ? secondBossPhase.speed : 1) * (pressured ? 1.22 : 1) *
        (enemy.recover > 0 ? 0.56 : 1) * delta;
      let x = retreat ? -aim.x : aim.x;
      let y = retreat ? -aim.y : aim.y;
      if (flankWithLead && sight) {
        const side = enemy.id % 2 ? 1 : -1;
        x -= aim.y * side * .58;
        y += aim.x * side * .58;
      } else if (runner && sight && gap > enemy.attackRange && gap < (creature ? 5.2 : 3.8)) {
        const side = enemy.id % 2 ? 1 : -1;
        const drift = creature ? 0.55 : 0.36;
        x -= aim.y * side * drift;
        y += aim.x * side * drift;
      }
      for (const ally of allies) {
        if (ally === enemy || ally.hp <= 0) continue;
        const separation = distance(ally, enemy);
        if (separation < 0.92 && separation > 0.01) {
          const weight = (0.92 - separation) / separation;
          x += (enemy.x - ally.x) * weight;
          y += (enemy.y - ally.y) * weight;
        }
      }
      const desired = direction(x, y) || aim;
      const steering = supportStep || (retreat ? desired
        : window.TowerPursuit.direction(enemy, desired, type.radius, { state, walkable, openStep }));
      if (steering) enemy.moving = move(enemy, steering.x * step, steering.y * step, type.radius);
    }
  }

  function updateCombatWave(remaining) {
    if (state.wave > 1 || !stage.wave.length) return;
    const deep = state.floor >= content.frontierFloor;
    const baseTrigger = state.floor === 1 ? 1 : deep ? 3 : 2;
    const earlier = state.enemyScalingVersion >= 5 ? Number(state.floor >= 6) + Number(state.floor >= 21) : 0;
    const trigger = earlier ? Math.min(baseTrigger + earlier, state.enemies.length - 1) : baseTrigger;
    if (!state.waveArrival) {
      if (state.kind !== "combat" || remaining > trigger) return;
      const warning = deep ? 1.0 : 1.18;
      state.waveArrival = state.elapsed + warning;
      notify(deep ? "다른 무리가 합류합니다." : "경비 증원이 다가옵니다.", 1600);
      for (const enemy of stage.wave) addEffect("charge", enemy, warning);
    }
    if (state.elapsed < state.waveArrival) return;
    state.wave = 2;
    state.waveArrival = 0;
    for (const entry of stage.wave) {
      state.enemies.push(createEnemy({ ...entry, engaged: true }, state.enemies.length, state.floor,
        state.routeEffects?.enemyDamageMultiplier, state.enemyScalingVersion));
    }
    state.cameraShake = Math.max(state.cameraShake, 0.17);
    syncMusic();
  }

  function installBossGate() {
    const boss = state.pendingBoss;
    if (!boss) return;
    const walls = state.obstacles.filter((wall) => !wall.bossGateDecor && !wall.bossPassageWall);
    const map = { ...stage, obstacles: walls, spawn: state.player };
    const access = content.layoutAccess(map, .55, playerRadius);
    if (!access) return;

    const width = 2.10;
    const height = 2.65;
    const frameHeight = height + .335;
    const halfOpening = width / 2;
    const candidates = [];
    for (const wall of walls) {
      if (wall.fixture || wall.gateDecor) continue;
      const horizontal = wall.w > wall.h;
      const length = horizontal ? wall.w : wall.h;
      const depth = horizontal ? wall.h : wall.w;
      if (length < width + 1.05 || depth > 4.4) continue;
      const limit = (length - width - 1.05) / 2;
      const cuts = new Set([0, Math.max(-limit, Math.min(limit, horizontal ? boss.x - wall.x : boss.y - wall.y))]);
      for (let offset = .36; offset < limit + .001; offset += .36) {
        cuts.add(-offset);
        cuts.add(offset);
      }
      for (const cut of cuts) {
        const x = wall.x + (horizontal ? cut : 0);
        const y = wall.y + (horizontal ? 0 : cut);
        const score = distance({ x, y }, boss) + Math.max(0, depth - .58) * 2.4;
        candidates.push({ wall, x, y, horizontal, length, depth, cut, score });
      }
    }

    for (const candidate of candidates.sort((a, b) => a.score - b.score)) {
      const { wall, x, y, horizontal, length, depth, cut } = candidate;
      const nearSide = Math.sign(horizontal ? state.player.y - y : state.player.x - x) || 1;
      const radius = enemyTypes.boss.radius;
      const slices = [[-length / 2, cut - halfOpening], [cut + halfOpening, length / 2]].map(([from, to]) => {
        const offset = (from + to) / 2;
        const span = to - from;
        return { ...wall, x: wall.x + (horizontal ? offset : 0), y: wall.y + (horizontal ? 0 : offset),
          w: horizontal ? span : depth, h: horizontal ? depth : span,
          height: frameHeight, panelHeight: frameHeight, embeddedGateWall: true };
      });
      const openWalls = walls.flatMap((entry) => entry === wall ? slices : [entry]);
      for (const side of [nearSide, -nearSide]) {
        const aim = horizontal ? { x: 0, y: side } : { x: side, y: 0 };
        const point = (along) => ({ x: x + aim.x * along, y: y + aim.y * along });
        const front = depth / 2 + 1.12;
        const end = point(front);
        if (!access.reaches(end, playerRadius)) continue;
        const approach = content.layoutAccess({ ...map, obstacles: openWalls, spawn: end }, .64, radius);
        if (!approach?.reaches(state.player, playerRadius)) continue;
        for (const rear of [depth / 2 + 1.95, depth / 2 + 1.35]) {
          const start = point(-rear);
          if (!withinTier(start, end, .08) || !approach.link(end, start, radius)) continue;
          const steps = Math.ceil((front + rear) / .22);
          const step = (index) => point(-rear + (front + rear) * index / steps);
          if (!Array.from({ length: steps }, (_, i) => i).every((i) => approach.link(step(i), step(i + 1), radius))) continue;

          // While closed, the gate fills exactly the same footprint as the removed wall section.
          const leaf = { x, y, w: horizontal ? width : depth, h: horizontal ? depth : width,
            height: frameHeight, bossGateLeaf: true, bossGateDecor: true };
          state.bossGate = { x, y, axis: horizontal ? "y" : "x", width, apertureHeight: height,
            jambDepth: depth, jambOffset: 0, panelOffset: (depth / 2 - .10) * side - .145,
            passageDepth: rear + .18, embedded: true, progress: 0, start, end, aim };
          state.obstacles = [...openWalls, leaf];
          return;
        }
      }
    }
  }

  function updateBossArrival(remaining, delta) {
    const boss = state.pendingBoss;
    if (!boss || remaining > 0 || state.player.pendingHits.length) return;
    const gate = state.bossGate;
    if (state.bossArrivalAt === undefined) {
      state.bossArrivalAt = state.elapsed + bossDoorDuration;
      if (gate) {
        gate.openingAt = state.elapsed;
        audio?.effect?.("boss-door");
      }
      state.projectiles = [];
      state.playerProjectiles = [];
      state.player.pendingStrike = undefined;
      state.mortarTargets = [];
      notify("선발대 격파 · 관문 개방");
      return;
    }
    if (gate) {
      gate.progress = Math.max(0, Math.min(1, 1 - (state.bossArrivalAt - state.elapsed) / bossDoorDuration));
      if (gate.progress < 1) return;
      if (!gate.walking) {
        state.obstacles = state.obstacles.filter((wall) => !wall.bossGateLeaf);
        Object.assign(boss, gate.start);
        setFacing(boss, gate.aim);
        gate.walking = true;
      }
      const end = gate.clearanceStep ?? gate.end;
      const gap = distance(boss, end);
      const aim = direction(end.x - boss.x, end.y - boss.y);
      if (aim) {
        const advance = Math.min(gap, bossEntranceSpeed * delta);
        setFacing(boss, aim);
        boss.moving = true;
        boss.x += aim.x * advance;
        boss.y += aim.y * advance;
        if (gap - advance > .001) return;
      }
      if (!gate.clearanceStep && distance(boss, state.player) < 1.8) {
        const away = Math.atan2(boss.y - state.player.y, boss.x - state.player.x);
        for (let index = 0; index < 8; index++) {
          const angle = away + index * Math.PI / 4;
          const aim = { x: Math.cos(angle), y: Math.sin(angle) };
          const position = walkingAttackTarget(boss, aim, 2.1, enemyTypes.boss.radius);
          if (distance(position, state.player) < 1.8 ||
              (position.x - gate.x) * gate.aim.x + (position.y - gate.y) * gate.aim.y < .58) continue;
          gate.clearanceStep = position;
          return;
        }
      }
      gate.walking = false;
      gate.completedAt = state.elapsed;
    } else if (state.elapsed < state.bossArrivalAt) return;

    boss.moving = false;
    state.enemies.push(boss);
    delete state.pendingBoss;
    delete state.bossArrivalAt;
    state.bossShockCooldown = .9;
    notify((stage.bossName ?? "수호자") + " 등장");
    syncMusic();
  }

  function updateAlarm() {
    if (!state.timeLimit || state.elapsed < state.timeLimit) return;
    if (!state.alarm) {
      state.alarm = true;
      notify("경보 작동 · 순찰 병력이 추가됩니다.");
      for (const enemy of stage.reinforcements) addEffect("danger", enemy, 0.80);
    }
    if (state.patrolsArrived || state.elapsed < state.timeLimit + 0.8) return;
    state.patrolsArrived = true;
    for (const patrol of stage.reinforcements) {
      state.enemies.push(createEnemy(patrol, state.enemies.length, state.floor,
        state.routeEffects?.enemyDamageMultiplier, state.enemyScalingVersion));
    }
    syncMusic();
  }

  const bossAttacks = {
    warden: [["sweep", "pressure-gates", "rupture"], ["shield-rush", "pressure-gates", "rupture"]],
    hunter: [["pursuit", "pincer", "barrage"], ["pincer", "pursuit", "barrage"]],
    engine: [["barrage", "live-cross", "crossfire"], ["crossfire", "live-cross", "barrage"]],
    beast: [["rupture", "collapse", "pursuit"], ["collapse", "rupture", "pursuit"]],
    stellar: [["orbit", "star-lattice", "crossfire"], ["star-lattice", "orbit", "crossfire"]],
  };

  function bossDice(boss) {
    const legacyRolls = stage.rolls?.slice(-3);
    const legacy = legacyRolls?.map((roll) => typeof roll === "number" ? roll : roll.value);
    return boss.bossProfile.dice ?? {
      environment: legacy?.[0] ?? 1, layout: legacy?.[1] ?? 1, encounter: legacy?.[2] ?? 1,
    };
  }

  function bossSignatureMoves(boss) {
    const kit = bossAttacks[boss.bossProfile.style] ?? bossAttacks.warden;
    const moves = kit[Number(state.bossPhaseTwo)];
    const { layout, encounter } = bossDice(boss);
    // A style reappears every 40 floors, with a different starting point in its kit.
    const primary = (encounter - 1 + Math.floor(state.floor / 40)) % moves.length;
    if (boss.patternCount !== 2) return [moves[primary]];
    const secondary = (primary + 1 + (layout - 1) % (moves.length - 1)) % moves.length;
    return [moves[primary], moves[secondary]];
  }

  function bossLane(center, xAxis, yAxis, length, width) {
    const clearance = Math.min(width, playerRadius);
    if (!walkable(center.x, center.y, clearance)) return null;
    const span = (sign) => {
      let reach = 0;
      for (let offset = .24; offset <= length + .01; offset += .24) {
        if (!openStep(center, center.x + xAxis * offset * sign, center.y + yAxis * offset * sign, clearance)) break;
        reach = offset;
      }
      return reach;
    };
    const forward = span(1);
    const backward = span(-1);
    const halfLength = (forward + backward) / 2;
    if (halfLength < .48) return null;
    const shift = forward - halfLength;
    return { ...center, kind: "boss-lane", x: center.x + shift * xAxis, y: center.y + shift * yAxis,
      xAxis, yAxis, halfLength, halfWidth: width };
  }

  function bossTargetHits(target, player, signature) {
    if (target.kind === "boss-shot" || target.charge || !withinTier(target, player)) return false;
    if (target.kind === "boss-lane") {
      const dx = player.x - target.x;
      const dy = player.y - target.y;
      const along = dx * target.xAxis + dy * target.yAxis;
      const across = dy * target.xAxis - dx * target.yAxis;
      if (Math.abs(along) > target.halfLength || Math.abs(across) > target.halfWidth) return false;
      return hasLineOfSight({ x: target.x + along * target.xAxis, y: target.y + along * target.yAxis }, player);
    }
    const range = distance(target, player);
    if (range > target.radius || range < (target.innerRadius ?? 0) || (signature && !hasLineOfSight(target, player))) return false;
    if (target.kind !== "boss-sweep" || range < .28) return true;
    const angle = Math.atan2(player.y - target.y, player.x - target.x) - target.aimAngle;
    return Math.cos(angle) >= Math.cos(target.halfAngle);
  }

  function bossCharge(boss, aimAngle, reach, width) {
    const xAxis = Math.cos(aimAngle);
    const yAxis = Math.sin(aimAngle);
    let length = 0;
    for (let step = .18; step <= reach; step += .18) {
      if (!openStep(boss, boss.x + xAxis * step, boss.y + yAxis * step, enemyTypes.boss.radius)) break;
      length = step;
    }
    return { kind: "boss-lane", x: boss.x + xAxis * length / 2, y: boss.y + yAxis * length / 2,
      xAxis, yAxis, halfLength: length / 2, halfWidth: width, charge: true, travelLeft: length };
  }

  function startBossSignature(boss, player, mark, technique) {
    const { style: bossStyle, timing = 1, size = 1 } = boss.bossProfile;
    const phaseTwo = state.bossPhaseTwo;
    const { environment, layout, encounter } = bossDice(boss);
    const side = (state.bossSignatureIndex++ + layout) % 2 ? 1 : -1;
    const aimAngle = Math.atan2(player.y - boss.y, player.x - boss.x);
    const baseTiming = timing * difficultyRules().windup;
    const phaseRange = phaseTwo ? secondBossPhase.range : 1;
    const sizeScale = size * (.89 + .022 * environment + .022 * layout + .009 * encounter) * phaseRange;
    const duration = (seconds) => seconds * baseTiming;
    const factor = 1 + (layout - 1) * .07;
    const center = (origin, radius, delay, effect) => ({
      ...mark(origin.x, origin.y, radius * sizeScale, duration(delay)), bossStyle, effect,
    });
    const shot = (angle, count, spread, delay, effect, radial = false) => ({
      ...center(boss, .85, delay, effect), kind: "boss-shot", aimAngle: angle, count, spread,
      radial, shotReach: ((effect === "shell" ? 10 : 8) + environment * .29) * phaseRange,
      velocity: ((effect === "shell" ? 8.8 : 7.1) + environment * .20) * phaseRange,
      targetX: player.x, targetY: player.y,
    });
    const sweep = (angle, width, reach, delay) => ({
      ...center(boss, reach, delay, "slash"), kind: "boss-sweep", aimAngle: angle, halfAngle: width,
    });
    const charge = (effect, reach, follow = null, offset = 0) => {
      const path = bossCharge(boss, aimAngle + offset, reach * factor, .68 * sizeScale);
      if (path.travelLeft < .35) return sweep(aimAngle, 1.03, 2.56, .95);
      const chargeSpeed = phaseTwo ? 10.5 : 8.5;
      return { ...center(boss, .86, .95, effect), ...path, chargeSpeed, follow,
        chargeReach: reach * factor, activeLife: path.travelLeft / chargeSpeed + .18 };
    };
    const lane = (angle, across, length, width, delay, effect) => {
      const xAxis = Math.cos(angle);
      const yAxis = Math.sin(angle);
      return bossLane(center({ x: player.x - yAxis * across, y: player.y + xAxis * across },
        width, delay, effect), xAxis, yAxis, length * factor, width * sizeScale);
    };
    const ring = (origin, inner, outer, delay, effect) => ({
      ...center(origin, outer, delay, effect), kind: "boss-ring", innerRadius: inner * sizeScale,
    });
    const spread = .13 + layout * .036;
    const angleOffset = side * (.36 + .12 * layout);
    let targets;
    switch (technique) {
      case "sweep":
        targets = [sweep(aimAngle, .78 + layout * .075, 3.12, .84)];
        break;
      case "shield-rush":
        targets = [charge("slam", 4.6, "sweep"), lane(aimAngle + angleOffset, side * .95, 3.25, .55, 1.58, "vent")];
        break;
      case "pressure-gates":
        targets = [lane(aimAngle, side * .83, 3.75, .57, .87, "vent"),
          lane(aimAngle + (phaseTwo ? angleOffset * 1.4 : 0), -side * .82, 3.45, .60, 1.29, "vent")];
        if (phaseTwo) targets.push(shot(aimAngle - angleOffset * .30, 3, spread, 1.62, "vent"));
        break;
      case "pursuit":
      case "pincer":
        targets = [charge("trail", technique === "pincer" ? 6.5 : 5.6,
          phaseTwo ? (layout % 2 === 0 ? "charge" : "sweep") : technique === "pincer" ? "sweep" : null,
          technique === "pincer" ? side * .11 : 0)];
        if (phaseTwo) targets.push(lane(aimAngle + angleOffset * .65, side * 1.28, 3.6, .50, 1.58, "trail"));
        break;
      case "barrage":
        targets = [shot(aimAngle, 3, spread, .88, "shell")];
        if (phaseTwo) {
          targets.push(shot(aimAngle + angleOffset * .55, 3, spread, 1.43, "shell"));
          targets.push(lane(aimAngle - angleOffset, -side * .9, 3.1, .52, 1.82, "vent"));
        }
        break;
      case "crossfire":
        targets = [shot(aimAngle, 3 + (encounter % 2) * 2, spread, .83, "shell")];
        if (phaseTwo) {
          targets.push(lane(aimAngle + angleOffset, 0, 3.5, .58, 1.39, "beam"));
          targets.push(shot(aimAngle - angleOffset * .36, 3, spread, 1.65, "shell"));
        } else targets.push(shot(aimAngle + angleOffset * .43, 2, spread, 1.40, "shell"));
        break;
      case "live-cross":
      case "star-lattice": {
        const effect = technique === "live-cross" ? "beam" : "star";
        targets = [lane(aimAngle + angleOffset, 0, 4.0, .54, .94, effect),
          lane(aimAngle - angleOffset, 0, 3.85, .52, 1.24, effect)];
        if (phaseTwo) targets.push(shot(aimAngle + angleOffset, 6 + (encounter % 2) * 2, 0, 1.64, effect, true));
        break;
      }
      case "rupture":
        targets = [ring(boss, 0, 2.35, .85, "quake"), ring(boss, 2.35, 3.95, 1.17, "quake")];
        if (phaseTwo) {
          targets.push(ring(boss, 3.95, 5.50, 1.49, "quake"));
          targets.push(ring(player, 0, 1.22, 1.88, "quake"));
        }
        break;
      case "collapse":
        targets = [ring(player, 1.72, 4.05, .94, "quake"), ring(player, 0, 1.72, 1.46, "quake")];
        if (phaseTwo) targets.push(shot(aimAngle + angleOffset, 5, 0, 1.77, "quake", true));
        break;
      default:
        targets = [shot(aimAngle + angleOffset, 6 + (encounter % 2) * 2, 0, .94, "star", true)];
        targets.push(phaseTwo
          ? shot(aimAngle - angleOffset, 7, 0, 1.52, "star", true)
          : center(player, 1.12, 1.35, "star"));
        if (phaseTwo) targets.push(lane(aimAngle + angleOffset, side * 1.30, 3.8, .52, 1.93, "star"));
        break;
    }
    targets = targets.filter(Boolean);
    if (!targets.length) targets.push(shot(aimAngle, 3, spread, .96, bossStyle === "stellar" ? "star" : "shell"));
    if (phaseTwo && targets.length === 1 && !targets[0].follow) {
      const effect = { warden: "vent", hunter: "trail", engine: "shell", beast: "quake", stellar: "star" }[bossStyle];
      targets.push(shot(aimAngle + angleOffset, 3, spread, 1.54, effect));
    }
    for (const target of targets) target.warningLead = duration(1.04);
    state.bossTargets = targets;
    boss.bossMove = { "shield-rush": "sweep", "pressure-gates": "sweep", pincer: "pursuit",
      "live-cross": "crossfire", collapse: "rupture", "star-lattice": "orbit" }[technique] ?? technique;
    boss.windup = Math.min(...targets.map(({ remaining }) => remaining));
    boss.aimX = player.x;
    boss.aimY = player.y;
    setFacing(boss, { x: Math.cos(aimAngle), y: Math.sin(aimAngle) });
  }

  function advanceBossCharge(boss, player, target, delta, damage) {
    if (target.travelLeft <= 0 && !target.follow) return;
    const step = Math.min(target.travelLeft, target.chargeSpeed * delta);
    const x = boss.x + target.xAxis * step;
    const y = boss.y + target.yAxis * step;
    if (step <= 0 && target.travelLeft > 0) return;
    if (step > 0 && openStep(boss, x, y, enemyTypes.boss.radius)) {
      boss.x = x;
      boss.y = y;
      boss.moving = true;
      target.travelLeft -= step;
    } else target.travelLeft = 0;
    if (!target.contacted && distance(boss, player) <= target.halfWidth + playerRadius &&
        withinTier(boss, player) && hasLineOfSight(boss, player)) {
      target.contacted = receiveEnemyHit(damage, true);
    }
    if (target.travelLeft > .001 || !target.follow) return;
    const aimAngle = Math.atan2(player.y - boss.y, player.x - boss.x);
    const remaining = .67 * difficultyRules().windup;
    const follow = { bossStyle: target.bossStyle, phase: target.phase, remaining, active: false, aimAngle,
      radius: 2.56, x: boss.x, y: boss.y, halfAngle: 1.03, kind: "boss-sweep", effect: "slash" };
    if (target.follow === "charge") {
      const path = bossCharge(boss, aimAngle, target.chargeReach * .68, target.halfWidth);
      if (path.travelLeft >= .35) {
        Object.assign(follow, path, { effect: target.effect, chargeSpeed: target.chargeSpeed,
          activeLife: path.travelLeft / target.chargeSpeed + .18 });
      }
    }
    target.follow = null;
    state.bossTargets.push(follow);
    boss.windup = remaining;
    setFacing(boss, { x: Math.cos(aimAngle), y: Math.sin(aimAngle) });
  }

  function updateBossShock(boss, delta) {
    if (!boss || boss.hp <= 0) return;
    const signature = Boolean(boss.bossProfile?.sequence?.length);
    if (!signature && !state.bossPhaseTwo && boss.hp > boss.maxHp / 2) return;
    const player = state.player;
    const deep = state.floor >= content.frontierFloor;
    if (signature && state.bossOverdrive) {
      state.bossOverdrive = false;
      boss.shielded = false;
    }
    if (!state.bossPhaseTwo && boss.hp <= boss.maxHp / 2) {
      const previousHp = boss.hp;
      state.bossPhaseTwo = true;
      boss.maxHp = Math.round(boss.maxHp * secondBossPhase.health);
      boss.hp = boss.maxHp;
      boss.damage = Math.round(boss.damage * secondBossPhase.damage);
      boss.shielded = true;
      state.bossShockCooldown = .75;
      state.bossTargets = [];
      state.projectiles = state.projectiles.filter((bolt) => !bolt.bossStyle);
      state.bossSignatureIndex = 0;
      boss.windup = 0;
      boss.recover = .75;
      state.effects.push({ kind: "boss-phase", bossStyle: boss.bossProfile?.style, x: boss.x, y: boss.y, life: .75, maxLife: .75 });
      addEffect("recovery", boss, .85, boss.hp - previousHp);
      audio?.effect?.("boss-recovery");
      notify((stage.bossName ?? "수호자") + " · 2페이즈 · 체력 완전 회복", 1900);
      syncMusic();
      return;
    }
    if (!signature && !state.bossOverdrive && boss.hp <= boss.maxHp * 0.27) {
      state.bossOverdrive = true;
      boss.shielded = true;
      state.bossShockCooldown = Math.min(state.bossShockCooldown, 0.14);
      notify("과열 · 충격파가 연달아 퍼집니다.");
      syncMusic();
    }
    if (state.bossTargets.length) {
      const damageCap = state.bossPhaseTwo ? .34 : .32;
      const damage = Math.min(Math.round(player.maxHp * damageCap), Math.round(boss.damage * (deep ? .77 : .70)));
      for (const target of [...state.bossTargets]) {
        target.remaining -= delta;
        if (target.active) {
          if (target.charge && (target.travelLeft > 0 || target.follow)) advanceBossCharge(boss, player, target, delta, damage);
          else if (!target.contacted && target.kind === "boss-lane" && target.bossStyle && target.remaining >= -.18 &&
              bossTargetHits(target, player, signature)) target.contacted = receiveEnemyHit(damage, true);
          continue;
        }
        if (target.remaining > 0) continue;
        target.active = true;
        if (target.phase >= 2) state.bossFirstRelease = true;
        if (target.overdrive) state.overdriveReleased = true;
        boss.shielded = state.bossOverdrive ? !state.overdriveReleased : state.bossPhaseTwo && !state.bossFirstRelease;
        state.shockBursts++;
        state.cameraShake = Math.max(state.cameraShake, target.kind === "boss-shot" ? .09 : .19);
        if (target.charge) advanceBossCharge(boss, player, target, Math.min(-target.remaining, delta), damage);
        else if (bossTargetHits(target, player, signature)) target.contacted = receiveEnemyHit(damage, true);
        if (target.kind === "boss-shot") {
          const velocity = target.velocity ?? 8.2;
          const locked = target.radial ? undefined : { x: target.targetX, y: target.targetY };
          for (let index = 0; index < target.count; index++) {
            const offset = target.radial ? 2 * Math.PI * index / target.count
              : target.spread * (index - (target.count - 1) / 2);
            const angle = target.aimAngle + offset;
            fireBolt(boss, Math.round(damage * .78), { x: Math.cos(angle), y: Math.sin(angle) }, locked, velocity, target);
          }
        } else if (target.volley) {
          // In-progress fights saved by earlier builds still release their original telegraph.
          const count = target.count ?? (deep ? 12 : 8);
          for (let index = 0; index < count; index++) {
            const angle = 2 * Math.PI * index / count + target.angle;
            fireBolt(boss, Math.round(boss.damage * .56), { x: Math.cos(angle), y: Math.sin(angle) });
          }
          addEffect("charge", boss, .38);
        }
      }
      state.bossTargets = state.bossTargets.filter((target) => target.remaining > -(target.activeLife ?? .32) || target.travelLeft > 0);
      if (!state.bossTargets.length) {
        boss.recover = .38;
        const pacing = signature ? (bossPacing[boss.bossProfile.style]?.pause ?? 1.12) : 1.22;
        state.bossShockCooldown = pacing * (deep ? .78 : 1) * difficultyRules().interval *
          (state.bossPhaseTwo ? secondBossPhase.interval : 1);
        if (state.bossOverdrive) state.bossShockCooldown = state.overdriveReleased ? (deep ? .56 : .72) : .15;
      }
      return;
    }
    state.bossShockCooldown -= delta;
    if (state.bossShockCooldown > 0) return;
    if (state.bossPhaseTwo && !state.bossFirstRelease) {
      // The transition finishes even if the player is behind cover.
      state.bossFirstRelease = true;
      boss.shielded = false;
    }
    const targetAt = (x, y, radius, remaining) => ({
      x: Math.max(0.6, Math.min(state.map.width - 0.6, x)),
      y: Math.max(0.6, Math.min(state.map.height - 0.6, y)),
      radius, remaining, active: false, overdrive: state.bossOverdrive,
      phase: state.bossOverdrive ? 3 : state.bossPhaseTwo ? 2 : 1,
    });
    if (signature) {
      const sequence = bossSignatureMoves(boss);
      const technique = sequence[state.bossSignatureIndex % sequence.length];
      const reach = technique === "sweep" ? 3.1 : technique === "rupture" ? (state.bossPhaseTwo ? 5.2 : 3.7) : 8.6;
      if (distance(boss, player) > reach || !hasLineOfSight(boss, player, true)) return;
      startBossSignature(boss, player, targetAt, technique);
      return;
    }
    if (stage.final) {
      const rotation = state.shockBursts * 0.19;
      const count = (state.bossOverdrive ? 6 : 4) + difficultyRules().bossExtra;
      const center = targetAt(player.x, player.y, 1.45, 0.90);
      const volley = { ...targetAt(boss.x, boss.y, 1.12, 1.48), volley: true, angle: rotation };
      state.bossTargets = [center, volley];
      for (let index = 0; index < count; index++) {
        const angle = rotation + index * Math.PI * 2 / count;
        state.bossTargets.push(targetAt(player.x + Math.cos(angle) * 3.2, player.y + Math.sin(angle) * 3.2,
          1.12, 1.18 + (index % 2) * 0.29));
      }
      boss.windup = 0;
      boss.cooldown = Math.max(boss.cooldown, 1.5);
      return;
    }
    const aim = inputDirection() || direction(player.x - boss.x, player.y - boss.y) || { x: 1, y: 0 };
    state.bossTargets = [targetAt(player.x, player.y, deep ? 1.78 : 1.68, 0.84)];
    if (state.floor >= 19 || state.bossOverdrive) {
      const volley = targetAt(boss.x, boss.y, 1.05, 1.11);
      volley.volley = true;
      volley.angle = state.shockBursts * 0.31;
      state.bossTargets.push(volley);
      boss.windup = 0;
      boss.cooldown = Math.max(boss.cooldown, 1.25);
    }
    const ahead = targetAt(player.x + aim.x * 2.65, player.y + aim.y * 2.65, 1.28, deep ? 1.08 : 1.18);
    if (distance(ahead, player) > 1.2) state.bossTargets.push(ahead);
    if (state.bossOverdrive) {
      const offsets = state.floor >= 29 ? [-1, 1] : [1];
      for (const offset of offsets) {
        const side = targetAt(player.x - aim.y * 2.75 * offset, player.y + aim.x * 2.75 * offset, 1.35, 1.35);
        if (distance(side, player) > 1.2 && distance(side, ahead) > 1) state.bossTargets.push(side);
      }
    }
  }

  function updateSparks() {
    if (state.hazard !== "sparks" || !state.sparkLocations.length) return;
    const cycle = Math.floor(state.elapsed / 3.6);
    const phase = state.elapsed % 3.6;
    if (cycle !== state.sparkCycle) {
      state.sparkCycle = cycle;
      state.sparkSpent = false;
    }
    const location = state.sparkLocations[cycle % state.sparkLocations.length];
    state.hazardTiles = phase >= 1.35 ? [{ ...location, active: phase >= 2.45 }] : [];
    if (!state.sparkSpent && phase >= 2.45 && distance(location, state.player) < 0.82 && withinTier(location, state.player)) {
      damagePlayer(9);
      state.sparkSpent = true;
    }
  }

  function updateGame(delta) {
    const player = state.player;
    state.elapsed += delta;
    state.revealTimer = Math.max(0, state.revealTimer - delta);
    run.seconds += delta;
    for (const timer of ["attackCooldown", "attackFlash", "swingLife", "dashCooldown", "dashFlash", "invulnerable"]) {
      player[timer] = Math.max(0, player[timer] - delta);
    }
    resolveParry();
    if (player.hp === 0) {
      endRun(false);
      return;
    }
    const playerWaiting = waitingForCombatStart(playerStartDelay);
    player.moving = false;
    if (playerWaiting) {
      player.velocityX = 0;
      player.velocityY = 0;
    } else if (player.dashRemaining > 0) {
      const step = Math.min(delta, player.dashRemaining) * 12.3;
      player.moving = move(player, player.dashX * step, player.dashY * step, playerRadius);
      player.dashRemaining = Math.max(0, player.dashRemaining - delta);
    } else {
      const walking = stairDirection(player, inputDirection());
      const speed = currentMoveSpeed(state.routeEffects) * (player.swingLife > 0 ? 0.82 : 1);
      const blend = 1 - Math.exp(-(walking ? 20 : 28) * delta);
      player.velocityX += ((walking?.x ?? 0) * speed - player.velocityX) * blend;
      player.velocityY += ((walking?.y ?? 0) * speed - player.velocityY) * blend;
      if (walking && player.swingLife <= 0) setFacing(player, walking);
      if (Math.hypot(player.velocityX, player.velocityY) >= 0.05) {
        player.moving = move(player, player.velocityX * delta, player.velocityY * delta, playerRadius);
      }
    }

    for (const effect of state.effects) effect.life -= delta;
    state.effects = state.effects.filter((effect) => effect.life > 0);
    if (state.shelter || state.combatComplete) {
      advanceDeparture();
      return;
    }

    if (!playerWaiting) {
      releasePlayerHits();
      advanceStrike();
      advancePlayerProjectiles(delta);
      if (attackPointer !== null || [...touchPointers.values()].includes("attack")) attack();
    }

    updateAlarm();
    const remaining = livingEnemies().length;
    updateCombatWave(remaining);
    updateBossArrival(remaining, delta);
    if (state.bossArrivalAt !== undefined) return;
    const alive = livingEnemies();
    const boss = state.enemies.find((enemy) => enemy.kind === "boss");
    const combatCleared = state.kind === "combat" && !alive.length && (state.wave > 1 || !stage.wave.length);
    if (combatCleared || (boss && boss.hp === 0)) {
      if (!player.pendingHits.length) finishFloor();
      return;
    }

    if (!waitingForCombatStart(enemyStartDelay)) {
      const formation = combatFormation(alive);
      for (const enemy of alive) updateEnemy(enemy, alive, delta, formation);
      updateBolts(delta);
      updateMortars(delta);
      updateBossShock(boss, delta);
    }
    updateSparks();
    updateTerrain();
    if (state.hazard === "pressure" && state.elapsed >= 20 && state.elapsed - delta < 20) {
      notify("경보 작동 · 적의 이동과 공격 속도가 빨라집니다.");
    }
    if (player.hp === 0) endRun(false);
  }

  function finishFloor() {
    state.combatComplete = true;
    state.projectiles = [];
    state.playerProjectiles = [];
    state.pendingPlayerHits = [];
    state.mortarTargets = [];
    state.bossTargets = [];
    state.hazardTiles = [];
    for (const surface of state.terrain) surface.status = "idle";
    finishFloorRewards();
  }

  function finishFloorRewards() {
    audio?.effect?.("clear");
    run.cleared = state.floor;
    run.totalClears++;
    trackQuests({ type: "clear", trial: state.kind });
    let trial = "";
    if (state.kind === "combat" && state.hitCount === 0) trial = "무피격 통과";
    if (state.timeLimit && !state.alarm) trial = "경보 전 전투 완료";
    if (state.kind === "boss" && state.shockBursts > 0 && state.shockHits === 0) trial = "충격파 회피";
    if (trial) run.trials.push(trial);
    creditGold(stage.gold + run.stats.goldOnClear + (state.routeEffects?.clearGoldBonus ?? 0) + (trial ? challengeGold : 0));
    renderFloorSteps();
    const baseXp = state.kind === "boss" ? 58 : 20;
    const xp = baseXp + Math.max(0, state.floor - 3) * 3 + (state.routeEffects?.clearXpBonus ?? 0);
    const earnedXp = Math.round(xp * (1 + run.stats.xpBonus));
    const gains = awardXp(xp);
    recoverHealth(state.routeEffects?.clearHeal ?? 0);
    chooseReward(earnedXp, trial, gains);
  }

  function statValue(key, value, delta = false) {
    const sign = value < 0 ? "−" : delta && value > 0 ? "+" : "";
    const number = Math.abs(value);
    if (key === "damageReduction" || key === "guardBreak") return sign + Math.round(number * 100) + (delta ? "%p" : "%");
    let unit = "";
    if (key === "speed") unit = "칸/초";
    if (key === "attackRange") unit = "칸";
    if (key === "attackCooldown") return sign + Number(number.toFixed(3)) + "초";
    if (["dashCooldown", "dashGrace"].includes(key)) unit = "초";
    return sign + Number(number.toFixed(2)) + unit;
  }

  function comparisonRow(change) {
    const row = document.createElement("div");
    row.className = "comparison-row";
    row.setAttribute("role", "row");
    const deltaClass = change.improved ? "stat-rise" : "stat-fall";
    const cells = [
      ["comparison-label", "rowheader", change.label],
      ["comparison-before", "cell", statValue(change.key, change.before)],
      ["comparison-after", "cell", statValue(change.key, change.after)],
      ["comparison-delta " + deltaClass, "cell", statValue(change.key, change.delta, true)],
    ];
    for (const [className, role, value] of cells) {
      const cell = document.createElement("span");
      cell.className = className;
      cell.textContent = value;
      cell.setAttribute("role", role);
      row.append(cell);
    }
    return row;
  }

  function showRewardComparison(item) {
    if (state.mode !== "gear") return;
    run.selectedReward = item;
    for (const button of elements["overlay-choices"].children) {
      button.setAttribute("aria-pressed", String(button.dataset.choice === item.id));
    }
    elements["gear-compare"].dataset.kind = item.kind;
    setText("compare-heading", { gear: "교체 미리보기", stat: "성장 효과", supply: "공급품 효과" }[item.kind]);
    if (elements["compare-candidate-label"]) setText("compare-candidate-label", "선택한 보상");
    setText("compare-current-label", "현재 장착");
    let changes = [];
    let equipped = "";
    let detail = item.description;
    let autoSelected = false;
    if (item.kind === "gear") {
      const comparison = compareGearOffer(item);
      changes = comparison.changes;
      equipped = comparison.replaced?.title || "빈 슬롯";
      setText("compare-heading", comparison.replaced ? "교체 미리보기" : "추가 착용 미리보기");
      setText("compare-current-label", comparison.replaced ? "교체할 장비" : "착용할 자리");
      if (preferences.autoEquip) {
        const suggested = automaticGearUpgrade(comparison.gear);
        autoSelected = suggested !== run.progress;
        changes = rpg.compareStats(run.progress, applyGearRecovery(suggested, item), comparisonStats);
        const after = rpg.equippedBySlot(suggested).get(comparison.gear.slot) ?? [];
        equipped = after.map(({ title }) => title).join(" · ") || "빈 슬롯";
        setText("compare-heading", "보상 수령 후");
        setText("compare-current-label", "자동 장착 결과");
      }
      if (!autoSelected) detail += " · 수령 후 가방에 보관";
    } else if (item.kind === "stat") {
      changes = rpg.compareStats(run.progress, rpg.gainStat(run.progress, item.stat, item.amount), comparisonStats);
    } else {
      detail = describeSupply(item) + " · 가방에서 클릭해 사용";
    }
    if (item.downside) detail += " · " + item.downside;
    setText("compare-equipped", equipped);
    setText("compare-candidate", item.title);
    setText("compare-detail", detail);
    elements["compare-stats"].replaceChildren(...changes.map(comparisonRow));
    const confirm = elements["primary-action"];
    confirm.disabled = false;
    setText("primary-action", autoSelected ? "받고 장착" : "보상 받기");
    action = () => {
      if (state.mode !== "gear") return;
      if (item.kind === "gear") {
        const gear = rpg.rewardGear(rewards.storedGear(item));
        if (receiveGear(gear, item)) run.pendingGear = item.title;
      } else if (item.kind === "stat") {
        updateProgress(rpg.gainStat(run.progress, item.stat, item.amount));
      } else {
        recordReward("supply", item);
      }
      if (!state.shelter && item.kind !== "stat") trackQuests({ type: "loot" });
      chooseRoute();
    };
  }

  function chooseReward(xp, trial, gains = []) {
    const allowance = recoveryAllowance(run.random);
    const pool = rewards.createFloorPool(state.floor).map((item) => rewards.withKillRecovery(item, allowance));
    const candidates = rpg.rewardChoices(pool, run.random);
    state.rewardOffer = { candidates, xp, trial, gains };
    presentReward(state.rewardOffer);
  }

  function presentReward(offer, selectedId) {
    const { xp, trial, gains } = offer;
    const remaining = rpg.killRecoveryCap - killRecovery();
    const candidates = offer.candidates.map((item) => rewards.withKillRecovery(item, remaining));
    state.rewardOffer = { candidates, xp, trial, gains };
    state.mode = "gear";
    const options = candidates.map((item) => {
      const slot = rpg.slots.find((entry) => entry.id === item.slot);
      return {
        id: item.id,
        title: item.title,
        description: item.downside,
        detail: slot?.title ?? (item.kind === "stat" ? "성장" : "공급품"),
        icon: slot?.icon ?? (item.kind === "stat" ? "✧" : "▦"),
        rarity: item.rarity,
        rpgChoice: true,
        choose: () => showRewardComparison(item),
      };
    });
    const reward = trial ? " · " + trial + " 금화 +" + goldText(challengeGold) : "";
    panel({
      kicker: state.floor + "층 통과",
      title: "보상 선택",
      copy: (xp ? "목표 달성 +" + xp + " XP" + reward + " · " : "") +
        "보유 금화 " + goldText(run.gold) + (gains.length ? "\n레벨 상승 · " + gains.join(" · ") : ""),
      options,
      primary: "보상 받기",
    });
    showRewardComparison(candidates.find((item) => item.id === selectedId) ?? candidates[0]);
  }

  function chooseRoute(savedOffers) {
    run.selectedReward = undefined;
    delete state.rewardOffer;
    if ((!adminRun && state.floor >= previewFloorLimit) || state.floor === content.floorCount) {
      queueDeparture(null);
      return;
    }
    const nextFloor = state.floor + 1;
    if (content.isShelterFloor(nextFloor)) {
      queueDeparture(nextFloor);
      return;
    }
    const player = state.player;
    const floorSeed = run.floorSeeds[state.floor - 1] ?? 0;
    const routeSeed = floorSeed ^ Math.imul(state.floor, 0x9e3779b1) ^ 0x726f7574;
    const routes = savedOffers ? savedOffers.map((id) => content.routes.find((route) => route.id === id))
      : content.routeOptions(state.floor, randomFrom(routeSeed), {
        hp: player.hp, maxHp: player.maxHp, gold: run.gold, previous: run.lastRouteOffers,
      });
    const offered = routes.map(({ id }) => id);
    state.branchOffers = offered;
    state.mode = "branch";
    panel({
      kicker: state.floor + "층 통과 · 갈림길",
      title: "갈림길 선택",
      copy: "체력 " + Math.ceil(player.hp) + " / " + player.maxHp + " · 금화 " + goldText(run.gold),
      options: routes.map((route) => ({
        id: route.id,
        title: route.label,
        description: route.description,
        detail: route.detail,
        choose: () => {
          if (state.mode !== "branch") return;
          const { heal = 0, goldCost = 0 } = route.effects;
          if (goldCost > run.gold) return;
          if (goldCost) spendGold(goldCost);
          run.lastRouteOffers = offered;
          queueDeparture(nextFloor, route.id, heal);
        },
      })),
    });
  }

  function departurePrompt() {
    return state.departure.waitForExit
      ? "출구 발판에서 내려온 뒤 다시 올라서세요."
      : "열린 출구의 발판으로 이동하세요.";
  }

  function queueDeparture(floor, route, heal = 0) {
    state.departure = { floor, route, heal };
    if (state.gateMarker) {
      state.combatComplete = true;
      state.gateMarker.active = true;
      state.gateMarker.openSince = state.elapsed;
      state.gateMarker.openProgress = reducedMotion ? 1 : 0;
      state.departure.waitForExit = atExitPlatform(state.player, state.gateMarker, content.exitPlatforms.combat);
    }
    enterPlayableScene();
    if (!state.shelter) {
      const message = "출구 개방 · " + departurePrompt();
      notify(message);
      setText("live-status", message);
    }
  }

  function atExitPlatform(player, gate, { near, far, halfWidth }) {
    const depth = player.x - gate.x;
    return depth >= near && depth <= far && Math.abs(player.y - gate.y) <= halfWidth &&
      withinTier(player, gate, 0.18) && closeReach(player, gate);
  }

  function advanceDeparture() {
    const player = state.player;
    if (state.shelter) {
      const gate = state.stations.find(({ kind }) => kind === "departure");
      if (!gate || !atExitPlatform(player, gate, content.exitPlatforms.shelter)) return;
      if (!state.departure) {
        if (!adminRun && state.floor >= previewFloorLimit && run.previewComplete) {
          showPreviewComplete();
          return;
        }
        if (!adminRun && run.cleared >= state.floor) {
          chooseRoute();
          return;
        }
        run.cleared = state.floor;
        run.totalClears++;
        chooseReward(0, "");
        return;
      }
    } else {
      if (!state.departure) return;
      const gate = state.gateMarker;
      gate.openProgress = reducedMotion ? 1 : Math.min(1, (state.elapsed - gate.openSince) / .54);
      const onPlatform = atExitPlatform(player, gate, content.exitPlatforms.combat);
      if (!onPlatform) state.departure.waitForExit = false;
      if (gate.openProgress < 1 || !onPlatform || state.departure.waitForExit) return;
    }
    const { floor, route, heal } = state.departure;
    if (floor === null) {
      if (adminRun) endRun(true);
      else showPreviewComplete();
      return;
    }
    recoverHealth(heal);
    enterFloor(floor, player.hp, route);
    state.arrivalProgress = 0;
  }

  function showPreviewComplete() {
    state.mode = "victory";
    run.previewComplete = true;
    saveCheckpoint(state.floor, state.player.hp);
    panel({ kicker: "체험판 · " + previewFloorLimit + "층", title: "첫 구간 등반 완료",
      copy: "진행 기록을 저장했습니다. 시작 화면에서 이어하면 마지막 쉼터로 돌아갑니다.",
      primary: "시작 화면으로", activate: () => setupTitle() });
  }

  function loseRewards() {
    const worn = equippedRecords(rpg.equippedBySlot(run.progress));
    const retained = [];
    let progress = run.progress;
    let itemsLost = 0;
    for (const entry of run.rewards) {
      if (entry.kind === "gold" || run.random() < 0.5) {
        retained.push(entry);
      } else {
        itemsLost++;
        if (worn.has(entry)) progress = rpg.unequip(progress, entry.item.id);
      }
    }
    const goldLossPercent = run.gold > 0 ? 95 + Math.floor(run.random() * 5) : 0;
    const goldRemaining = Math.floor(run.gold * (100 - goldLossPercent) / 100);
    const goldLost = run.gold - goldRemaining;
    run.rewards = retained;
    spendGold(goldLost);
    const { healOnKill, ...earned } = progress.earned;
    const levelStatsLost = Object.values(progress.earnedAttributes ?? {}).some((value) => value !== 0);
    const rewardStatsLost = Object.values(earned).some((value) => value !== 0);
    const extra = progress.extraGearSlots ?? [];
    progress = { ...progress, extraGearSlots: extra.slice(0, Math.floor(extra.length / 3)) };
    updateProgress(rpg.retainEarnedStats(rpg.removeGear(progress, ownedGearIds())));
    return { itemsLost, goldLost, goldLossPercent, levelStatsLost, rewardStatsLost, recoveryLost: healOnKill > 0 };
  }

  function endRun(victory) {
    state.mode = victory ? "victory" : "defeat";
    const seconds = Math.floor(run.seconds);
    const time = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
    const progress = run.cleared + "층 통과 · Lv. " + run.progress.level + " · " + time + " · 금화 " + goldText(run.gold);
    const trials = run.trials.length ? " · 추가 목표 " + run.trials.length + "개 달성" : "";
    if (victory) {
      if (!adminRun) {
        try {
          if (campaign) campaign.save(checkpointKey, runAccount, null);
          else localStorage.removeItem(checkpointKey);
        } catch {}
      }
      panel({ kicker: "1,332층", title: "첨탑 등반 완료", copy: progress + trials,
        primary: "시작 화면으로", activate: () => setupTitle() });
      return;
    }
    const loss = loseRewards();
    run = createRun(run);
    saveCheckpoint(1, run.stats.maxHp);
    renderGear();
    const report = [
      "레벨 1 · 경험치 0에서 다시 시작",
      "손실 · 보유품 " + loss.itemsLost + "개 / 금화 " + goldText(loss.goldLost) +
        (loss.goldLossPercent ? " · 손실률 " + loss.goldLossPercent + "%" : ""),
      loss.levelStatsLost ? "레벨업 스탯 60% 손실 · 기본 배분 유지" : "기본 배분 유지",
      ...(loss.rewardStatsLost ? ["보상으로 얻은 스탯 초기화"] : []),
      ...(loss.recoveryLost ? ["처치 시 회복 초기화"] : []),
      ...((run.progress.extraGearSlots?.length ?? 0) > 0 ? ["계승한 장비칸 " + run.progress.extraGearSlots.length + "개"] : []),
      "남은 보유품 " + run.rewards.filter((entry) => entry.kind !== "gold").length + "개 · 금화 " + goldText(run.gold),
    ];
    panel({ kicker: "등반 종료", title: state.floor + "층에서 쓰러졌습니다", copy: report.join("\n"),
      primary: "남은 것을 들고 1층부터", activate: () => enterFloor(1, run.stats.maxHp) });
  }

  function frame(now) {
    const gap = Math.max(0, now - previousTime);
    const delta = Math.min(1 / 30, gap / 1000);
    previousTime = now;
    const paused = document.hidden || window.TowerAdmin?.isOpen() || hasRunDialog() || coachPausesPlay();
    state.cameraShake = Math.max(0, state.cameraShake - Math.max(0, delta));
    if (!paused && state.arrivalProgress < 1) {
      state.arrivalProgress = Math.min(1, state.arrivalProgress + delta / floorArrivalDuration);
    }
    if (!paused && state.mode === "rolling") {
      advanceEntry(gap);
    } else if (state.mode === "playing" && delta > 0 && !paused) {
      updateGame(delta);
    }
    if (now >= notificationUntil && !elements.notification.hidden) elements.notification.hidden = true;
    syncHUD();
    refreshCoach();
    drawMinimap();
    if (state.mode === "title") titleRenderer.draw(canvas, now, reducedMotion);
    else renderer.draw(canvas, state, now);
    requestAnimationFrame(frame);
  }

  elements["primary-action"].addEventListener("click", () => action?.());
  elements["entry-continue"].addEventListener("click", openEntry);
  elements["coach-next"]?.addEventListener("click", nextCoach);
  window.addEventListener("resize", positionCoach);
  window.addEventListener("scroll", positionCoach, true);
  elements.overlay.addEventListener("animationend", positionCoach);
  elements["status-trigger"].addEventListener("click", () => toggleRunDialog(elements["status-dialog"]));
  elements["status-close"].addEventListener("click", () => elements["status-dialog"].close());
  elements["status-auto-equip"]?.addEventListener("click", equipBestFromStatus);
  elements["pause-trigger"].addEventListener("click", () => toggleRunDialog(elements["pause-dialog"]));
  elements["pause-resume"].addEventListener("click", () => elements["pause-dialog"].close());
  elements["pause-settings"]?.addEventListener("click", () => showPauseSettings(true));
  elements["settings-back"]?.addEventListener("click", () => showPauseSettings(false));
  elements["volume-setting"]?.addEventListener("input", ({ currentTarget }) => {
    const value = audio.setVolume?.(Number(currentTarget.value)) ?? Number(currentTarget.value);
    setText("volume-value", value + "%");
  });
  elements["auto-aim-setting"]?.addEventListener("change", ({ currentTarget }) => {
    preferences.autoAim = currentTarget.checked;
    saveSettings();
  });
  for (const id of ["auto-equip-setting", "status-auto-equip-setting"]) {
    elements[id]?.addEventListener("change", ({ currentTarget }) => setAutoEquip(currentTarget.checked));
  }
  elements["pause-dialog"].addEventListener("keydown", navigateDialogOptions);
  elements["pause-dialog"].addEventListener("cancel", (event) => {
    if (elements["settings-panel"]?.hidden !== false) return;
    event.preventDefault();
    showPauseSettings(false);
  });
  elements["status-dialog"].addEventListener("keydown", navigateDialogOptions);
  elements["pause-exit"].addEventListener("click", () => {
    if (!adminRun && !saveCheckpoint(state.floor, state.player.hp, state.routeId, { version: 1, stage, state })) {
      elements["pause-save-error"].hidden = false;
      return;
    }
    dialogFocus.delete(elements["pause-dialog"]);
    elements["pause-dialog"].close();
    setupTitle();
  });
  elements["status-dialog"].addEventListener("close", returnFromDialog);
  elements["pause-dialog"].addEventListener("close", returnFromDialog);
  elements["audio-toggle"].addEventListener("click", () => {
    audio.setEnabled(!audio.active()).then(refreshAudioUI);
  });
  elements["back-to-title"].addEventListener("click", () => {
    if (state.mode === "menu") setupTitle(true);
  });
  elements["build-stats"].addEventListener("click", (event) => {
    const step = event.target.closest("button[data-stat]");
    if (!step || state.mode !== "menu" || step.disabled) return;
    allocation[step.dataset.stat] += Number(step.dataset.step);
    updateBuild();
    if (step.disabled) {
      const plus = "button[data-step='1']:enabled";
      const next = remainingPoints()
        ? step.parentElement.querySelector(plus) ?? elements["build-stats"].querySelector(plus)
        : elements["primary-action"];
      next?.focus({ preventScroll: true });
    }
  });
  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey || event.isComposing) return;
    if (event.code === "KeyQ" && !elements["pause-dialog"].open && canOpenRunDialog()) {
      event.preventDefault();
      if (!event.repeat) toggleRunDialog(elements["status-dialog"]);
      return;
    }
    if (event.code === "Escape" && !elements["status-dialog"].open && canOpenRunDialog()) {
      event.preventDefault();
      if (!event.repeat) toggleRunDialog(elements["pause-dialog"]);
      return;
    }
    if (hasRunDialog() || !gameKeys.has(event.code)) return;
    if (coachPausesPlay() && event.target !== elements["coach-next"]) {
      event.preventDefault();
      return;
    }
    if (event.code === "Space") {
      const button = event.target instanceof HTMLButtonElement ? event.target : null;
      if (state.mode === "rolling" && (!button || button === elements["entry-continue"]) && !window.TowerAdmin?.isOpen()) {
        event.preventDefault();
        if (!event.repeat) openEntry();
        return;
      }
      if (button) {
        if (!elements.overlay.hidden && elements.overlay.contains(button)) {
          event.preventDefault();
          if (!event.repeat && !button.disabled) button.click();
        }
        return;
      }
    }
    if (state.mode !== "playing") return;
    event.preventDefault();
    if (event.code === "Space") {
      if (!event.repeat) attack();
      return;
    }
    keys.add(event.code);
    if (event.repeat) return;
    if (event.code.startsWith("Shift")) dash();
    if (event.code === "KeyE") interact();
    if (event.code === "KeyF") parry();
  });
  window.addEventListener("keyup", (event) => keys.delete(event.code));
  window.addEventListener("blur", clearInput);
  motionPreference?.addEventListener?.("change", ({ matches }) => {
    reducedMotion = matches;
    state.cameraShakeEnabled = !matches;
    if (matches && state.mode === "rolling" && state.entryPhase === "throw") {
      setEntryTiming();
      settleEntry();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearInput();
    audio.setVisible(!document.hidden);
    refreshAudioUI();
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (state.mode === "rolling") {
      event.preventDefault();
      openEntry();
      return;
    }
    if (state.mode !== "playing" || coachPausesPlay()) return;
    event.preventDefault();
    canvas.focus({ preventScroll: true });
    const aim = renderer.screenToWorld(canvas, event.clientX, event.clientY, state);
    const station = state.stations?.find((entry) => distance(aim, entry) < 1.4);
    if (station) {
      useShelterStation(station);
      return;
    }
    attackPointer = event.pointerId;
    attackPointerPosition = { x: event.clientX, y: event.clientY };
    attack();
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerId === attackPointer) attackPointerPosition = { x: event.clientX, y: event.clientY };
  });
  function releasePointer(event) {
    touchPointers.delete(event.pointerId);
    if (attackPointer === event.pointerId) {
      attackPointer = null;
      attackPointerPosition = null;
    }
  }
  window.addEventListener("pointerup", releasePointer);
  window.addEventListener("pointercancel", releasePointer);

  elements["touch-controls"].addEventListener("pointerdown", (event) => {
    const button = event.target.closest("button");
    if (!button || state.mode !== "playing" || coachPausesPlay()) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (button.dataset.move) touchPointers.set(event.pointerId, button.dataset.move);
    if (button.dataset.action === "attack") {
      touchPointers.set(event.pointerId, "attack");
      attack();
    }
    if (button.dataset.action === "dash") dash();
    if (button.dataset.action === "interact") interact();
    if (button.dataset.action === "parry") parry();
  });
  elements["touch-controls"].addEventListener("lostpointercapture", releasePointer);
  elements["touch-controls"].addEventListener("click", (event) => {
    if (event.detail !== 0 || coachPausesPlay()) return;
    const actionName = event.target.closest("button")?.dataset.action;
    if (actionName === "attack") attack();
    if (actionName === "dash") dash();
    if (actionName === "interact") interact();
    if (actionName === "parry") parry();
  });

  const previewStats = rpg.getStats(rpg.createProgress());
  window.TowerAdmin?.setup({
    maxFloor: content.floorCount,
    revoke() { if (adminRun) setupTitle(true); },
    move(floor) {
      if (!Number.isInteger(floor) || floor < 1 || floor > content.floorCount) return;
      if (adminRun && run) enterFloor(floor, run.stats.maxHp);
      else newRun(floor);
    },
  });
  setupTitle();
  campaign?.setup(checkpointKey, () => {
    if (state.mode === "title" && elements.overlay.dataset.titleMenu === "true") setupTitle(true);
  }, () => state.mode === "title");
  requestAnimationFrame(frame);
})();
