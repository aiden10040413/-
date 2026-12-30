export type FighterId =
  | 'seolhwa'
  | 'heugun'
  | 'cheongpung'
  | 'jeokyeom'
  | 'yacha'
  | 'pungryong'
  | 'gwangmyeong'
  | 'noeje'
  | 'yeonu'
  | 'myeongwol'
  | 'hyeokrin'
  | 'eunha'
  | 'baekho'
  | 'nokrim'
  | 'jinmu';

export type FighterRole = '돌격' | '선봉' | '책사' | '수호';

export type WeaponType =
  | 'katana'
  | 'dualblade'
  | 'greatsword'
  | 'spear'
  | 'gauntlets'
  | 'fan'
  | 'bow'
  | 'staff'
  | 'whip'
  | 'twinaxes';

export type HeadgearStyle =
  | 'sakuraPin'
  | 'headband'
  | 'twinBuns'
  | 'foxMask'
  | 'roninHat'
  | 'horns'
  | 'sunCrown'
  | 'thunderCrown'
  | 'featherClip'
  | 'moonVeil'
  | 'talismanCap'
  | 'starHalo'
  | 'tigerHelm'
  | 'bambooHat'
  | 'ironBand';

export type MapId = 'hwaryeon' | 'cheongok' | 'yeomro';

export type GameMode = 'RANKED' | 'QUICK' | 'BRAWL' | 'BRAWL_1V3' | 'PRACTICE';

export type TeamSize = 1 | 2 | 3 | 4 | 5;

export type AppScreen = 'TITLE' | 'PLAYING' | 'RESULT';

export type TierName = '입문' | '동문' | '은검' | '금룡' | '화신' | '무림지존';

export type ActionState =
  | 'idle'
  | 'walk'
  | 'dash'
  | 'jump'
  | 'block'
  | 'punch1'
  | 'punch2'
  | 'punch3'
  | 'kick1'
  | 'kick2'
  | 'kick3'
  | 'airAttack'
  | 'skillQ'
  | 'skillF'
  | 'skillC'
  | 'super'
  | 'hit'
  | 'ko'
  | 'victory';

export interface FighterPalette {
  ink: string;
  skin: string;
  skinShadow: string;
  blush: string;
  eye: string;
  hair: string;
  hairLight: string;
  hairShadow: string;
  outfitMain: string;
  outfitLight: string;
  outfitShadow: string;
  accent: string;
  accentLight: string;
  sash: string;
  pants: string;
  pantsShadow: string;
  weaponMain: string;
  weaponLight: string;
  aura: string;
  auraSoft: string;
}

export interface SkillSpec {
  name: string;
  desc: string;
  cooldown: number;
  gaugeCost: number;
}

export interface FighterSpec {
  id: FighterId;
  name: string;
  hanja: string;
  title: string;
  role: FighterRole;
  archetype: string;
  summary: string;
  weaponType: WeaponType;
  headgear: HeadgearStyle;
  stats: {
    maxHp: number;
    speed: number;
    jumpVel: number;
    powerRating: number;
    speedRating: number;
    reachRating: number;
  };
  moves: {
    punchCombo: [string, string, string];
    kickCombo: [string, string, string];
    skillQ: SkillSpec;
    skillF: SkillSpec;
    skillC: SkillSpec;
    superName: string;
    superHanja: string;
    superDesc: string;
  };
  palette: FighterPalette;
}

export interface MapObstacle {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  y?: number; // base Y elevation (default 0)
  kind: 'wall' | 'pillar' | 'crate' | 'arch' | 'platform' | 'brazier' | 'gate' | 'statue' | 'roof';
  blocksSight: boolean;
  blocksProjectile: boolean;
  climbable?: boolean;
  label?: string;
}

export interface MapZone {
  label: string;
  x: number;
  z: number;
  r: number;
  color: string;
}

export interface MapProp {
  x: number;
  z: number;
  y?: number;
  scale?: number;
  rotY?: number;
  kind: 'tree' | 'lantern' | 'banner' | 'rock' | 'bamboo' | 'brazier';
}

export interface MapSpec {
  id: MapId;
  name: string;
  hanja: string;
  subtitle: string;
  desc: string;
  halfSize: number; // playable map spans [-halfSize, +halfSize]
  theme: {
    skyTop: string;
    skyMid: string;
    skyHorizon: string;
    sunColor: string;
    sunPos: [number, number, number];
    fogColor: string;
    fogDensity: number;
    hemiSky: string;
    hemiGround: string;
    keyColor: string;
    keyIntensity: number;
    rimColor: string;
    floorBase: string;
    floorAlt: string;
    wallMain: string;
    wallTrim: string;
    roofColor: string;
    pillarColor: string;
    accentColor: string;
    waterColor: string;
    particleColor: string;
    particleKind: 'petal' | 'snow' | 'ember';
  };
  zones: MapZone[];
  obstacles: MapObstacle[];
  props: MapProp[];
  spawns: Array<[number, number, number]>; // [x, z, yaw]
  patrolPoints: Array<[number, number]>;
}

export interface MoveFrameData {
  duration: number;
  activeStart: number;
  activeEnd: number;
  damage: number;
  chipDamage: number;
  gaugeGain: number;
  range: number;
  arcCos: number;
  hitHeight: number;
  knockback: number;
  knockbackY: number;
  hitstun: number;
  blockstun: number;
  hitstop: number;
  lungeSpeed?: number;
  isProjectile?: boolean;
  isAoE?: boolean;
  hasArmor?: boolean;
  multiHit?: number;
  shake: number;
}

export interface FighterState {
  slot: number;
  team: number;
  fighterId: FighterId;
  displayName: string;
  isPlayer: boolean;
  alive: boolean;
  kos: number;

  // Full 3D tactical map position, velocity, facing yaw
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  targetSlot: number | null;
  spottedTimer: number; // visible on radar when recently seen or making noise
  noiseTimer: number;

  hp: number;
  displayHp: number;
  maxHp: number;
  gauge: number;
  maxGauge: number;

  state: ActionState;
  stateTime: number;
  stateDuration: number;
  animTime: number;

  hitstunTimer: number;
  blockstunTimer: number;
  invulnTimer: number;
  armorTimer: number;
  flashTimer: number;
  dashCooldown: number;
  skillQCd: number;
  skillFCd: number;
  skillCCd: number;

  comboCount: number;
  comboTimer: number;
  hitTargetsCurrentMove: number[];
  multiHitCounter: number;

  superUsedThisRound: boolean;
  rewindsLeft: number;
  blocking: boolean;
  grounded: boolean;

  inputBuffer: {
    type: 'punch' | 'kick' | 'skillQ' | 'skillF' | 'skillC' | 'super' | 'jump' | 'dash';
    timer: number;
  } | null;
  lastAttackKind: 'punch' | 'kick' | null;
  comboStep: number;

  roundsWon: number;
  totalHitsLanded: number;
  maxComboMatch: number;
  rewindsUsedMatch: number;

  // Tactical roaming AI brain state
  aiTimer: number;
  aiStrafeDir: number;
  aiPlan: 'roam' | 'engage' | 'circle' | 'retreat' | 'guard' | 'flank';
  aiPatrolIndex: number;
  aiSkill: number;
  aiStuckTimer: number;
  aiLastX: number;
  aiLastZ: number;
}

export interface ProjectileState {
  id: number;
  ownerSlot: number;
  ownerTeam: number;
  fighterId: FighterId;
  kind: 'wave' | 'tiger' | 'cyclone' | 'lotus' | 'arrow' | 'orb' | 'bolt';
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  life: number;
  maxLife: number;
  radius: number;
  damage: number;
  hitsLeft: number;
  hitCooldowns: Record<number, number>;
  color: string;
  accent: string;
}

export interface RewindFighterSnap {
  slot: number;
  team: number;
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  gauge: number;
  state: ActionState;
  stateTime: number;
  stateDuration: number;
  animTime: number;
  hitstunTimer: number;
  blockstunTimer: number;
  invulnTimer: number;
  armorTimer: number;
  dashCooldown: number;
  skillQCd: number;
  skillFCd: number;
  skillCCd: number;
  comboCount: number;
  comboTimer: number;
  superUsedThisRound: boolean;
  blocking: boolean;
  grounded: boolean;
  comboStep: number;
}

export interface RewindSnapshot {
  timer: number;
  fighters: RewindFighterSnap[];
  projectiles: ProjectileState[];
}

export type RoundPhase =
  | 'INTRO'
  | 'FIGHT'
  | 'SUPER_FREEZE'
  | 'REWINDING'
  | 'KO'
  | 'MATCH_END';

export interface HudFighterInfo {
  slot: number;
  team: number;
  fighterId: FighterId;
  displayName: string;
  isPlayer: boolean;
  alive: boolean;
  kos: number;
  hp: number;
  displayHp: number;
  maxHp: number;
  gauge: number;
  maxGauge: number;
  comboCount: number;
  roundsWon: number;
  rewindsLeft: number;
  superReady: boolean;
  crisisActive: boolean;
  skillQCd: number;
  skillFCd: number;
  skillCCd: number;
  dashCd: number;
  blocking: boolean;
  state: ActionState;
  x: number;
  z: number;
  yaw: number;
  spotted: boolean;
}

export interface HudSnapshot {
  phase: RoundPhase;
  mode: GameMode;
  teamSize: TeamSize;
  mapId: MapId;
  roundNumber: number;
  roundTimer: number;
  bannerText: string;
  bannerSub: string;
  fighters: HudFighterInfo[];
  targetSlot: number | null;
  targetDistance: number | null;
  targetVisible: boolean;
  currentZoneLabel: string;
  cameraYaw: number;
  pointerLocked: boolean;
  bufferSeconds: number;
  rewindProgress: number;
  cutin: {
    fighterId: FighterId;
    title: string;
    hanja: string;
    slot: number;
  } | null;
  matchResult: {
    mode: GameMode;
    teamSize: TeamSize;
    winnerSlot: number;
    playerWon: boolean;
    roundsWon: number;
    roundsLost: number;
    kos: number;
    maxCombo: number;
    rewindsUsed: number;
    hitsLanded: number;
  } | null;
  lastInputLabel: string;
  hitMarkerTimer: number;
}

export interface PlayerProfile {
  ownerId: string;
  nickname: string;
  rating: number;
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  maxCombo: number;
  rewindSaves: number;
  mainFighterId: FighterId;
}

export interface LeaderboardEntry {
  ownerId: string;
  nickname: string;
  rating: number;
  tier: TierName;
  wins: number;
  losses: number;
  streak: number;
  maxCombo: number;
  mainFighterId: FighterId;
  isMaster?: boolean;
}

export interface MatchRecord {
  id: string;
  mode: 'RANKED' | 'QUICK';
  result: 'WIN' | 'LOSS';
  playerFighterId: FighterId;
  opponentName: string;
  opponentFighterId: FighterId;
  opponentRating: number;
  ratingDelta: number;
  maxCombo: number;
  rewindsUsed: number;
  roundsWon: number;
  roundsLost: number;
  createdAtMs: number;
}
