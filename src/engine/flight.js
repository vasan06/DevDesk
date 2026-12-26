// A quintic ease keeps velocity and acceleration continuous at both stops.
export function flightFrame(elapsed, duration, distance, tour) {
  const t = duration > 0 ? Math.max(0, Math.min(1, elapsed/duration)) : 1
  const progress = t ** 3 * (10 + t * (-15 + 6 * t))
  const lift = tour && t > 0 && t < 1
    ? Math.sin(progress * Math.PI) * Math.min(10, distance * .42) : 0
  return {progress, lift, done:t === 1}
}
