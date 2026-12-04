// Vela Drifter tuning: every number the voyage balances on, in one place.
export const CONFIG = {
  // World
  systemCount: 12,
  worldRadius: 2400,
  starfieldCount: 430,
  // Ship
  shipAccel: 140,
  shipDamping: 0.55,
  shipMaxSpeed: 260,
  // Fuel: each jump between systems burns a flat charge plus distance
  jumpBaseFuel: 6,
  jumpFuelPerUnit: 0.012,
  startFuel: 120,
  maxFuel: 160,
  // Resources
  startHull: 100,
  surveyValuePerWorld: 120,
  sampleValue: 18,
  relicValue: 60,
  anomalyValue: 200,
  // Scanning
  scanRange: 320,
  scanTime: 2.4,
  // Rover
  roverSpeed: 170,
  surfaceTimeLimit: 75,
  sitesPerSurface: 6,
  // Goal: catalogue discoveries worth this many survey credits
  surveyGoal: 900,
  // Upgrades: two tiers each, bought with credits at the shipyard beacon.
  // Tier 1 / tier 2 costs per system.
  upgradeCost: {
    tank: [150, 260],
    scanner: [150, 260],
    thruster: [150, 260],
    plating: [150, 260],
  },
  upgradeTierMax: 2,
  // Random space events: a new one may trigger inside this window (seconds)
  eventMinGap: 40,
  eventMaxGap: 85,
  salvageCredits: 50,
  cometCredits: 40,
  flareHullDamage: 5,
  // Contracts: bonus paid when the current contract completes
  contractBonus: 75,
  // Survey mission chain: four legs with rising bonuses, then a chain prize.
  chainBonuses: [50, 75, 110, 150],
  chainPrize: 200,
  // Neutron-star radiation: hull per second inside the hazard radius
  radiationRadius: 300,
  radiationDps: 2.2,
  // Dust storm: surface window drains this much faster while it blows
  stormDrainMult: 1.6,
  // Deep-survey choice: pushing past the goal raises it by this factor
  deepGoalMult: 1.6,
};
