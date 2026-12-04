// Star-system generation: star, station, twelve worlds, derelicts, belts, nebulae.
import { BIOMES, WORLD_SIZE, DERELICT_NAMES } from './config.js';
import { mulberry32, randRange, randInt, shuffled } from './random.js';

const RING_RADII = [430, 570, 710, 835, 955, 1075, 1190, 1305, 1410, 1500, 1575, 1635];

export function generateStarSystem(seed) {
  const rng = mulberry32(seed * 7919 + 13);
  const cx = WORLD_SIZE / 2, cy = WORLD_SIZE / 2;
  const star = { x: cx, y: cy, radius: 96, radiationRadius: 330 };
  const stationAngle = randRange(rng, 0, Math.PI * 2);
  const station = { x: cx + Math.cos(stationAngle) * 310, y: cy + Math.sin(stationAngle) * 310, name: 'Meridian Station' };
  const biomes = shuffled(rng, BIOMES);
  const planets = biomes.map((biome, i) => {
    const ring = RING_RADII[i] + randRange(rng, -28, 28);
    const angle = i * 2.39996 + randRange(rng, -0.22, 0.22) + stationAngle;
    const x = cx + Math.cos(angle) * ring;
    const y = cy + Math.sin(angle) * ring;
    const farFactor = 0.65 + (ring / 1650) * 1.05; // the map rewards going further
    return {
      id: biome.id, name: biome.name, kind: biome.kind, lore: biome.lore,
      colors: biome.colors, surface: biome.surface, radius: biome.radius,
      x, y, ring, angle,
      yields: {
        alloys: Math.round(biome.yields.alloys * farFactor),
        data: Math.round(biome.yields.data * farFactor),
        he3: Math.round(biome.yields.he3 * farFactor),
      },
      scanned: false, charted: false, landed: false,
      surfaceNodes: null, craters: null, seedOffset: randInt(rng, 1, 99999),
    };
  });
  const derelicts = DERELICT_NAMES.map((name, i) => {
    const ring = randRange(rng, 760, 1560);
    const angle = randRange(rng, 0, Math.PI * 2);
    return { id: `derelict-${i}`, name, x: cx + Math.cos(angle) * ring, y: cy + Math.sin(angle) * ring, scanned: false, claimed: false, angle: randRange(rng, 0, Math.PI * 2) };
  });
  const belts = [905, 1385].map((ring, bi) => {
    const rocks = [];
    const count = bi === 0 ? 46 : 58;
    for (let i = 0; i < count; i++) {
      rocks.push({ angle: randRange(rng, 0, Math.PI * 2), ring: ring + randRange(rng, -55, 55), radius: randRange(rng, 9, 24), spin: randRange(rng, -0.6, 0.6), speed: randRange(rng, 0.004, 0.011) * (bi === 0 ? 1 : 0.7) });
    }
    return { ring, rocks };
  });
  const nebulae = [0, 1, 2].map(() => {
    const ring = randRange(rng, 650, 1450);
    const angle = randRange(rng, 0, Math.PI * 2);
    return { x: cx + Math.cos(angle) * ring, y: cy + Math.sin(angle) * ring, radius: randRange(rng, 250, 370), hue: randInt(rng, 0, 2) };
  });
  const stars = [];
  for (let i = 0; i < 520; i++) stars.push({ x: randRange(rng, 0, WORLD_SIZE), y: randRange(rng, 0, WORLD_SIZE), r: randRange(rng, 0.7, 2.2), tw: randRange(rng, 0, Math.PI * 2) });
  return { star, station, planets, derelicts, belts, nebulae, stars, seed };
}

export function asteroidPosition(belt, rock, time) {
  const a = rock.angle + time * rock.speed;
  const c = WORLD_SIZE / 2;
  return { x: c + Math.cos(a) * rock.ring, y: c + Math.sin(a) * rock.ring, angle: a };
}

export function insideNebula(system, x, y) {
  return system.nebulae.some((n) => Math.hypot(x - n.x, y - n.y) < n.radius);
}
