export const DEFAULT_CFG = {
  version: 2,
  open: 0,
  cash: 0,
  decal: 0,
  medic: 0,
  paint: 0,
  stripe: 0,
  lights: 0,
  suit: 0,
  helmet: 0,
  handling: 0,
  suspension: 0,
  boost: 0,
  sound: true,
  quality: true,
  daylight: true,
  steady: false,
  calm: false,
  high: false,
  simpleControls: false,
  tutorialDone: false,
  debugHud: false,
  cameraMode: 0,
};

export function clampInt(val, min, max, fallback) {
  const n = Number(val);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.floor(n))) : fallback;
}

export function loadCfg(storageKey = "sirenRush1") {
  let raw = null;
  try {
    raw = localStorage.getItem(storageKey);
  } catch {
    return { ...DEFAULT_CFG };
  }
  if (!raw) return { ...DEFAULT_CFG };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_CFG };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    return { ...DEFAULT_CFG };
  return {
    ...DEFAULT_CFG,
    version: 2,
    open: clampInt(parsed.open, 0, 3, 0),
    cash: clampInt(parsed.cash, 0, 1e9, 0),
    decal: clampInt(parsed.decal, 0, 99, 0),
    medic: clampInt(parsed.medic, 0, 99, 0),
    paint: clampInt(parsed.paint, 0, 99, 0),
    stripe: clampInt(parsed.stripe, 0, 99, 0),
    lights: clampInt(parsed.lights, 0, 2, 0),
    suit: clampInt(parsed.suit, 0, 99, 0),
    helmet: clampInt(parsed.helmet, 0, 99, 0),
    handling: clampInt(parsed.handling, 0, 3, 0),
    suspension: clampInt(parsed.suspension, 0, 3, 0),
    boost: clampInt(parsed.boost, 0, 3, 0),
    driver:
      parsed.driver !== undefined
        ? clampInt(parsed.driver, 0, 4, 0)
        : undefined,
    member:
      parsed.member !== undefined
        ? clampInt(parsed.member, 5, 19, 5)
        : undefined,
    vehicle:
      parsed.vehicle !== undefined
        ? clampInt(parsed.vehicle, 20, 26, 20)
        : undefined,
    owned: Array.isArray(parsed.owned)
      ? [
          ...new Set([
            20,
            ...parsed.owned
              .map((n) => Number(n))
              .filter((n) => Number.isInteger(n) && n >= 0 && n <= 26),
          ]),
        ]
      : undefined,
    sound: typeof parsed.sound === "boolean" ? parsed.sound : DEFAULT_CFG.sound,
    daylight: typeof parsed.daylight === "boolean" ? parsed.daylight : true,
    quality:
      typeof parsed.quality === "boolean" ? parsed.quality : DEFAULT_CFG.quality,
    steady:
      typeof parsed.steady === "boolean" ? parsed.steady : DEFAULT_CFG.steady,
    calm: typeof parsed.calm === "boolean" ? parsed.calm : DEFAULT_CFG.calm,
    high: typeof parsed.high === "boolean" ? parsed.high : DEFAULT_CFG.high,
    simpleControls:
      typeof parsed.simpleControls === "boolean"
        ? parsed.simpleControls
        : DEFAULT_CFG.simpleControls,
    tutorialDone:
      typeof parsed.tutorialDone === "boolean"
        ? parsed.tutorialDone
        : DEFAULT_CFG.tutorialDone,
    debugHud:
      typeof parsed.debugHud === "boolean"
        ? parsed.debugHud
        : DEFAULT_CFG.debugHud,
    cameraMode: clampInt(parsed.cameraMode, 0, 2, 0),
  };
}

export function saveCfg(cfg, storageKey = "sirenRush1") {
  try {
    localStorage.setItem(storageKey, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}
