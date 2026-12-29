/**
 * The simplified model of the flight: circular orbits in one plane and an ideal Hohmann transfer.
 * It runs inside the sandboxed visualization, so it must not use anything outside its own body.
 */
export function flightModel() {
  const earth = { radius: 1, period: 365.25 };
  const mars = { radius: 1.524, period: 686.98 };
  // Where Mars is ahead of Earth on day 0. The date is conditional, not a real one.
  const start = 150;
  const axis = (earth.radius + mars.radius) / 2;
  const eccentricity = (mars.radius - earth.radius) / (mars.radius + earth.radius);
  const duration = (axis ** 1.5 * earth.period) / 2;
  const synodic = 1 / (1 / earth.period - 1 / mars.period);
  const turn = (angle: number) => ((((angle + 180) % 360) + 360) % 360) - 180;
  const earthAngle = (day: number) => (360 * day) / earth.period;
  const marsAngle = (day: number) => start + (360 * day) / mars.period;
  /** How far ahead of the arriving ship Mars is, in degrees. Negative when it is behind. */
  const miss = (launch: number) => turn(marsAngle(launch + duration) - earthAngle(launch) - 180);
  /** The first good day at or after the given one. */
  const windowAfter = (day: number) => {
    const first = (turn(start - (180 - (360 * duration) / mars.period)) / 360) * synodic;
    return first + Math.ceil((day - first) / synodic) * synodic;
  };
  /** Distance from the Sun and angle of the ship, by Kepler's equation. */
  const ship = (launch: number, day: number) => {
    const mean = Math.PI * Math.min(1, Math.max(0, (day - launch) / duration));
    let e = mean;
    for (let i = 0; i < 8; i++) e -= (e - eccentricity * Math.sin(e) - mean) / (1 - eccentricity * Math.cos(e));
    const angle = 2 * Math.atan2(Math.sqrt(1 + eccentricity) * Math.sin(e / 2), Math.sqrt(1 - eccentricity) * Math.cos(e / 2));
    return { radius: axis * (1 - eccentricity * Math.cos(e)), angle: earthAngle(launch) + (angle * 180) / Math.PI };
  };
  const distance = (day: number) =>
    Math.sqrt(1 + mars.radius ** 2 - 2 * mars.radius * Math.cos(((marsAngle(day) - earthAngle(day)) * Math.PI) / 180));
  return { earth, mars, duration, synodic, earthAngle, marsAngle, miss, windowAfter, ship, distance, tolerance: 8 };
}
