import { SakuraArena3D } from './arena3d';
import { FIGHTERS, FIGHTER_IDS } from './fighters';
import { MAPS } from './maps';
import { martialAudio } from './sound';
import {
  ActionState,
  FighterId,
  FighterState,
  GameMode,
  HudSnapshot,
  MapId,
  MapSpec,
  MoveFrameData,
  ProjectileState,
  RewindSnapshot,
  RoundPhase,
  TeamSize,
} from './types';

const GRAVITY = 31.0;
const FIGHTER_RADIUS = 0.72;
const ROUND_TIME = 120;
const MAX_REWIND_FRAMES = 180;
const SUPER_CRISIS_RATIO = 0.4;
const SIGHT_RANGE = 76;

const MOVES: Record<
  | 'punch1' | 'punch2' | 'punch3'
  | 'kick1' | 'kick2' | 'kick3'
  | 'airAttack' | 'skillQ' | 'skillF' | 'skillC' | 'super',
  MoveFrameData
> = {
  punch1: {
    duration: 0.25, activeStart: 0.06, activeEnd: 0.16, damage: 56, chipDamage: 8,
    gaugeGain: 9, range: 3.1, arcCos: 0.15, hitHeight: 2.0, knockback: 4.5, knockbackY: 0,
    hitstun: 0.28, blockstun: 0.14, hitstop: 0.04, lungeSpeed: 4.2, shake: 0.18,
  },
  punch2: {
    duration: 0.29, activeStart: 0.08, activeEnd: 0.19, damage: 72, chipDamage: 10,
    gaugeGain: 10, range: 3.3, arcCos: 0.1, hitHeight: 2.1, knockback: 5.5, knockbackY: 0,
    hitstun: 0.34, blockstun: 0.17, hitstop: 0.055, lungeSpeed: 5.2, shake: 0.24,
  },
  punch3: {
    duration: 0.4, activeStart: 0.11, activeEnd: 0.25, damage: 108, chipDamage: 15,
    gaugeGain: 14, range: 3.7, arcCos: -0.05, hitHeight: 2.6, knockback: 9.2, knockbackY: 9.0,
    hitstun: 0.5, blockstun: 0.24, hitstop: 0.085, lungeSpeed: 7.4, shake: 0.4,
  },
  kick1: {
    duration: 0.27, activeStart: 0.07, activeEnd: 0.17, damage: 64, chipDamage: 9,
    gaugeGain: 10, range: 3.3, arcCos: 0.2, hitHeight: 1.9, knockback: 5.8, knockbackY: 0,
    hitstun: 0.3, blockstun: 0.16, hitstop: 0.048, lungeSpeed: 4.4, shake: 0.2,
  },
  kick2: {
    duration: 0.34, activeStart: 0.09, activeEnd: 0.22, damage: 82, chipDamage: 12,
    gaugeGain: 11, range: 3.5, arcCos: -0.15, hitHeight: 2.2, knockback: 6.8, knockbackY: 2.6,
    hitstun: 0.38, blockstun: 0.2, hitstop: 0.064, lungeSpeed: 5.6, shake: 0.28,
  },
  kick3: {
    duration: 0.42, activeStart: 0.12, activeEnd: 0.26, damage: 116, chipDamage: 16,
    gaugeGain: 15, range: 3.9, arcCos: -0.1, hitHeight: 2.6, knockback: 11.4, knockbackY: 8.2,
    hitstun: 0.54, blockstun: 0.24, hitstop: 0.092, lungeSpeed: 8.2, shake: 0.45,
  },
  airAttack: {
    duration: 0.32, activeStart: 0.05, activeEnd: 0.24, damage: 78, chipDamage: 10,
    gaugeGain: 10, range: 3.5, arcCos: 0.0, hitHeight: 2.5, knockback: 6.5, knockbackY: 3.2,
    hitstun: 0.36, blockstun: 0.18, hitstop: 0.06, shake: 0.25,
  },
  skillQ: {
    duration: 0.42, activeStart: 0.07, activeEnd: 0.3, damage: 128, chipDamage: 18,
    gaugeGain: 8, range: 3.9, arcCos: 0.05, hitHeight: 2.4, knockback: 10.6, knockbackY: 4.5,
    hitstun: 0.48, blockstun: 0.24, hitstop: 0.085, lungeSpeed: 19.0, hasArmor: true, shake: 0.42,
  },
  skillF: {
    duration: 0.4, activeStart: 0.12, activeEnd: 0.18, damage: 95, chipDamage: 14,
    gaugeGain: 4, range: 22.0, arcCos: 0.8, hitHeight: 2.5, knockback: 8.5, knockbackY: 2.8,
    hitstun: 0.42, blockstun: 0.2, hitstop: 0.05, isProjectile: true, shake: 0.26,
  },
  skillC: {
    duration: 0.5, activeStart: 0.11, activeEnd: 0.34, damage: 132, chipDamage: 18,
    gaugeGain: 10, range: 5.4, arcCos: -1.0, hitHeight: 3.0, knockback: 12.2, knockbackY: 10.2,
    hitstun: 0.52, blockstun: 0.25, hitstop: 0.095, isAoE: true, shake: 0.5,
  },
  super: {
    duration: 0.92, activeStart: 0.14, activeEnd: 0.8, damage: 80, chipDamage: 12,
    gaugeGain: 0, range: 6.4, arcCos: -1.0, hitHeight: 3.6, knockback: 14.0, knockbackY: 11.2,
    hitstun: 0.65, blockstun: 0.28, hitstop: 0.075, multiHit: 3, isAoE: true, shake: 0.64,
  },
};

const ATTACK_STATES = new Set<ActionState>([
  'punch1', 'punch2', 'punch3', 'kick1', 'kick2', 'kick3',
  'airAttack', 'skillQ', 'skillF', 'skillC', 'super',
]);

function makeFighter(
  slot: number,
  team: number,
  fighterId: FighterId,
  displayName: string,
  isPlayer: boolean,
  spawn: [number, number, number],
  aiSkill = 0.72,
): FighterState {
  const spec = FIGHTERS[fighterId];
  return {
    slot, team, fighterId, displayName, isPlayer,
    alive: true, kos: 0,
    x: spawn[0], y: 0, z: spawn[1],
    vx: 0, vy: 0, vz: 0,
    yaw: spawn[2],
    targetSlot: null,
    spottedTimer: 0,
    noiseTimer: 0,
    hp: spec.stats.maxHp,
    displayHp: spec.stats.maxHp,
    maxHp: spec.stats.maxHp,
    gauge: 55,
    maxGauge: 100,
    state: 'idle',
    stateTime: 0,
    stateDuration: 0,
    animTime: 0,
    hitstunTimer: 0,
    blockstunTimer: 0,
    invulnTimer: 0,
    armorTimer: 0,
    flashTimer: 0,
    dashCooldown: 0,
    skillQCd: 0,
    skillFCd: 0,
    skillCCd: 0,
    comboCount: 0,
    comboTimer: 0,
    hitTargetsCurrentMove: [],
    multiHitCounter: 0,
    superUsedThisRound: false,
    rewindsLeft: 1,
    blocking: false,
    grounded: true,
    inputBuffer: null,
    lastAttackKind: null,
    comboStep: 0,
    roundsWon: 0,
    totalHitsLanded: 0,
    maxComboMatch: 0,
    rewindsUsedMatch: 0,
    aiTimer: 0.4 + Math.random() * 0.6,
    aiStrafeDir: Math.random() > 0.5 ? 1 : -1,
    aiPlan: 'roam',
    aiPatrolIndex: slot % 8,
    aiSkill,
    aiStuckTimer: 0,
    aiLastX: spawn[0],
    aiLastZ: spawn[1],
  };
}

function getProjectileKind(fighterId: FighterId): ProjectileState['kind'] {
  const w = FIGHTERS[fighterId].weaponType;
  if (w === 'bow') return 'arrow';
  if (w === 'fan') return 'cyclone';
  if (w === 'staff') return 'orb';
  if (w === 'gauntlets') return 'tiger';
  if (w === 'greatsword' || w === 'whip') return 'bolt';
  if (w === 'spear') return 'lotus';
  return 'wave';
}

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export class HwaYeongGameEngine {
  private readonly arena: SakuraArena3D;
  private readonly onHudUpdate: (snapshot: HudSnapshot) => void;
  private readonly onMatchFinished: (result: NonNullable<HudSnapshot['matchResult']>) => void;

  private rafId = 0;
  private lastTs = 0;
  private running = true;
  private disposed = false;

  private activeScreen: 'TITLE' | 'PLAYING' | 'RESULT' = 'TITLE';
  private mode: GameMode = 'BRAWL';
  private teamSize: TeamSize = 1;
  private mapId: MapId = 'hwaryeon';
  private mapSpec: MapSpec = MAPS.hwaryeon;
  private phase: RoundPhase = 'INTRO';
  private roundNumber = 1;
  private roundTimer = ROUND_TIME;
  private phaseTimer = 0;
  private hitstopTimer = 0;
  private superFlashTimer = 0;
  private hitMarkerTimer = 0;

  private bannerText = '';
  private bannerSub = '';
  private cutin: HudSnapshot['cutin'] = null;
  private lastInputLabel = '';
  private matchResult: HudSnapshot['matchResult'] = null;

  private cameraYaw = Math.PI / 2;
  private cameraPitch = 0.24;
  private pointerLocked = false;
  private ghostSpawnCooldown = 0;
  private hudEmitAccum = 0;
  private nextProjId = 1;

  private fighters: FighterState[] = [];
  private projectiles: ProjectileState[] = [];
  private rewindBuffer: RewindSnapshot[] = [];
  private rewindProgress = 0;
  private rewindReplayTimer = 0;
  private rewindFrameCursor = 0;
  private rewindOriginList: RewindSnapshot[] = [];

  private keys = new Set<string>();
  private keydownHandler: (e: KeyboardEvent) => void;
  private keyupHandler: (e: KeyboardEvent) => void;
  private mouseDownHandler: (e: MouseEvent) => void;
  private mouseMoveHandler: (e: MouseEvent) => void;
  private contextMenuHandler: (e: MouseEvent) => void;
  private pointerLockHandler: () => void;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onMatchFinished: (result: NonNullable<HudSnapshot['matchResult']>) => void,
  ) {
    this.arena = new SakuraArena3D(container);
    this.onHudUpdate = onHudUpdate;
    this.onMatchFinished = onMatchFinished;

    this.setupTitleShowcase('seolhwa', 'hwaryeon');

    this.keydownHandler = (e) => this.handleKeyDown(e);
    this.keyupHandler = (e) => this.keys.delete(e.code);
    this.mouseDownHandler = (e) => this.handleMouseDown(e);
    this.mouseMoveHandler = (e) => this.handleMouseMove(e);
    this.contextMenuHandler = (e) => {
      if (this.activeScreen === 'PLAYING') e.preventDefault();
    };
    this.pointerLockHandler = () => {
      this.pointerLocked = document.pointerLockElement === this.arena.renderer.domElement;
    };

    window.addEventListener('keydown', this.keydownHandler);
    window.addEventListener('keyup', this.keyupHandler);
    document.addEventListener('pointerlockchange', this.pointerLockHandler);
    const canvas = this.arena.renderer.domElement;
    canvas.addEventListener('mousedown', this.mouseDownHandler);
    window.addEventListener('mousemove', this.mouseMoveHandler);
    canvas.addEventListener('contextmenu', this.contextMenuHandler);

    this.resizeObserver = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r) this.arena.resize(r.width, r.height);
    });
    this.resizeObserver.observe(container);

    this.lastTs = performance.now();
    this.scheduleNextTick();
  }

  public setMap(mapId: MapId): void {
    this.mapId = mapId;
    this.mapSpec = MAPS[mapId];
    this.arena.loadMap(mapId);
    if (this.activeScreen === 'TITLE') {
      this.setupTitleShowcase(this.fighters[0]?.fighterId ?? 'seolhwa', mapId);
    }
    this.emitHud();
  }

  public setTitlePreview(fighterId: FighterId, mapId?: MapId): void {
    if (mapId && mapId !== this.mapId) {
      this.mapId = mapId;
      this.mapSpec = MAPS[mapId];
      this.arena.loadMap(mapId);
    }
    if (this.activeScreen !== 'TITLE') return;
    this.setupTitleShowcase(fighterId, this.mapId);
  }

  private setupTitleShowcase(playerFighterId: FighterId, mapId: MapId): void {
    this.mapId = mapId;
    this.mapSpec = MAPS[mapId];
    const others = FIGHTER_IDS.filter((id) => id !== playerFighterId);
    const f1 = makeFighter(0, 0, playerFighterId, FIGHTERS[playerFighterId].name, true, [-3, 0, 0]);
    const f2 = makeFighter(1, 1, others[0], FIGHTERS[others[0]].name, false, [3, 0, Math.PI]);
    this.fighters = [f1, f2];
    this.projectiles = [];
    this.emitHud();
  }

  public startMatch(params: {
    mode: GameMode;
    teamSize?: TeamSize;
    mapId: MapId;
    playerFighterId: FighterId;
    opponentFighterId: FighterId;
    opponentName: string;
    playerName: string;
  }): void {
    this.mode = params.mode;
    this.teamSize = params.mode === 'RANKED' || params.mode === 'QUICK' ? (params.teamSize ?? 1) : 1;
    this.mapId = params.mapId;
    this.mapSpec = MAPS[params.mapId];
    this.arena.loadMap(params.mapId);
    this.activeScreen = 'PLAYING';
    this.roundNumber = 1;
    this.matchResult = null;
    this.lastInputLabel = '';
    this.keys.clear();

    const sp = this.mapSpec.spawns;
    const southSpawns = [sp[0], sp[2], sp[3], sp[4], sp[5]].filter(Boolean);
    const northSpawns = [sp[1], sp[6], sp[7], sp[8], sp[9]].filter(Boolean);
    const pickOthers = (exclude: FighterId[]) => {
      const pool = FIGHTER_IDS.filter((id) => !exclude.includes(id));
      return pool.sort(() => Math.random() - 0.5);
    };

    const p0 = makeFighter(0, 0, params.playerFighterId, params.playerName, true, southSpawns[0], 0.72);
    this.cameraYaw = southSpawns[0][2];
    this.cameraPitch = 0;

    if (params.mode === 'BRAWL') {
      const others = pickOthers([params.playerFighterId]);
      const bSpawns = [sp[0], sp[1], sp[4], sp[9]].filter(Boolean);
      this.fighters = [
        p0,
        makeFighter(1, 1, others[0], FIGHTERS[others[0]].name, false, bSpawns[1] ?? sp[1], 0.44),
        makeFighter(2, 2, others[1], FIGHTERS[others[1]].name, false, bSpawns[2] ?? sp[2], 0.46),
        makeFighter(3, 3, others[2], FIGHTERS[others[2]].name, false, bSpawns[3] ?? sp[3], 0.42),
      ];
    } else if (params.mode === 'BRAWL_1V3') {
      const others = pickOthers([params.playerFighterId]);
      this.fighters = [
        p0,
        makeFighter(1, 1, others[0], `${FIGHTERS[others[0]].name}·甲`, false, northSpawns[0], 0.36),
        makeFighter(2, 1, others[1], `${FIGHTERS[others[1]].name}·乙`, false, northSpawns[1], 0.38),
        makeFighter(3, 1, others[2], `${FIGHTERS[others[2]].name}·丙`, false, northSpawns[2], 0.36),
      ];
    } else if (params.mode === 'PRACTICE') {
      this.fighters = [
        p0,
        makeFighter(1, 1, params.opponentFighterId, params.opponentName, false, northSpawns[0], 0.0),
      ];
    } else {
      const enemySkill = params.mode === 'RANKED' ? 0.48 : 0.44;
      const allySkill = 0.68;
      const pool = pickOthers([params.playerFighterId, params.opponentFighterId]);
      let poolIdx = 0;
      const list: FighterState[] = [p0];
      let nextSlot = 1;
      for (let i = 1; i < this.teamSize; i++) {
        const allyId = pool[poolIdx++ % pool.length];
        list.push(
          makeFighter(
            nextSlot++,
            0,
            allyId,
            FIGHTERS[allyId].name,
            false,
            southSpawns[i % southSpawns.length],
            allySkill,
          ),
        );
      }
      for (let i = 0; i < this.teamSize; i++) {
        const enemyId = i === 0 ? params.opponentFighterId : pool[poolIdx++ % pool.length];
        const enemyName = i === 0 ? params.opponentName : FIGHTERS[enemyId].name;
        list.push(
          makeFighter(
            nextSlot++,
            1,
            enemyId,
            enemyName,
            false,
            northSpawns[i % northSpawns.length],
            enemySkill,
          ),
        );
      }
      this.fighters = list;
    }

    this.startRound();
    martialAudio.unlock();
    this.requestPointerLock();
    this.emitHud();
  }

  public requestPointerLock(): void {
    try {
      this.arena.renderer.domElement.requestPointerLock?.();
    } catch {
      // Ignore if iframe restricts pointer lock — Arrow keys fallback always works!
    }
  }

  public returnToTitle(playerFighterId: FighterId): void {
    if (document.pointerLockElement === this.arena.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.activeScreen = 'TITLE';
    this.setupTitleShowcase(playerFighterId, this.mapId);
  }

  public triggerRewindFromUI(): void {
    if (this.activeScreen === 'PLAYING' && this.phase === 'FIGHT') {
      this.tryTriggerRewind(this.fighters[0]);
    }
  }

  private startRound(): void {
    this.phase = 'INTRO';
    this.phaseTimer = 1.6;
    this.roundTimer = ROUND_TIME;
    this.hitstopTimer = 0;
    this.superFlashTimer = 0;
    this.cutin = null;
    this.projectiles = [];
    this.rewindBuffer = [];

    const sp = this.mapSpec.spawns;
    const southSpawns = [sp[0], sp[2], sp[3], sp[4], sp[5]].filter(Boolean);
    const northSpawns = [sp[1], sp[6], sp[7], sp[8], sp[9]].filter(Boolean);
    let sIdx = 0;
    let nIdx = 0;
    const bSpawns = [sp[0], sp[1], sp[4], sp[9]].filter(Boolean);
    this.fighters.forEach((f, idx) => {
      const spawn =
        this.mode === 'BRAWL'
          ? bSpawns[idx % bSpawns.length]
          : f.team === 0
            ? southSpawns[sIdx++ % southSpawns.length]
            : northSpawns[nIdx++ % northSpawns.length];
      f.alive = true;
      f.x = spawn[0];
      f.y = 0;
      f.z = spawn[1];
      f.vx = 0;
      f.vy = 0;
      f.vz = 0;
      f.yaw = spawn[2];
      f.hp = f.maxHp;
      f.displayHp = f.maxHp;
      f.gauge = f.isPlayer ? 60 : 30;
      f.state = 'idle';
      f.stateTime = 0;
      f.stateDuration = 0;
      f.hitstunTimer = 0;
      f.blockstunTimer = 0;
      f.invulnTimer = 0;
      f.armorTimer = 0;
      f.dashCooldown = 0;
      f.skillQCd = 0;
      f.skillFCd = 0;
      f.skillCCd = 0;
      f.comboCount = 0;
      f.comboStep = 0;
      f.superUsedThisRound = false;
      f.rewindsLeft = this.mode === 'PRACTICE' && f.isPlayer ? 99 : f.isPlayer ? 2 : 0;
      f.blocking = false;
      f.grounded = true;
      f.spottedTimer = 0;
      f.noiseTimer = 0;
      f.targetSlot = null;
      f.aiPatrolIndex = (idx * 2 + 1) % this.mapSpec.patrolPoints.length;
    });
    this.cameraYaw = southSpawns[0][2];
    this.cameraPitch = 0;

    this.bannerText = `${this.mapSpec.name} · 제 ${this.roundNumber} 합`;
    this.bannerSub =
      this.mode === 'BRAWL' ? '맵을 탐색해 3명의 적을 제압하세요!'
        : this.mode === 'BRAWL_1V3' ? '포위하는 3인을 각개격파하세요!'
          : this.teamSize > 1
            ? `${this.teamSize}vs${this.teamSize} 팀전 · 상대 팀을 전멸시키세요!`
            : '1vs1 결투 · 상대를 제압하세요!';
    martialAudio.playRoundStart();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      [
        'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
        'Tab', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyF', 'KeyC',
        'KeyZ', 'KeyR', 'KeyE', 'ShiftLeft',
      ].includes(code)
    ) {
      if (this.activeScreen === 'PLAYING') e.preventDefault();
    }
    this.keys.add(code);
    martialAudio.unlock();

    if (this.activeScreen !== 'PLAYING' || e.repeat) return;
    const p = this.fighters[0];
    if (!p || !p.alive) return;

    if (code === 'KeyE' && this.phase === 'FIGHT') {
      this.tryTriggerRewind(p);
      return;
    }
    if (code === 'Tab') {
      this.cycleTarget(p);
      return;
    }
    if (code === 'KeyV') {
      this.requestPointerLock();
      return;
    }
    if (this.phase !== 'FIGHT') return;

    if (code === 'Space') this.queueInput(p, 'jump', 'SPACE 도약');
    else if (code === 'ShiftLeft') this.queueInput(p, 'dash', 'SHIFT 회피');
    else if (code === 'KeyQ') this.queueInput(p, 'skillQ', FIGHTERS[p.fighterId].moves.skillQ.name);
    else if (code === 'KeyF') this.queueInput(p, 'skillF', FIGHTERS[p.fighterId].moves.skillF.name);
    else if (code === 'KeyC') this.queueInput(p, 'skillC', FIGHTERS[p.fighterId].moves.skillC.name);
    else if (code === 'KeyR') this.queueInput(p, 'super', FIGHTERS[p.fighterId].moves.superName);
  }

  private handleMouseDown(e: MouseEvent): void {
    martialAudio.unlock();
    if (this.activeScreen !== 'PLAYING') return;
    // First click in play can engage Valorant-style pointer lock!
    if (!this.pointerLocked && e.button === 0) {
      this.requestPointerLock();
    }
    if (this.phase !== 'FIGHT') return;
    const p = this.fighters[0];
    if (!p || !p.alive) return;
    if (e.button === 2) this.queueInput(p, 'punch', '우클릭 펀치');
    else if (e.button === 0) this.queueInput(p, 'kick', '좌클릭 킥');
  }

  private handleMouseMove(e: MouseEvent): void {
    if (this.activeScreen !== 'PLAYING' || !this.pointerLocked) return;
    const sens = 0.0028;
    this.cameraYaw -= e.movementX * sens;
    // Positive cameraPitch = look UP in locked first-person view
    this.cameraPitch = Math.max(-0.72, Math.min(0.72, this.cameraPitch - e.movementY * sens));
  }

  private queueInput(
    f: FighterState,
    type: NonNullable<FighterState['inputBuffer']>['type'],
    label: string,
  ): void {
    f.inputBuffer = { type, timer: 0.22 };
    if (f.isPlayer) this.lastInputLabel = label;
  }

  private cycleTarget(player: FighterState): void {
    const enemies = this.fighters.filter((f) => f.team !== player.team && f.alive);
    if (enemies.length === 0) { player.targetSlot = null; return; }
    enemies.sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
    const idx = enemies.findIndex((e) => e.slot === player.targetSlot);
    const next = enemies[(idx + 1) % enemies.length];
    player.targetSlot = next.slot;
    this.lastInputLabel = `표적: ${next.displayName}`;
  }

  private scheduleNextTick(): void {
    if (this.disposed || !this.running) return;
    const tick = (now: number) => {
      if (this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.stepSimulation(dt);
      if (this.arena.isSoftwareGl) this.afterDraw(() => this.scheduleNextTick());
      else this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.arena.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const s = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (s === gl.UNSIGNALED) window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        window.setTimeout(cb, 80);
      }
    };
    window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);

    if (this.activeScreen === 'TITLE') {
      this.fighters.forEach((f) => { f.animTime += dt; f.state = 'idle'; });
      this.arena.syncScene({
        dt, fighters: this.fighters, targetSlot: null, projectiles: [],
        isRewinding: false, superFlash: 0, isBrawl: false, isTitle: true,
        cameraYaw: this.cameraYaw, cameraPitch: this.cameraPitch,
      });
      return;
    }

    if (this.phase === 'REWINDING') {
      this.updateRewindPlayback(dt);
      this.arena.syncScene({
        dt, fighters: this.fighters, targetSlot: this.fighters[0]?.targetSlot ?? null,
        projectiles: this.projectiles, isRewinding: true, superFlash: 0,
        isBrawl: this.isBrawlMode(), isTitle: false,
        cameraYaw: this.cameraYaw, cameraPitch: this.cameraPitch,
      });
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum >= 0.04) { this.hudEmitAccum = 0; this.emitHud(); }
      return;
    }

    if (this.phase === 'SUPER_FREEZE') {
      this.superFlashTimer = Math.max(0, this.superFlashTimer - dt);
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.cutin = null;
        this.phase = 'FIGHT';
      }
      this.arena.syncScene({
        dt, fighters: this.fighters, targetSlot: this.fighters[0]?.targetSlot ?? null,
        projectiles: this.projectiles, isRewinding: false, superFlash: this.superFlashTimer,
        isBrawl: this.isBrawlMode(), isTitle: false,
        cameraYaw: this.cameraYaw, cameraPitch: this.cameraPitch,
      });
      this.emitHud();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.arena.syncScene({
        dt: dt * 0.14, fighters: this.fighters, targetSlot: this.fighters[0]?.targetSlot ?? null,
        projectiles: this.projectiles, isRewinding: false, superFlash: 0,
        isBrawl: this.isBrawlMode(), isTitle: false,
        cameraYaw: this.cameraYaw, cameraPitch: this.cameraPitch,
      });
      return;
    }

    if (this.phase === 'INTRO') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'FIGHT';
        this.bannerText = '';
        this.bannerSub = '';
      }
    } else if (this.phase === 'FIGHT') {
      // Arrow key fallback camera rotation when pointer lock isn't engaged
      if (this.keys.has('ArrowLeft')) this.cameraYaw += 2.3 * dt;
      if (this.keys.has('ArrowRight')) this.cameraYaw -= 2.3 * dt;
      if (this.keys.has('ArrowUp')) this.cameraPitch = Math.min(0.72, this.cameraPitch + 1.35 * dt);
      if (this.keys.has('ArrowDown')) this.cameraPitch = Math.max(-0.72, this.cameraPitch - 1.35 * dt);

      if (this.mode !== 'PRACTICE') {
        this.roundTimer = Math.max(0, this.roundTimer - dt);
        if (this.roundTimer <= 0) {
          this.resolveTimeOver();
        }
      }

      this.fighters.forEach((f) => {
        if (!f.alive) return;
        this.updateTimers(f, dt);
        if (f.isPlayer) this.updatePlayerInput(f);
        else if (this.mode !== 'PRACTICE') this.updateAI(f, dt);
        this.updateFighterPhysics(f, dt);
      });

      this.updateVisibilityAndRadar(dt);
      this.resolveFighterOverlap();
      this.fighters.forEach((f) => { if (f.alive) this.checkMeleeHits(f); });
      this.updateProjectiles(dt);
      this.checkVictoryState();
      this.captureRewindSnapshot();
    } else if (this.phase === 'KO') {
      this.phaseTimer -= dt;
      this.fighters.forEach((f) => this.updateFighterPhysics(f, dt));
      if (this.phaseTimer <= 0) {
        if (this.matchResult) {
          this.phase = 'MATCH_END';
          this.activeScreen = 'RESULT';
          if (document.pointerLockElement === this.arena.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitHud();
          this.onMatchFinished(this.matchResult);
        } else {
          this.roundNumber += 1;
          this.startRound();
        }
      }
    }

    // Smooth HP drain bars
    this.fighters.forEach((f) => {
      f.displayHp += (f.hp - f.displayHp) * Math.min(1, dt * 6);
    });

    this.arena.syncScene({
      dt, fighters: this.fighters, targetSlot: this.fighters[0]?.targetSlot ?? null,
      projectiles: this.projectiles, isRewinding: false, superFlash: this.superFlashTimer,
      isBrawl: this.isBrawlMode(), isTitle: false,
      cameraYaw: this.cameraYaw, cameraPitch: this.cameraPitch,
    });

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.045) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateTimers(f: FighterState, dt: number): void {
    f.animTime += dt;
    f.stateTime += dt;
    if (f.hitstunTimer > 0) f.hitstunTimer = Math.max(0, f.hitstunTimer - dt);
    if (f.blockstunTimer > 0) f.blockstunTimer = Math.max(0, f.blockstunTimer - dt);
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt);
    if (f.armorTimer > 0) f.armorTimer = Math.max(0, f.armorTimer - dt);
    if (f.flashTimer > 0) f.flashTimer = Math.max(0, f.flashTimer - dt);
    const cdRate = f.isPlayer ? 1.3 : 1.0;
    if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt * cdRate);
    if (f.skillQCd > 0) f.skillQCd = Math.max(0, f.skillQCd - dt * cdRate);
    if (f.skillFCd > 0) f.skillFCd = Math.max(0, f.skillFCd - dt * cdRate);
    if (f.skillCCd > 0) f.skillCCd = Math.max(0, f.skillCCd - dt * cdRate);
    if (f.spottedTimer > 0) f.spottedTimer = Math.max(0, f.spottedTimer - dt);
    if (f.noiseTimer > 0) f.noiseTimer = Math.max(0, f.noiseTimer - dt);
    if (f.comboTimer > 0) {
      f.comboTimer -= dt;
      if (f.comboTimer <= 0) { f.comboCount = 0; f.comboStep = 0; }
    }
    if (f.inputBuffer) {
      f.inputBuffer.timer -= dt;
      if (f.inputBuffer.timer <= 0) f.inputBuffer = null;
    }

    if ((ATTACK_STATES.has(f.state) || f.state === 'dash') && f.stateTime >= f.stateDuration) {
      f.state = f.grounded ? 'idle' : 'jump';
      f.stateTime = 0;
    } else if (f.state === 'hit' && f.hitstunTimer <= 0) {
      f.state = f.grounded ? 'idle' : 'jump';
      f.stateTime = 0;
    }
  }

  private updatePlayerInput(f: FighterState): void {
    const spec = FIGHTERS[f.fighterId];
    if (f.hitstunTimer > 0 || f.blockstunTimer > 0) return;

    const guardHeld = this.keys.has('KeyZ');
    f.blocking = guardHeld && !ATTACK_STATES.has(f.state) && f.grounded;

    // Camera-relative Valorant WASD movement!
    const fwdX = Math.cos(this.cameraYaw);
    const fwdZ = -Math.sin(this.cameraYaw);
    const rightX = Math.sin(this.cameraYaw);
    const rightZ = Math.cos(this.cameraYaw);
    const forward = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
    const strafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    let moveX = fwdX * forward + rightX * strafe;
    let moveZ = fwdZ * forward + rightZ * strafe;
    const moving = Math.hypot(moveX, moveZ) > 0.01;
    if (moving) {
      const len = Math.hypot(moveX, moveZ);
      moveX /= len;
      moveZ /= len;
    }

    if (f.inputBuffer) {
      const act = f.inputBuffer.type;
      if (this.tryExecuteAction(f, act, moveX, moveZ)) {
        f.inputBuffer = null;
        return;
      }
    }

    if (ATTACK_STATES.has(f.state) || f.state === 'dash') return;

    if (f.blocking) {
      f.vx = 0;
      f.vz = 0;
      if (f.state !== 'block') f.stateTime = 0;
      f.state = 'block';
      f.yaw = this.cameraYaw;
      return;
    }

    if (moving) {
      f.vx = moveX * spec.stats.speed;
      f.vz = moveZ * spec.stats.speed;
      // Smoothly face movement or camera direction
      f.yaw = forward >= 0 ? Math.atan2(-moveZ, moveX) : this.cameraYaw;
      if (f.grounded) f.state = 'walk';
    } else {
      f.vx *= 0.72;
      f.vz *= 0.72;
      f.yaw = this.cameraYaw;
      if (f.grounded) f.state = 'idle';
    }
  }

  private tryExecuteAction(
    f: FighterState,
    act: NonNullable<FighterState['inputBuffer']>['type'],
    moveX: number,
    moveZ: number,
  ): boolean {
    const spec = FIGHTERS[f.fighterId];
    const inAttack = ATTACK_STATES.has(f.state);
    const canCancel = inAttack && f.stateTime >= f.stateDuration * 0.45 && f.state !== 'super';

    if (act === 'jump') {
      if (f.grounded && !inAttack) {
        f.vy = spec.stats.jumpVel;
        f.grounded = false;
        f.state = 'jump';
        f.stateTime = 0;
        f.noiseTimer = 0.6;
        return true;
      }
      return false;
    }

    if (act === 'dash') {
      if (f.dashCooldown > 0 || f.state === 'dash') return false;
      const dx = Math.hypot(moveX, moveZ) > 0.1 ? moveX : Math.cos(f.yaw);
      const dz = Math.hypot(moveX, moveZ) > 0.1 ? moveZ : -Math.sin(f.yaw);
      f.vx = dx * 21.0;
      f.vz = dz * 21.0;
      f.yaw = Math.atan2(-dz, dx);
      f.state = 'dash';
      f.stateTime = 0;
      f.stateDuration = 0.24;
      f.invulnTimer = 0.22;
      f.dashCooldown = 1.15;
      f.noiseTimer = 2.0;
      martialAudio.playDash();
      this.arena.spawnGhost(f, spec.palette.aura);
      return true;
    }

    if (inAttack && !canCancel) return false;

    // Soft aim-assist toward nearest enemy inside camera/crosshair cone for crisp 3D hits!
    const aimYaw = this.computeAttackYaw(f);
    f.yaw = aimYaw;

    if (act === 'super') {
      const crisis = f.hp <= f.maxHp * SUPER_CRISIS_RATIO && !f.superUsedThisRound;
      if (!crisis && f.gauge < f.maxGauge) return false;
      if (!crisis) f.gauge = 0;
      else f.superUsedThisRound = true;
      this.startAttackMove(f, 'super');
      f.invulnTimer = 0.78;
      f.noiseTimer = 5.0;
      this.phase = 'SUPER_FREEZE';
      this.phaseTimer = 0.85;
      this.superFlashTimer = 1.1;
      this.cutin = {
        fighterId: f.fighterId,
        title: spec.moves.superName,
        hanja: spec.moves.superHanja,
        slot: f.slot,
      };
      this.arena.spawnCharacterSuperVfx(
        f.fighterId,
        f.x,
        f.y,
        f.z,
        f.yaw,
        spec.palette.aura,
        spec.palette.weaponLight,
      );
      this.executeSuperMechanics(f);
      martialAudio.playSuperActivate();
      return true;
    }

    if (act === 'skillQ') {
      if (f.skillQCd > 0 || f.gauge < spec.moves.skillQ.gaugeCost) return false;
      f.gauge -= spec.moves.skillQ.gaugeCost;
      f.skillQCd = spec.moves.skillQ.cooldown;
      f.armorTimer = 0.35;
      f.noiseTimer = 3.0;
      this.startAttackMove(f, 'skillQ');
      martialAudio.playDash();
      this.arena.spawnGhost(f, spec.palette.aura);
      this.arena.spawnSkillVfx('Q', f.x, f.y, f.z, f.yaw, spec.palette.aura, spec.palette.weaponLight);
      return true;
    }

    if (act === 'skillF') {
      if (f.skillFCd > 0 || f.gauge < spec.moves.skillF.gaugeCost) return false;
      f.gauge -= spec.moves.skillF.gaugeCost;
      f.skillFCd = spec.moves.skillF.cooldown;
      f.noiseTimer = 3.5;
      this.startAttackMove(f, 'skillF');
      this.fireSignatureSkillF(f);
      this.arena.spawnSkillVfx('F', f.x, f.y, f.z, f.yaw, spec.palette.aura, spec.palette.weaponLight);
      martialAudio.playSpecial();
      return true;
    }

    if (act === 'skillC') {
      if (f.skillCCd > 0 || f.gauge < spec.moves.skillC.gaugeCost) return false;
      f.gauge -= spec.moves.skillC.gaugeCost;
      f.skillCCd = spec.moves.skillC.cooldown;
      f.noiseTimer = 3.5;
      this.startAttackMove(f, 'skillC');
      martialAudio.playAoE();
      this.arena.spawnHitBurst(f.x, f.y + 0.4, f.z, spec.palette.aura, 8, true);
      this.arena.spawnSkillVfx('C', f.x, f.y, f.z, f.yaw, spec.palette.aura, spec.palette.weaponLight);
      return true;
    }

    if (!f.grounded) {
      this.startAttackMove(f, 'airAttack');
      martialAudio.playSwing('kick');
      return true;
    }

    if (act === 'punch' || act === 'kick') {
      const nextStep = f.comboTimer > 0 && f.lastAttackKind === act ? ((f.comboStep + 1) % 3) : 0;
      f.lastAttackKind = act;
      f.comboStep = nextStep;
      const moveName = `${act}${nextStep + 1}` as keyof typeof MOVES;
      this.startAttackMove(f, moveName);
      this.triggerWeaponBasicExtra(f, act, nextStep);
      f.noiseTimer = 1.6;
      const wt = spec.weaponType;
      martialAudio.playSwing(
        act === 'punch'
          ? wt === 'katana' || wt === 'dualblade' || wt === 'greatsword' || nextStep === 2
            ? 'blade'
            : 'punch'
          : 'kick',
      );
      return true;
    }

    return false;
  }

  private getMoveData(f: FighterState, move: keyof typeof MOVES): MoveFrameData {
    const base = MOVES[move];
    const wt = FIGHTERS[f.fighterId].weaponType;
    if (move === 'skillF' || move === 'super') return base;
    if (wt === 'katana') {
      return {
        ...base,
        duration: base.duration * 0.9,
        activeEnd: Math.min(base.duration * 0.85, base.activeEnd),
        lungeSpeed: (base.lungeSpeed ?? 0) * 1.15,
        range: base.range + 0.35,
      };
    }
    if (wt === 'dualblade') {
      return {
        ...base,
        duration: base.duration * 0.78,
        activeStart: base.activeStart * 0.82,
        activeEnd: base.activeEnd * 0.82,
        damage: Math.round(base.damage * 0.94),
        range: Math.max(2.6, base.range - 0.15),
        lungeSpeed: (base.lungeSpeed ?? 0) * 1.2,
      };
    }
    if (wt === 'greatsword') {
      return {
        ...base,
        duration: base.duration * 1.22,
        activeStart: base.activeStart * 1.18,
        activeEnd: base.activeEnd * 1.15,
        damage: Math.round(base.damage * 1.28),
        range: base.range + 0.9,
        knockback: base.knockback * 1.25,
        hitstop: base.hitstop + 0.025,
        shake: base.shake * 1.3,
      };
    }
    if (wt === 'spear') {
      return {
        ...base,
        range: base.range + 1.35,
        arcCos: Math.min(0.9, base.arcCos + 0.12),
        lungeSpeed: (base.lungeSpeed ?? 0) * 1.1,
      };
    }
    if (wt === 'gauntlets') {
      return {
        ...base,
        range: Math.max(2.5, base.range - 0.15),
        damage: Math.round(base.damage * 1.12),
        knockbackY: move === 'punch3' || move === 'kick3' ? base.knockbackY + 2.6 : base.knockbackY,
        hitstop: base.hitstop + 0.015,
      };
    }
    if (wt === 'whip') {
      return {
        ...base,
        range: base.range + 2.05,
        arcCos: Math.max(-0.95, base.arcCos - 0.18),
      };
    }
    if (wt === 'twinaxes') {
      return {
        ...base,
        arcCos: Math.max(-0.95, base.arcCos - 0.2),
        damage: Math.round(base.damage * 1.14),
        knockback: base.knockback * 1.12,
      };
    }
    if (wt === 'fan') {
      return {
        ...base,
        duration: base.duration * 0.92,
        range: base.range + 0.55,
      };
    }
    if (wt === 'staff') {
      return {
        ...base,
        range: base.range + 0.75,
      };
    }
    if (wt === 'bow') {
      return {
        ...base,
        duration: base.duration * 0.88,
        range: Math.max(2.6, base.range - 0.2),
      };
    }
    return base;
  }

  private fireSignatureSkillF(f: FighterState): void {
    const wt = FIGHTERS[f.fighterId].weaponType;
    if (wt === 'bow') {
      [-0.14, 0, 0.14].forEach((ang) => {
        this.spawnProjectileCustom(f, ang, 1.2, 68, 'arrow', 0.95, 1.9);
      });
    } else if (wt === 'fan') {
      [-0.2, 0.2].forEach((ang) => {
        this.spawnProjectileCustom(f, ang, 1.05, 58, 'cyclone', 1.45, 2.0);
      });
    } else if (wt === 'staff') {
      [-0.15, 0.15].forEach((ang) => {
        this.spawnProjectileCustom(f, ang, 1.05, 68, 'orb', 1.15, 2.0);
      });
    } else if (wt === 'spear') {
      this.spawnProjectileCustom(f, 0, 1.38, 114, 'lotus', 1.15, 1.85);
    } else {
      this.spawnProjectile(f);
    }
  }

  private triggerWeaponBasicExtra(f: FighterState, act: 'punch' | 'kick', step: number): void {
    const wt = FIGHTERS[f.fighterId].weaponType;
    if (wt === 'bow' && act === 'punch') {
      // Archers fire crisp real arrows on basic right-click attacks
      this.spawnProjectileCustom(f, 0, step === 2 ? 1.32 : 1.12, step === 2 ? 78 : 54, 'arrow', 0.85, 1.75);
    } else if (wt === 'fan' && step === 2) {
      this.spawnProjectileCustom(f, 0, 0.95, 56, 'cyclone', 1.35, 1.4);
    } else if (wt === 'staff' && act === 'punch' && step === 2) {
      this.spawnProjectileCustom(f, 0, 1.0, 62, 'orb', 1.05, 1.5);
    }
  }

  private computeAttackYaw(f: FighterState): number {
    if (!f.isPlayer) {
      const tgt = this.getNearestEnemy(f);
      return tgt ? Math.atan2(-(tgt.z - f.z), tgt.x - f.x) : f.yaw;
    }
    // Generous soft aim-assist toward nearest enemy inside wide camera cone for easy crisp hits!
    const fx = Math.cos(this.cameraYaw);
    const fz = -Math.sin(this.cameraYaw);
    let best: FighterState | null = null;
    let bestDist = 28;
    for (const e of this.fighters) {
      if (e.team === f.team || !e.alive) continue;
      const dx = e.x - f.x;
      const dz = e.z - f.z;
      const dist = Math.hypot(dx, dz);
      if (dist > bestDist || dist < 0.01) continue;
      const dot = (dx / dist) * fx + (dz / dist) * fz;
      if (dot > 0.62 && this.hasLineOfSight(f.x, f.z, e.x, e.z)) {
        bestDist = dist;
        best = e;
      }
    }
    if (best) return Math.atan2(-(best.z - f.z), best.x - f.x);
    return this.cameraYaw;
  }

  private startAttackMove(f: FighterState, move: keyof typeof MOVES): void {
    const data = this.getMoveData(f, move);
    f.state = move;
    f.stateTime = 0;
    f.stateDuration = data.duration;
    f.hitTargetsCurrentMove = [];
    f.multiHitCounter = 0;
    f.blocking = false;
    if (data.lungeSpeed) {
      f.vx = Math.cos(f.yaw) * data.lungeSpeed;
      f.vz = -Math.sin(f.yaw) * data.lungeSpeed;
    }
  }

  private executeSuperMechanics(f: FighterState): void {
    const id = f.fighterId;
    const spec = FIGHTERS[id];
    if (id === 'gwangmyeong') {
      for (let i = 0; i < 8; i++) {
        this.spawnProjectileCustom(f, (i / 8) * Math.PI * 2, 1.15, 76, 'arrow', 1.1, 1.8);
      }
    } else if (id === 'myeongwol') {
      for (let i = 0; i < 6; i++) {
        this.spawnProjectileCustom(f, (i / 6) * Math.PI * 2, 0.95, 84, 'orb', 1.25, 2.0);
      }
    } else if (id === 'eunha') {
      for (let i = 0; i < 8; i++) {
        this.spawnProjectileCustom(f, (i / 8) * Math.PI * 2, 1.05, 78, 'bolt', 1.15, 1.9);
      }
    } else if (id === 'hyeokrin') {
      for (let i = 0; i < 6; i++) {
        this.spawnProjectileCustom(f, (i / 6) * Math.PI * 2, 0.9, 86, 'lotus', 1.2, 2.0);
      }
    } else if (id === 'cheongpung') {
      [-0.32, 0, 0.32].forEach((ang) => {
        this.spawnProjectileCustom(f, ang, 1.05, 74, 'cyclone', 1.65, 2.2);
      });
    } else if (id === 'jeokyeom' || id === 'nokrim') {
      [-0.42, -0.14, 0.14, 0.42].forEach((ang) => {
        this.spawnProjectileCustom(
          f,
          ang,
          1.12,
          72,
          id === 'jeokyeom' ? 'wave' : 'arrow',
          1.2,
          1.85,
        );
      });
    } else if (id === 'seolhwa' || id === 'yacha' || id === 'yeonu') {
      // High-speed dashing strike lunge with sleek minimal energy trail
      f.vx = Math.cos(f.yaw) * 24.0;
      f.vz = -Math.sin(f.yaw) * 24.0;
      this.arena.spawnSkillVfx('Q', f.x, f.y, f.z, f.yaw, spec.palette.aura, spec.palette.weaponLight);
      this.arena.spawnGhost(f, spec.palette.aura);
    } else {
      // Heavy armored shockwave slam (heugun, baekho, jinmu, pungryong, noeje)
      f.armorTimer = 1.1;
      this.arena.spawnSkillVfx('C', f.x, f.y, f.z, f.yaw, spec.palette.aura, spec.palette.weaponLight);
      this.arena.spawnHitBurst(f.x, f.y + 0.4, f.z, spec.palette.aura, 10, true);
    }
  }

  private spawnProjectile(f: FighterState): void {
    this.spawnProjectileCustom(f, 0, 1.0);
  }

  private spawnProjectileCustom(
    f: FighterState,
    yawOffset: number,
    spdMult: number,
    damageOverride?: number,
    kindOverride?: ProjectileState['kind'],
    radiusOverride?: number,
    maxLifeOverride?: number,
  ): void {
    const spec = FIGHTERS[f.fighterId];
    const kind = kindOverride ?? getProjectileKind(f.fighterId);
    const yaw = f.yaw + yawOffset;
    const baseSpd = kind === 'arrow' ? 28 : kind === 'bolt' ? 24 : kind === 'cyclone' ? 14 : 19;
    const spd = baseSpd * spdMult;
    this.projectiles.push({
      id: this.nextProjId++,
      ownerSlot: f.slot,
      ownerTeam: f.team,
      fighterId: f.fighterId,
      kind,
      x: f.x + Math.cos(yaw) * 1.4,
      y: f.y + 1.25,
      z: f.z - Math.sin(yaw) * 1.4,
      vx: Math.cos(yaw) * spd,
      vy: 0,
      vz: -Math.sin(yaw) * spd,
      yaw,
      life: 0,
      maxLife: maxLifeOverride ?? (kind === 'arrow' ? 1.8 : 2.1),
      radius: radiusOverride ?? (kind === 'cyclone' ? 1.55 : kind === 'tiger' ? 1.3 : 1.05),
      damage: damageOverride ?? (kind === 'cyclone' ? 62 : kind === 'arrow' ? 105 : 92),
      hitsLeft: kind === 'cyclone' ? 3 : 1,
      hitCooldowns: {},
      color: spec.palette.aura,
      accent: spec.palette.weaponLight,
    });
  }

  // Ground elevation beneath (x, z) including raised platforms and climbable cover crates!
  private getGroundHeight(x: number, z: number, currentY: number): number {
    let bestY = 0;
    for (const ob of this.mapSpec.obstacles) {
      if (!ob.climbable) continue;
      const top = (ob.y ?? 0) + ob.h;
      const hw = ob.w * 0.5 + FIGHTER_RADIUS * 0.35;
      const hd = ob.d * 0.5 + FIGHTER_RADIUS * 0.35;
      if (x >= ob.x - hw && x <= ob.x + hw && z >= ob.z - hd && z <= ob.z + hd) {
        if (currentY >= top - 0.85 && top > bestY) {
          bestY = top;
        }
      }
    }
    return bestY;
  }

  // Full 3D AABB obstacle collision & smooth wall sliding across the 128×128m map!
  private resolveObstacleCollision(f: FighterState): void {
    const hs = this.mapSpec.halfSize - 1.2;
    f.x = Math.max(-hs, Math.min(hs, f.x));
    f.z = Math.max(-hs, Math.min(hs, f.z));

    for (const ob of this.mapSpec.obstacles) {
      if (ob.kind === 'gate' || ob.kind === 'roof') continue; // walk under arched gates & inside pavilion roofs!
      const top = (ob.y ?? 0) + ob.h;
      if (f.y >= top - 0.45) continue; // standing cleanly ON TOP of platform/crate!

      const hw = ob.w * 0.5 + FIGHTER_RADIUS;
      const hd = ob.d * 0.5 + FIGHTER_RADIUS;
      const dx = f.x - ob.x;
      const dz = f.z - ob.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
        const penX = hw - Math.abs(dx);
        const penZ = hd - Math.abs(dz);
        if (penX < penZ) f.x += dx >= 0 ? penX : -penX;
        else f.z += dz >= 0 ? penZ : -penZ;
      }
    }
  }

  private hasLineOfSight(x1: number, z1: number, x2: number, z2: number): boolean {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.ceil(dist / 1.1));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      for (const ob of this.mapSpec.obstacles) {
        if (!ob.blocksSight) continue;
        if (
          px >= ob.x - ob.w * 0.5 &&
          px <= ob.x + ob.w * 0.5 &&
          pz >= ob.z - ob.d * 0.5 &&
          pz <= ob.z + ob.d * 0.5
        ) {
          return false;
        }
      }
    }
    return true;
  }

  private updateVisibilityAndRadar(dt: number): void {
    const p = this.fighters[0];
    if (!p) return;
    void dt;
    this.fighters.forEach((f) => {
      if (f.isPlayer || !f.alive) return;
      const dist = Math.hypot(f.x - p.x, f.z - p.z);
      const sees = dist <= SIGHT_RANGE && this.hasLineOfSight(p.x, p.z, f.x, f.z);
      const hears = f.noiseTimer > 0 && dist <= 42;
      if (sees || hears) {
        f.spottedTimer = Math.max(f.spottedTimer, sees ? 1.8 : 0.9);
      }
    });
    // Keep valid target lock if still alive
    if (p.targetSlot !== null) {
      const cur = this.fighters.find((x) => x.slot === p.targetSlot);
      if (!cur || !cur.alive) p.targetSlot = null;
    }
  }

  private updateFighterPhysics(f: FighterState, dt: number): void {
    if (f.state === 'dash' || f.state === 'skillQ') {
      this.ghostSpawnCooldown -= dt;
      if (this.ghostSpawnCooldown <= 0) {
        this.ghostSpawnCooldown = 0.08;
        this.arena.spawnGhost(f, FIGHTERS[f.fighterId].palette.aura);
      }
    }

    f.x += f.vx * dt;
    f.z += f.vz * dt;
    this.resolveObstacleCollision(f);

    const floorY = this.getGroundHeight(f.x, f.z, f.y);
    if (!f.grounded || f.y > floorY + 0.02) {
      f.vy -= GRAVITY * dt;
      f.y += f.vy * dt;
      if (f.y <= floorY) {
        f.y = floorY;
        f.vy = 0;
        f.grounded = true;
        if (f.state === 'jump' || f.state === 'airAttack') f.state = 'idle';
      } else {
        f.grounded = false;
      }
    } else {
      f.y = floorY;
      f.vy = 0;
    }

    if (ATTACK_STATES.has(f.state) || f.state === 'hit' || f.state === 'ko') {
      f.vx *= Math.pow(0.06, dt);
      f.vz *= Math.pow(0.06, dt);
    }
  }

  private resolveFighterOverlap(): void {
    for (let i = 0; i < this.fighters.length; i++) {
      const a = this.fighters[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.fighters.length; j++) {
        const b = this.fighters[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        const minD = 1.25;
        if (dist < minD && Math.abs(a.y - b.y) < 1.8) {
          const push = (minD - dist) * 0.5;
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          a.x -= nx * push;
          a.z -= nz * push;
          b.x += nx * push;
          b.z += nz * push;
        }
      }
    }
  }

  private getNearestEnemy(f: FighterState): FighterState | null {
    let best: FighterState | null = null;
    let bestD = Infinity;
    for (const e of this.fighters) {
      if (e.team === f.team || !e.alive) continue;
      const d = Math.hypot(e.x - f.x, e.z - f.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  private updateAI(ai: FighterState, dt: number): void {
    if (ai.hitstunTimer > 0 || ai.blockstunTimer > 0) return;
    const spec = FIGHTERS[ai.fighterId];
    const target = this.getNearestEnemy(ai);
    if (!target) return;

    // Unstuck patrol detection
    ai.aiStuckTimer += dt;
    if (ai.aiStuckTimer >= 0.7) {
      const moved = Math.hypot(ai.x - ai.aiLastX, ai.z - ai.aiLastZ);
      ai.aiLastX = ai.x;
      ai.aiLastZ = ai.z;
      ai.aiStuckTimer = 0;
      if (moved < 0.7 && !ATTACK_STATES.has(ai.state)) {
        ai.aiStrafeDir *= -1;
        ai.aiPatrolIndex = (ai.aiPatrolIndex + 1) % this.mapSpec.patrolPoints.length;
        if (ai.grounded) { ai.vy = spec.stats.jumpVel * 0.9; ai.grounded = false; }
      }
    }

    const dx = target.x - ai.x;
    const dz = target.z - ai.z;
    const dist = Math.hypot(dx, dz);
    const seesTarget = dist <= SIGHT_RANGE && this.hasLineOfSight(ai.x, ai.z, target.x, target.z);
    const hearsTarget = target.noiseTimer > 0 && dist <= 38;

    if (ATTACK_STATES.has(ai.state) || ai.state === 'dash') return;

    // If enemy NOT spotted/heard yet: actively roam Valorant map waypoints!
    if (!seesTarget && !hearsTarget) {
      const wp = this.mapSpec.patrolPoints[ai.aiPatrolIndex];
      const wx = wp[0] - ai.x;
      const wz = wp[1] - ai.z;
      const wd = Math.hypot(wx, wz);
      if (wd < 2.6) {
        ai.aiPatrolIndex = (ai.aiPatrolIndex + 1 + Math.floor(Math.random() * 2)) % this.mapSpec.patrolPoints.length;
      } else {
        const wy = Math.atan2(-wz, wx);
        ai.yaw = wy;
        ai.vx = Math.cos(wy) * spec.stats.speed * 0.88;
        ai.vz = -Math.sin(wy) * spec.stats.speed * 0.88;
        ai.state = 'walk';
      }
      return;
    }

    const toYaw = Math.atan2(-dz, dx);
    ai.yaw = toYaw;

    // AI tactical Rewind when low HP!
    if (
      ai.hp < ai.maxHp * 0.25 && ai.rewindsLeft > 0 &&
      this.rewindBuffer.length > 90 && Math.random() < 0.015 * ai.aiSkill
    ) {
      this.tryTriggerRewind(ai);
      return;
    }

    ai.aiTimer -= dt;
    if (ai.aiTimer <= 0) {
      ai.aiTimer = 0.28 + Math.random() * 0.42;
      const r = Math.random();
      if (dist > 11) ai.aiPlan = r < 0.68 ? 'engage' : 'flank';
      else if (dist > 4.2) ai.aiPlan = r < 0.46 ? 'engage' : r < 0.82 ? 'circle' : 'guard';
      else ai.aiPlan = r < 0.44 ? 'circle' : r < 0.68 ? 'guard' : 'retreat';
      if (r < 0.35) ai.aiStrafeDir *= -1;
    }

    ai.blocking = false;
    const spd = spec.stats.speed * (0.86 + ai.aiSkill * 0.14);
    if (ai.aiPlan === 'guard' && ai.grounded) {
      ai.blocking = true;
      ai.vx = 0;
      ai.vz = 0;
      if (ai.state !== 'block') ai.stateTime = 0;
      ai.state = 'block';
    } else if (ai.aiPlan === 'engage') {
      ai.vx = Math.cos(toYaw) * spd;
      ai.vz = -Math.sin(toYaw) * spd;
      if (ai.grounded) ai.state = 'walk';
    } else if (ai.aiPlan === 'flank' || ai.aiPlan === 'circle') {
      const side = toYaw + (Math.PI * 0.45) * ai.aiStrafeDir;
      ai.vx = Math.cos(side) * spd;
      ai.vz = -Math.sin(side) * spd;
      if (ai.grounded) ai.state = 'walk';
    } else {
      ai.vx = -Math.cos(toYaw) * spd * 0.78;
      ai.vz = Math.sin(toYaw) * spd * 0.78;
      if (ai.grounded) ai.state = 'walk';
    }

    // Combat actions only when actually seeing target — relaxed pace so game feels fun & accessible!
    if (!seesTarget) return;
    const isRanged = spec.weaponType === 'bow' || spec.weaponType === 'fan' || spec.weaponType === 'staff';
    if (isRanged && dist > 4.0 && dist <= 26 && Math.random() < 0.025 + ai.aiSkill * 0.03) {
      if (spec.weaponType === 'bow' && Math.random() < 0.55) {
        this.tryExecuteAction(ai, 'punch', 0, 0);
      } else if (ai.skillFCd <= 0) {
        this.tryExecuteAction(ai, 'skillF', 0, 0);
      }
    } else if (dist <= 3.9 && Math.random() < 0.032 + ai.aiSkill * 0.038) {
      const roll = Math.random();
      if (roll < 0.45) this.tryExecuteAction(ai, 'punch', 0, 0);
      else if (roll < 0.82) this.tryExecuteAction(ai, 'kick', 0, 0);
      else if (roll < 0.94 && ai.skillCCd <= 0) this.tryExecuteAction(ai, 'skillC', 0, 0);
      else if (ai.hp <= ai.maxHp * SUPER_CRISIS_RATIO || ai.gauge >= ai.maxGauge) {
        this.tryExecuteAction(ai, 'super', 0, 0);
      }
    } else if (dist > 4.2 && dist <= 26 && Math.random() < 0.015 + ai.aiSkill * 0.02) {
      if (ai.skillFCd <= 0) this.tryExecuteAction(ai, 'skillF', 0, 0);
      else if (ai.skillQCd <= 0 && dist < 13) this.tryExecuteAction(ai, 'skillQ', 0, 0);
    }
  }

  private checkMeleeHits(att: FighterState): void {
    const moveKey = att.state as keyof typeof MOVES;
    if (!MOVES[moveKey]) return;
    const data = this.getMoveData(att, moveKey);
    if (data.isProjectile) return;
    if (att.stateTime < data.activeStart || att.stateTime > data.activeEnd) return;

    if (data.multiHit) {
      const step = Math.floor(
        ((att.stateTime - data.activeStart) / (data.activeEnd - data.activeStart)) * data.multiHit,
      );
      if (step > att.multiHitCounter) {
        att.multiHitCounter = step;
        att.hitTargetsCurrentMove = [];
      }
    }

    const aimYaw = att.isPlayer ? this.cameraYaw : att.yaw;
    const fwdX = Math.cos(aimYaw);
    const fwdZ = -Math.sin(aimYaw);

    for (const def of this.fighters) {
      if (def.team === att.team || !def.alive || def.invulnTimer > 0) continue;
      if (att.hitTargetsCurrentMove.includes(def.slot)) continue;

      const dx = def.x - att.x;
      const dz = def.z - att.z;
      const dist = Math.hypot(dx, dz);
      const reachBonus = att.isPlayer ? 0.85 : 0;
      if (dist > data.range + FIGHTER_RADIUS + reachBonus) continue;
      // Torso-center height comparison for accurate vertical hitboxes
      if (Math.abs((def.y + 1.0) - (att.y + 1.0)) > data.hitHeight + (att.isPlayer ? 0.55 : 0)) continue;
      // Melee strikes cannot clip through solid walls/pillars
      if (!this.hasLineOfSight(att.x, att.z, def.x, def.z)) continue;
      if (dist > 0.1 && data.arcCos > -0.99) {
        const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
        const arcMin = att.isPlayer ? data.arcCos - 0.28 : data.arcCos;
        if (dot < arcMin) continue;
      }

      att.hitTargetsCurrentMove.push(def.slot);
      this.applyHit(att, def, data);
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const prevX = p.x;
      const prevZ = p.z;
      p.life += dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;

      // Swept wall/pillar collision prevents fast arrows/bolts from tunneling through thin cover
      let hitWall = false;
      const segLen = Math.hypot(p.x - prevX, p.z - prevZ);
      const wallSteps = Math.max(1, Math.ceil(segLen / 0.45));
      for (let s = 1; s <= wallSteps && !hitWall; s++) {
        const t = s / wallSteps;
        const sx = prevX + (p.x - prevX) * t;
        const sz = prevZ + (p.z - prevZ) * t;
        for (const ob of this.mapSpec.obstacles) {
          if (!ob.blocksProjectile) continue;
          if (
            p.y <= (ob.y ?? 0) + ob.h &&
            sx >= ob.x - ob.w * 0.5 &&
            sx <= ob.x + ob.w * 0.5 &&
            sz >= ob.z - ob.d * 0.5 &&
            sz <= ob.z + ob.d * 0.5
          ) {
            hitWall = true;
            this.arena.spawnHitBurst(sx, p.y, sz, p.color, 8, false);
            break;
          }
        }
      }

      if (hitWall || p.life >= p.maxLife || p.hitsLeft <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      Object.keys(p.hitCooldowns).forEach((k) => {
        const id = Number(k);
        p.hitCooldowns[id] -= dt;
        if (p.hitCooldowns[id] <= 0) delete p.hitCooldowns[id];
      });

      const owner = this.fighters.find((f) => f.slot === p.ownerSlot);
      for (const def of this.fighters) {
        if (def.team === p.ownerTeam || !def.alive || def.invulnTimer > 0) continue;
        if (p.hitCooldowns[def.slot]) continue;
        // Swept segment-to-circle hit detection prevents fast projectiles from tunneling past fighters
        const segDist = pointToSegmentDist(def.x, def.z, prevX, prevZ, p.x, p.z);
        if (segDist <= p.radius + FIGHTER_RADIUS + 0.15 && Math.abs(def.y + 1.0 - p.y) <= 2.1) {
          p.hitCooldowns[def.slot] = 0.28;
          p.hitsLeft -= 1;
          if (owner) {
            this.applyHit(owner, def, {
              ...MOVES.skillF,
              damage: p.damage,
              isProjectile: false,
            });
          }
          if (p.hitsLeft <= 0) break;
        }
      }
    }
  }

  private applyHit(att: FighterState, def: FighterState, data: MoveFrameData): void {
    const midX = (att.x + def.x) * 0.5;
    const midZ = (att.z + def.z) * 0.5;
    const hitY = def.y + 1.2;
    const dirX = Math.hypot(def.x - att.x, def.z - att.z) > 0.01
      ? (def.x - att.x) / Math.hypot(def.x - att.x, def.z - att.z)
      : Math.cos(att.yaw);
    const dirZ = Math.hypot(def.x - att.x, def.z - att.z) > 0.01
      ? (def.z - att.z) / Math.hypot(def.x - att.x, def.z - att.z)
      : -Math.sin(att.yaw);

    if (def.blocking && att.state !== 'super') {
      const perfect = def.stateTime < (def.isPlayer ? 0.28 : 0.14);
      if (perfect) {
        def.gauge = Math.min(def.maxGauge, def.gauge + 16);
        this.arena.spawnHitBurst(midX, hitY, midZ, '#ffe994', 12, false);
        martialAudio.playParry();
      } else {
        def.hp = Math.max(1, def.hp - (def.isPlayer ? Math.round(data.chipDamage * 0.5) : data.chipDamage));
        martialAudio.playBlock();
      }
      def.blockstunTimer = data.blockstun;
      def.vx = dirX * data.knockback * 0.45;
      def.vz = dirZ * data.knockback * 0.45;
      return;
    }

    if (def.armorTimer > 0 && att.state !== 'super') {
      def.hp = Math.max(1, def.hp - Math.round(data.damage * (def.isPlayer ? 0.3 : 0.5)));
      def.flashTimer = 0.08;
      this.arena.spawnHitBurst(midX, hitY, midZ, '#f2b84b', 8, false);
      return;
    }

    // Player-friendly damage tuning so fights feel rewarding and approachable
    const dmgScale = att.isPlayer ? 1.25 : def.isPlayer ? 0.68 : 1.0;
    const dealtDamage = Math.max(1, Math.round(data.damage * dmgScale));
    def.hp = Math.max(0, def.hp - dealtDamage);
    def.flashTimer = 0.11;
    def.spottedTimer = Math.max(def.spottedTimer, 2.5);
    att.spottedTimer = Math.max(att.spottedTimer, 2.5);
    def.hitstunTimer = data.hitstun;
    def.state = 'hit';
    def.stateTime = 0;
    def.vx = dirX * data.knockback;
    def.vz = dirZ * data.knockback;
    if (data.knockbackY > 0) {
      def.vy = data.knockbackY;
      def.grounded = false;
    }

    att.gauge = Math.min(att.maxGauge, att.gauge + (att.isPlayer ? Math.round(data.gaugeGain * 1.5) : data.gaugeGain));
    att.comboCount += 1;
    att.comboTimer = 2.0;
    att.totalHitsLanded += 1;
    att.maxComboMatch = Math.max(att.maxComboMatch, att.comboCount);
    if (att.isPlayer) this.hitMarkerTimer = 0.22;

    this.hitstopTimer = Math.max(this.hitstopTimer, data.hitstop);
    this.arena.triggerShake(data.shake, 0.14);
    if (data.damage >= 100) this.arena.triggerZoomPunch(1.1);
    this.arena.spawnHitBurst(
      midX, hitY, midZ, FIGHTERS[att.fighterId].palette.aura,
      data.damage >= 100 ? 8 : 5,
      Boolean(data.isAoE),
    );
    martialAudio.playHit(att.state === 'super' ? 'super' : data.damage >= 95 ? 'heavy' : 'light');

    if (def.hp <= 0) {
      def.alive = false;
      def.state = 'ko';
      def.stateTime = 0;
      att.kos += 1;
      martialAudio.playKO();
      if (this.mode === 'PRACTICE' && !def.isPlayer) {
        def.hp = def.maxHp;
        def.alive = true;
        def.state = 'idle';
      }
    }
  }

  private captureRewindSnapshot(): void {
    this.rewindBuffer.push({
      timer: this.roundTimer,
      fighters: this.fighters.map((f) => ({
        slot: f.slot, team: f.team, alive: f.alive,
        x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, yaw: f.yaw,
        hp: f.hp, gauge: f.gauge, state: f.state, stateTime: f.stateTime,
        stateDuration: f.stateDuration, animTime: f.animTime,
        hitstunTimer: f.hitstunTimer, blockstunTimer: f.blockstunTimer,
        invulnTimer: f.invulnTimer, armorTimer: f.armorTimer,
        dashCooldown: f.dashCooldown, skillQCd: f.skillQCd, skillFCd: f.skillFCd, skillCCd: f.skillCCd,
        comboCount: f.comboCount, comboTimer: f.comboTimer,
        superUsedThisRound: f.superUsedThisRound, blocking: f.blocking,
        grounded: f.grounded, comboStep: f.comboStep,
      })),
      projectiles: this.projectiles.map((p) => ({ ...p, hitCooldowns: { ...p.hitCooldowns } })),
    });
    if (this.rewindBuffer.length > MAX_REWIND_FRAMES) this.rewindBuffer.shift();
  }

  private tryTriggerRewind(caller: FighterState): void {
    if (caller.rewindsLeft <= 0 || this.rewindBuffer.length < 30) return;
    caller.rewindsLeft -= 1;
    caller.rewindsUsedMatch += 1;
    this.phase = 'REWINDING';
    this.rewindOriginList = [...this.rewindBuffer];
    this.rewindFrameCursor = this.rewindOriginList.length - 1;
    this.rewindProgress = 0;
    this.rewindReplayTimer = 0;
    this.bannerText = '시간 역행';
    this.bannerSub = '3초 전으로 전장을 되돌립니다';
    martialAudio.playRewind();
  }

  private updateRewindPlayback(dt: number): void {
    this.rewindReplayTimer += dt;
    const duration = 0.65;
    this.rewindProgress = Math.min(1, this.rewindReplayTimer / duration);
    const targetIdx = Math.max(0, Math.floor((1 - this.rewindProgress) * (this.rewindOriginList.length - 1)));
    this.rewindFrameCursor = targetIdx;
    const snap = this.rewindOriginList[targetIdx];
    if (snap) {
      this.roundTimer = snap.timer;
      snap.fighters.forEach((s) => {
        const f = this.fighters.find((x) => x.slot === s.slot);
        if (f) Object.assign(f, s);
      });
      this.projectiles = snap.projectiles.map((p) => ({ ...p, hitCooldowns: { ...p.hitCooldowns } }));
    }
    if (this.rewindProgress >= 1) {
      this.phase = 'FIGHT';
      this.bannerText = '';
      this.bannerSub = '';
      this.rewindBuffer = [];
      this.rewindOriginList = [];
      this.emitHud();
    }
  }

  private checkVictoryState(): void {
    if (this.mode === 'PRACTICE') return;
    const aliveTeams = new Set(this.fighters.filter((f) => f.alive).map((f) => f.team));
    if (aliveTeams.size <= 1) {
      const winner = this.fighters.find((f) => f.alive) ?? this.fighters[0];
      winner.state = 'victory';
      winner.roundsWon += 1;
      const neededRounds = 1;
      const player = this.fighters[0];
      const playerWon = winner.team === player.team;
      const opponentRoundsWon = Math.max(0, this.roundNumber - player.roundsWon);
      if (winner.roundsWon >= neededRounds || this.isBrawlMode()) {
        this.bannerText = playerWon ? '승리!' : '패배';
        this.bannerSub = `${winner.displayName} 최종 승리`;
        this.matchResult = {
          mode: this.mode,
          teamSize: this.teamSize,
          winnerSlot: winner.slot,
          playerWon,
          roundsWon: player.roundsWon,
          roundsLost: opponentRoundsWon,
          kos: player.kos,
          maxCombo: player.maxComboMatch,
          rewindsUsed: player.rewindsUsedMatch,
          hitsLanded: player.totalHitsLanded,
        };
      } else {
        this.bannerText = playerWon ? `제 ${this.roundNumber} 합 승리!` : `제 ${this.roundNumber} 합 패배`;
        this.bannerSub = `스코어 ${player.roundsWon} : ${opponentRoundsWon} · 다음 합 준비`;
      }
      this.phase = 'KO';
      this.phaseTimer = 1.9;
    }
  }

  private resolveTimeOver(): void {
    const alive = this.fighters.filter((f) => f.alive);
    alive.sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp);
    const winner = alive[0] ?? this.fighters[0];
    this.fighters.forEach((f) => { if (f.slot !== winner.slot && f.team !== winner.team) f.alive = false; });
    this.checkVictoryState();
  }

  private isBrawlMode(): boolean {
    return this.mode === 'BRAWL' || this.mode === 'BRAWL_1V3';
  }

  private getCurrentZoneLabel(x: number, z: number): string {
    let bestLabel = this.mapSpec.name;
    let bestDist = Infinity;
    for (const zDef of this.mapSpec.zones) {
      const d = Math.hypot(x - zDef.x, z - zDef.z);
      if (d <= zDef.r && d < bestDist) {
        bestDist = d;
        bestLabel = zDef.label;
      }
    }
    return bestLabel;
  }

  private emitHud(): void {
    const p = this.fighters[0];
    let targetDistance: number | null = null;
    let targetVisible = false;
    if (p && p.targetSlot !== null) {
      const tgt = this.fighters.find((x) => x.slot === p.targetSlot);
      if (tgt && tgt.alive) {
        targetDistance = Math.round(Math.hypot(tgt.x - p.x, tgt.z - p.z));
        targetVisible = tgt.spottedTimer > 0;
      }
    }
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      teamSize: this.teamSize,
      mapId: this.mapId,
      roundNumber: this.roundNumber,
      roundTimer: Math.ceil(this.roundTimer),
      bannerText: this.bannerText,
      bannerSub: this.bannerSub,
      fighters: this.fighters.map((f) => ({
        slot: f.slot,
        team: f.team,
        fighterId: f.fighterId,
        displayName: f.displayName,
        isPlayer: f.isPlayer,
        alive: f.alive,
        kos: f.kos,
        hp: Math.round(f.hp),
        displayHp: Math.round(f.displayHp),
        maxHp: f.maxHp,
        gauge: Math.round(f.gauge),
        maxGauge: f.maxGauge,
        comboCount: f.comboCount,
        roundsWon: f.roundsWon,
        rewindsLeft: f.rewindsLeft,
        superReady: f.gauge >= f.maxGauge || (f.hp <= f.maxHp * SUPER_CRISIS_RATIO && !f.superUsedThisRound),
        crisisActive: f.alive && f.hp <= f.maxHp * SUPER_CRISIS_RATIO && !f.superUsedThisRound,
        skillQCd: f.skillQCd,
        skillFCd: f.skillFCd,
        skillCCd: f.skillCCd,
        dashCd: f.dashCooldown,
        blocking: f.blocking,
        state: f.state,
        x: f.x,
        z: f.z,
        yaw: f.yaw,
        spotted: f.isPlayer || f.team === (p?.team ?? 0) || f.spottedTimer > 0,
      })),
      targetSlot: p?.targetSlot ?? null,
      targetDistance,
      targetVisible,
      currentZoneLabel: p ? this.getCurrentZoneLabel(p.x, p.z) : this.mapSpec.name,
      cameraYaw: this.cameraYaw,
      pointerLocked: this.pointerLocked,
      bufferSeconds: Math.min(3.0, this.rewindBuffer.length / 60),
      rewindProgress: this.rewindProgress,
      cutin: this.cutin,
      matchResult: this.matchResult,
      lastInputLabel: this.lastInputLabel,
      hitMarkerTimer: this.hitMarkerTimer,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.keydownHandler);
    window.removeEventListener('keyup', this.keyupHandler);
    window.removeEventListener('mousemove', this.mouseMoveHandler);
    document.removeEventListener('pointerlockchange', this.pointerLockHandler);
    const canvas = this.arena.renderer.domElement;
    canvas.removeEventListener('mousedown', this.mouseDownHandler);
    canvas.removeEventListener('contextmenu', this.contextMenuHandler);
    this.resizeObserver.disconnect();
    this.arena.dispose();
  }
}
