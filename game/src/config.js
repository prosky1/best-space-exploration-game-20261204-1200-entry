// Vela Drifter tuning: every number the voyage balances on, in one place.
export const CONFIG = {
  // World
  systemCount: 12,
  worldRadius: 2400,
  starfieldCount: 260,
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
  // Scanning
  scanRange: 320,
  scanTime: 2.4,
  // Rover
  roverSpeed: 170,
  surfaceTimeLimit: 75,
  sitesPerSurface: 6,
  // Goal: catalogue discoveries worth this many survey credits
  surveyGoal: 900,
  // Upgrades (bought with credits at a visited starport-less beacon)
  upgradeCost: { tank: 150, scanner: 150, thruster: 150, plating: 150 },
};
