export const COLLIDER_HEIGHT = {
  hole: 0.2,
  puddle: 0.2,
  breaker: 0.28,
  barrier: 0.85,
  cow: 1.15,
  rider: 1.15,
  scooter: 1.15,
  auto: 1.35,
  rickshaw: 1.35,
  car: 1.45,
  bus: 2.8,
};

export function sweptOverlap(prevDz, dz, hitLen) {
  const lo = Math.min(prevDz, dz);
  const hi = Math.max(prevDz, dz);
  return lo <= hitLen && hi >= -hitLen;
}

export function computePlayerHitbox({ isBike, isSmall, vanId, driverId }) {
  const halfW = isBike
    ? 0.48
    : (isSmall
        ? 0.49
        : vanId === 25
          ? 0.91
          : vanId === 21
            ? 1.32
            : 1.21) - (driverId === 4 ? 0.2 : 0);
  const halfL = isBike || isSmall ? 1.25 : vanId === 25 ? 1.85 : 2.36;
  return { halfW, halfL };
}
