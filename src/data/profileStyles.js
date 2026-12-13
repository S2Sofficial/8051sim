export const CREATIVE_PERSONAS = [
  {
    id: 'oscilloscope',
    defaultName: 'Ada Pulse',
    label: 'Pulse Scope',
    accent: '#38bdf8',
    secondary: '#f97316',
  },
  {
    id: 'pcb-trace',
    defaultName: 'Alan Trace',
    label: 'PCB Bus',
    accent: '#10b981',
    secondary: '#38bdf8',
  },
  {
    id: 'hex-lattice',
    defaultName: 'Grace Lattice',
    label: 'Hex Crystal',
    accent: '#8b5cf6',
    secondary: '#facc15',
  },
  {
    id: 'coil-orbit',
    defaultName: 'Nikola Orbit',
    label: 'Coil Rings',
    accent: '#f97316',
    secondary: '#ec4899',
  },
  {
    id: 'harmonic-wave',
    defaultName: 'Hedy Harmonic',
    label: 'Sine Wave',
    accent: '#ec4899',
    secondary: '#a855f7',
  },
  {
    id: 'silicon-die',
    defaultName: 'Sophie Die',
    label: 'Silicon IC',
    accent: '#eab308',
    secondary: '#3b82f6',
  },
  {
    id: 'logic-knot',
    defaultName: 'Claude Knot',
    label: 'Logic Loop',
    accent: '#06b6d4',
    secondary: '#f43f5e',
  },
  {
    id: 'quartz-clock',
    defaultName: 'Ken Quartz',
    label: 'Quartz Dial',
    accent: '#22c55e',
    secondary: '#eab308',
  },
];

export function getPersonaById(id) {
  return CREATIVE_PERSONAS.find((item) => item.id === id) || CREATIVE_PERSONAS[0];
}

export function pickRandomPersona(excludeIds = []) {
  const excluded = new Set(excludeIds);
  const available = CREATIVE_PERSONAS.filter((item) => !excluded.has(item.id));
  const pool = available.length > 0 ? available : CREATIVE_PERSONAS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] || CREATIVE_PERSONAS[0];
}
