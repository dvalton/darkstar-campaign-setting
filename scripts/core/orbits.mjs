/**
 * Light-lag and travel time across the Solar System for a game date.
 * Circular coplanar orbits from J2000 mean longitudes: accurate to a few percent, which is what a table needs.
 */
export const AU_KM = 149_597_870.7;
export const C_KM_S = 299_792.458;
const G = 9.80665;

/** name -> [semi-major axis AU, period days, mean longitude at J2000 (deg)] */
export const BODIES = {
  mercury: [0.387, 87.969, 252.25],
  venus: [0.723, 224.701, 181.98],
  earth: [1.0, 365.256, 100.46],
  mars: [1.524, 686.98, 355.45],
  ceres: [2.767, 1681.6, 291.4],
  jupiter: [5.203, 4332.59, 34.4],
  saturn: [9.537, 10759.22, 49.94],
  uranus: [19.19, 30688.5, 313.23],
  neptune: [30.07, 60182, 304.88],
  // Helios O'Neill Habitat: its own solar orbit between Earth and Mars (same elements as the System Map's site)
  helios: [1.25, 510.47, 72]
};

/** Places of 2526 mapped to the body whose orbit they share. */
export const PLACES = [
  ["Earth", "earth"], ["Luna One (Moon)", "earth"], ["New Shanghai Orbital Station", "earth"], ["Andromeda Station", "earth"],
  ["Arecibo HQ (Earth)", "earth"], ["Glass Array Annex (Lunar far side)", "earth"], ["Temporal Observatory", "earth"],
  ["Mars", "mars"], ["Mars Central Station", "mars"], ["Halo Fortress (Mars orbit)", "mars"], ["Khepri Vault (Mars)", "mars"],
  ["Helios O'Neill Habitat", "helios"], ["Perihelion Lab Nine (Mercury)", "mercury"],
  ["Port Ceres (Belt)", "ceres"], ["The Quiet Dock (Ceres Transfer Ring)", "ceres"],
  ["Jupiter research stations", "jupiter"], ["Rings Manufacturing Complex (Saturn)", "saturn"],
  ["Saturn's Rings Tourist Complex", "saturn"], ["Uranus", "uranus"], ["Neptune", "neptune"]
];

/** Travel profiles: average acceleration for a flip-and-burn (brachistochrone) trip. */
export const PROFILES = {
  liner: { label: "Commercial liner (≈0.02 g average; Earth–Mars 2–4 weeks)", g: 0.0185 },
  courier: { label: "Fast courier (0.1 g)", g: 0.1 },
  military: { label: "Military burn (1 g constant)", g: 1 }
};

export function daysSinceJ2000({ year, month, day, hour = 12 }) {
  return (Date.UTC(year, month - 1, day, hour) - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
}

export function position(body, days) {
  const [a, period, l0] = BODIES[body];
  const lon = ((l0 + (360 * days) / period) % 360) * (Math.PI / 180);
  return { x: a * Math.cos(lon), y: a * Math.sin(lon), lon };
}

export function distanceAU(a, b, days) {
  if (a === b) return 0;
  const p = position(a, days);
  const q = position(b, days);
  return Math.hypot(p.x - q.x, p.y - q.y);
}

export function lightSeconds(au) {
  return (au * AU_KM) / C_KM_S;
}

/** Brachistochrone: accelerate half way, flip, decelerate. Returns seconds. */
export function travelSeconds(au, gees) {
  const d = au * AU_KM * 1000;
  return 2 * Math.sqrt(d / (gees * G));
}

export function fmtDuration(s) {
  if (!Number.isFinite(s)) return "—";
  if (s < 1) return "instant";
  if (s < 90) return `${Math.round(s)} s`;
  const m = s / 60;
  if (m < 90) return `${m.toFixed(m < 10 ? 1 : 0)} min`;
  const h = m / 60;
  if (h < 48) return `${h.toFixed(1)} h`;
  const d = h / 24;
  if (d < 60) return `${d.toFixed(1)} days`;
  return `${(d / 30.44).toFixed(1)} months`;
}

export function report(fromBody, toBody, date, profile = "liner") {
  const days = daysSinceJ2000(date);
  const au = distanceAU(fromBody, toBody, days);
  const ls = lightSeconds(au);
  return {
    au,
    km: au * AU_KM,
    oneWay: ls,
    roundTrip: 2 * ls,
    travel: travelSeconds(au, PROFILES[profile].g)
  };
}
