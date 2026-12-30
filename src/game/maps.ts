import { MapId, MapSpec } from './types';

// 3 wide 64×64m Valorant-style tactical wuxia maps with A Site / Mid Courtyard / B Site,
// flanking lanes, line-of-sight walls, climbable cover crates, elevated platforms, and scenic props!
const RAW_MAPS: Record<MapId, MapSpec> = {
  hwaryeon: {
    id: 'hwaryeon',
    name: '화련성',
    hanja: '花蓮城',
    subtitle: '노을빛 벚꽃 사찰 성채',
    desc: 'A 전각·중앙 연화정·B 회랑을 잇는 넓은 사찰 맵. 기둥과 석담을 끼고 우회 기습하기 좋습니다.',
    halfSize: 32,
    theme: {
      skyTop: '#242040',
      skyMid: '#684066',
      skyHorizon: '#f2b1a4',
      sunColor: '#ffe0ba',
      sunPos: [45, 34, -55],
      fogColor: '#b77985',
      fogDensity: 0.0085,
      hemiSky: '#f0cde8',
      hemiGround: '#3e2d40',
      keyColor: '#ffdfc0',
      keyIntensity: 2.35,
      rimColor: '#ff96be',
      floorBase: '#72656d',
      floorAlt: '#5e525b',
      wallMain: '#dfd2cc',
      wallTrim: '#91292d',
      roofColor: '#2d3752',
      pillarColor: '#91292d',
      accentColor: '#e8a84f',
      waterColor: '#364d6d',
      particleColor: '#ffc2d6',
      particleKind: 'petal',
    },
    zones: [
      { label: 'A 전각', x: -19, z: -12, r: 9.5, color: '#ff8fb1' },
      { label: '中 연화정', x: 0, z: 0, r: 9.0, color: '#f2b84b' },
      { label: 'B 회랑', x: 19, z: 10, r: 9.5, color: '#7be0d0' },
      { label: '남문 진입로', x: 0, z: 24, r: 7.0, color: '#c8b8d6' },
      { label: '북문 진입로', x: 0, z: -24, r: 7.0, color: '#c8b8d6' },
    ],
    obstacles: [
      // Outer perimeter compound walls (open arches visually framing cliffs beyond)
      { id: 'w_n_l', x: -17, z: -31.5, w: 28, d: 2, h: 5.5, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'w_n_r', x: 17, z: -31.5, w: 28, d: 2, h: 5.5, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'w_s_l', x: -17, z: 31.5, w: 28, d: 2, h: 5.5, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'w_s_r', x: 17, z: 31.5, w: 28, d: 2, h: 5.5, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'w_w', x: -31.5, z: 0, w: 2, d: 65, h: 5.5, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'w_e', x: 31.5, z: 0, w: 2, d: 65, h: 5.5, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // Center Mid Courtyard elevated dais & 4 ornate shrine pillars
      { id: 'mid_plat', x: 0, z: 0, w: 9.5, d: 9.5, h: 0.55, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: '中' },
      { id: 'mid_p1', x: -4.2, z: -4.2, w: 1.5, d: 1.5, h: 5.6, kind: 'pillar', blocksSight: true, blocksProjectile: true },
      { id: 'mid_p2', x: 4.2, z: -4.2, w: 1.5, d: 1.5, h: 5.6, kind: 'pillar', blocksSight: true, blocksProjectile: true },
      { id: 'mid_p3', x: -4.2, z: 4.2, w: 1.5, d: 1.5, h: 5.6, kind: 'pillar', blocksSight: true, blocksProjectile: true },
      { id: 'mid_p4', x: 4.2, z: 4.2, w: 1.5, d: 1.5, h: 5.6, kind: 'pillar', blocksSight: true, blocksProjectile: true },

      // Mid tactical low crates (peek & jump over!)
      { id: 'mid_c1', x: -1.6, z: 1.4, w: 2.2, d: 1.4, h: 1.25, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'mid_c2', x: 2.1, z: -1.6, w: 1.6, d: 2.1, h: 1.25, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },

      // Tactical Lane Dividers creating classic Valorant A-Long / Mid / B-Main corridors!
      { id: 'div_a1', x: -10.5, z: -12, w: 2.2, d: 14, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'div_a2', x: -10.5, z: 10.5, w: 2.2, d: 13, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'div_b1', x: 10.5, z: -10.5, w: 2.2, d: 13, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'div_b2', x: 10.5, z: 12, w: 2.2, d: 14, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // Cross walls creating flank pockets & corners to clear
      { id: 'cross_nw', x: -21, z: -21, w: 9, d: 2, h: 4.0, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'cross_se', x: 21, z: 21, w: 9, d: 2, h: 4.0, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'cross_ne', x: 21.5, z: -17, w: 8, d: 2.2, h: 3.8, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'cross_sw', x: -21.5, z: 17, w: 8, d: 2.2, h: 3.8, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // A Site Shrine Gate + cover crates
      { id: 'a_plat', x: -21, z: -12, w: 9, d: 8, h: 0.55, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: 'A' },
      { id: 'a_box1', x: -18, z: -9, w: 2.2, d: 2.2, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'a_box2', x: -24, z: -13.5, w: 2.0, d: 3.0, h: 2.1, kind: 'crate', blocksSight: true, blocksProjectile: true, climbable: true },
      { id: 'a_gate', x: -21, z: -2.2, w: 6.5, d: 1.3, h: 4.8, kind: 'gate', blocksSight: false, blocksProjectile: false },

      // B Site Pavilion + cover crates
      { id: 'b_plat', x: 21, z: 10, w: 9.5, d: 8.5, h: 0.55, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: 'B' },
      { id: 'b_box1', x: 18, z: 12.5, w: 2.4, d: 1.8, h: 1.45, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'b_box2', x: 23.5, z: 7.5, w: 2.2, d: 2.6, h: 2.15, kind: 'crate', blocksSight: true, blocksProjectile: true, climbable: true },
      { id: 'b_gate', x: 21, z: -0.5, w: 6.5, d: 1.3, h: 4.8, kind: 'gate', blocksSight: false, blocksProjectile: false },

      // South & North Spawn cover walls
      { id: 'sp_s', x: 0, z: 17.5, w: 6.5, d: 1.6, h: 1.6, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'sp_n', x: 0, z: -17.5, w: 6.5, d: 1.6, h: 1.6, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
    ],
    props: [
      { x: -16, z: -24, kind: 'tree', scale: 1.25 },
      { x: 16, z: -24, kind: 'tree', scale: 1.2 },
      { x: -24, z: 4, kind: 'tree', scale: 1.15 },
      { x: 24, z: -8, kind: 'tree', scale: 1.15 },
      { x: -16, z: 24, kind: 'tree', scale: 1.2 },
      { x: 16, z: 24, kind: 'tree', scale: 1.1 },
      { x: 0, z: -11, kind: 'tree', scale: 0.9 },
      { x: 0, z: 11, kind: 'tree', scale: 0.9 },
      { x: -7.5, z: -7.5, kind: 'lantern' },
      { x: 7.5, z: -7.5, kind: 'lantern' },
      { x: -7.5, z: 7.5, kind: 'lantern' },
      { x: 7.5, z: 7.5, kind: 'lantern' },
      { x: -14, z: -15, kind: 'lantern' },
      { x: 14, z: 14, kind: 'lantern' },
      { x: -28, z: -11, kind: 'banner' },
      { x: 28, z: 11, kind: 'banner' },
      { x: -10.5, z: 0, kind: 'brazier' },
      { x: 10.5, z: 0, kind: 'brazier' },
    ],
    spawns: [
      [0, 25, Math.PI / 2],
      [0, -25, -Math.PI / 2],
      [-5, 25, Math.PI / 2],
      [5, 25, Math.PI / 2],
      [-10, 25, Math.PI / 2],
      [-5, -25, -Math.PI / 2],
      [5, -25, -Math.PI / 2],
      [10, -25, -Math.PI / 2],
    ],
    patrolPoints: [
      [0, 0],
      [-20, -11],
      [20, 10],
      [0, 14],
      [0, -14],
      [-21, 9],
      [21, -10],
      [-15, 22],
      [15, -22],
    ],
  },

  cheongok: {
    id: 'cheongok',
    name: '청옥궁',
    hanja: '靑玉宮',
    subtitle: '설산 비취 대리석 정원',
    desc: '탁 트인 시야와 정교한 대리석 회랑, 죽림 우회로가 어우러진 청량한 고산 궁궐 맵.',
    halfSize: 32,
    theme: {
      skyTop: '#244b78',
      skyMid: '#5d93bd',
      skyHorizon: '#d7eef7',
      sunColor: '#f6fbff',
      sunPos: [-40, 48, -42],
      fogColor: '#bad6e6',
      fogDensity: 0.008,
      hemiSky: '#ddf2ff',
      hemiGround: '#546b75',
      keyColor: '#f4faff',
      keyIntensity: 2.5,
      rimColor: '#7be3d2',
      floorBase: '#d4dee3',
      floorAlt: '#afc0c9',
      wallMain: '#e8eff2',
      wallTrim: '#2d7f7c',
      roofColor: '#1e5b66',
      pillarColor: '#2d7f7c',
      accentColor: '#56d1bd',
      waterColor: '#3a7f91',
      particleColor: '#eef8ff',
      particleKind: 'snow',
    },
    zones: [
      { label: 'A 옥대', x: -20, z: 0, r: 9.5, color: '#5ce0cb' },
      { label: '中 비취연', x: 0, z: 0, r: 9.0, color: '#78b8ff' },
      { label: 'B 죽림문', x: 20, z: 0, r: 9.5, color: '#8de07a' },
      { label: '북쪽 설교', x: 0, z: -23, r: 7.5, color: '#c4e0f2' },
      { label: '남쪽 설교', x: 0, z: 23, r: 7.5, color: '#c4e0f2' },
    ],
    obstacles: [
      // Perimeter jade walls
      { id: 'cw_n', x: 0, z: -31.5, w: 64, d: 2, h: 4.8, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'cw_s', x: 0, z: 31.5, w: 64, d: 2, h: 4.8, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'cw_w', x: -31.5, z: 0, w: 2, d: 64, h: 4.8, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'cw_e', x: 31.5, z: 0, w: 2, d: 64, h: 4.8, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // Twin symmetrical jade bridges flanking a central statue obelisk
      { id: 'c_plat', x: 0, z: 0, w: 12, d: 12, h: 0.6, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: '中' },
      { id: 'c_statue', x: 0, z: 0, w: 2.6, d: 2.6, h: 5.2, kind: 'statue', blocksSight: true, blocksProjectile: true },

      // Diagonal-feel flanking corridor walls
      { id: 'c_wl1', x: -11, z: -16, w: 9, d: 2, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'c_wr1', x: 11, z: -16, w: 9, d: 2, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'c_wl2', x: -11, z: 16, w: 9, d: 2, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'c_wr2', x: 11, z: 16, w: 9, d: 2, h: 4.4, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // Mid flank pillars for long-range peeking
      { id: 'c_p1', x: -12, z: -6, w: 1.8, d: 1.8, h: 5.4, kind: 'pillar', blocksSight: true, blocksProjectile: true },
      { id: 'c_p2', x: -12, z: 6, w: 1.8, d: 1.8, h: 5.4, kind: 'pillar', blocksSight: true, blocksProjectile: true },
      { id: 'c_p3', x: 12, z: -6, w: 1.8, d: 1.8, h: 5.4, kind: 'pillar', blocksSight: true, blocksProjectile: true },
      { id: 'c_p4', x: 12, z: 6, w: 1.8, d: 1.8, h: 5.4, kind: 'pillar', blocksSight: true, blocksProjectile: true },

      // A Site West Jade Altar
      { id: 'ca_plat', x: -22, z: 0, w: 8.5, d: 11, h: 0.65, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: 'A' },
      { id: 'ca_b1', x: -21, z: -4, w: 2.2, d: 2.2, h: 1.45, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'ca_b2', x: -21, z: 4, w: 2.2, d: 2.2, h: 2.0, kind: 'crate', blocksSight: true, blocksProjectile: true, climbable: true },
      { id: 'ca_g', x: -19, z: -12, w: 6, d: 1.4, h: 4.8, kind: 'gate', blocksSight: false, blocksProjectile: false },

      // B Site East Bamboo Terrace
      { id: 'cb_plat', x: 22, z: 0, w: 8.5, d: 11, h: 0.65, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: 'B' },
      { id: 'cb_b1', x: 21, z: 4, w: 2.2, d: 2.2, h: 1.45, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'cb_b2', x: 21, z: -4, w: 2.2, d: 2.2, h: 2.0, kind: 'crate', blocksSight: true, blocksProjectile: true, climbable: true },
      { id: 'cb_g', x: 19, z: 12, w: 6, d: 1.4, h: 4.8, kind: 'gate', blocksSight: false, blocksProjectile: false },

      // Low sightline cover blocks
      { id: 'cb_m1', x: -5, z: -10, w: 3.0, d: 1.5, h: 1.25, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'cb_m2', x: 5, z: 10, w: 3.0, d: 1.5, h: 1.25, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'cb_m3', x: -5, z: 22, w: 2.6, d: 2.2, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'cb_m4', x: 5, z: -22, w: 2.6, d: 2.2, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
    ],
    props: [
      { x: -24, z: -22, kind: 'bamboo', scale: 1.3 },
      { x: -26, z: -18, kind: 'bamboo', scale: 1.1 },
      { x: 24, z: -22, kind: 'bamboo', scale: 1.25 },
      { x: 26, z: -17, kind: 'bamboo', scale: 1.1 },
      { x: -24, z: 22, kind: 'bamboo', scale: 1.2 },
      { x: 24, z: 22, kind: 'bamboo', scale: 1.3 },
      { x: 26, z: 15, kind: 'bamboo', scale: 1.15 },
      { x: -26, z: 14, kind: 'bamboo', scale: 1.1 },
      { x: -7, z: -7, kind: 'lantern' },
      { x: 7, z: -7, kind: 'lantern' },
      { x: -7, z: 7, kind: 'lantern' },
      { x: 7, z: 7, kind: 'lantern' },
      { x: -20, z: -18, kind: 'lantern' },
      { x: 20, z: 18, kind: 'lantern' },
      { x: -16, z: 0, kind: 'brazier' },
      { x: 16, z: 0, kind: 'brazier' },
    ],
    spawns: [
      [0, 26, Math.PI / 2],
      [0, -26, -Math.PI / 2],
      [-5, 26, Math.PI / 2],
      [5, 26, Math.PI / 2],
      [-10, 26, Math.PI / 2],
      [-5, -26, -Math.PI / 2],
      [5, -26, -Math.PI / 2],
      [10, -26, -Math.PI / 2],
    ],
    patrolPoints: [
      [0, 4],
      [-20, 0],
      [20, 0],
      [-10, -11],
      [10, 11],
      [0, 19],
      [0, -19],
      [-20, -18],
      [20, 18],
    ],
  },

  yeomro: {
    id: 'yeomro',
    name: '염로성',
    hanja: '炎爐城',
    subtitle: '적월 화산 철갑 성채',
    desc: '붉은 보름달 아래 흑요석 성벽과 용광로 화로가 타오르는 난전 특화 전장.',
    halfSize: 32,
    theme: {
      skyTop: '#18101c',
      skyMid: '#4c1e2a',
      skyHorizon: '#c94f3a',
      sunColor: '#ff905c',
      sunPos: [30, 30, -56],
      fogColor: '#4a2125',
      fogDensity: 0.01,
      hemiSky: '#c7685b',
      hemiGround: '#24161a',
      keyColor: '#ffc296',
      keyIntensity: 2.3,
      rimColor: '#ff5f3b',
      floorBase: '#3f383e',
      floorAlt: '#2e292e',
      wallMain: '#2d262b',
      wallTrim: '#c4462c',
      roofColor: '#1f191f',
      pillarColor: '#5c2624',
      accentColor: '#ff7d3b',
      waterColor: '#b33822',
      particleColor: '#ff9c4a',
      particleKind: 'ember',
    },
    zones: [
      { label: 'A 화로대', x: -18, z: 12, r: 9.5, color: '#ff6f42' },
      { label: '中 적월당', x: 0, z: 0, r: 9.5, color: '#f2b84b' },
      { label: 'B 철문', x: 18, z: -12, r: 9.5, color: '#ff4a6e' },
      { label: '남쪽 망루', x: 0, z: 24, r: 7.0, color: '#e6986a' },
      { label: '북쪽 망루', x: 0, z: -24, r: 7.0, color: '#e6986a' },
    ],
    obstacles: [
      { id: 'yw_n', x: 0, z: -31.5, w: 64, d: 2, h: 6.0, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'yw_s', x: 0, z: 31.5, w: 64, d: 2, h: 6.0, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'yw_w', x: -31.5, z: 0, w: 2, d: 64, h: 6.0, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'yw_e', x: 31.5, z: 0, w: 2, d: 64, h: 6.0, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // Center furnace ring & 2 heavy blast shields
      { id: 'ym_plat', x: 0, z: 0, w: 11, d: 11, h: 0.6, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: '中' },
      { id: 'ym_w1', x: -4.8, z: 0, w: 1.6, d: 5.5, h: 3.6, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'ym_w2', x: 4.8, z: 0, w: 1.6, d: 5.5, h: 3.6, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // Strong close-quarters choke pillars & foundry bunkers
      { id: 'yb_1', x: -12, z: -12, w: 6, d: 6, h: 4.6, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'yb_2', x: 12, z: 12, w: 6, d: 6, h: 4.6, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'yb_3', x: -13, z: 2, w: 2.2, d: 6.5, h: 3.8, kind: 'wall', blocksSight: true, blocksProjectile: true },
      { id: 'yb_4', x: 13, z: -2, w: 2.2, d: 6.5, h: 3.8, kind: 'wall', blocksSight: true, blocksProjectile: true },

      // A Site Foundry Platform
      { id: 'ya_plat', x: -20, z: 14, w: 9, d: 9, h: 0.65, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: 'A' },
      { id: 'ya_c1', x: -18, z: 11, w: 2.4, d: 2.0, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'ya_c2', x: -23, z: 16, w: 2.5, d: 2.5, h: 2.2, kind: 'crate', blocksSight: true, blocksProjectile: true, climbable: true },

      // B Site Iron Gate Platform
      { id: 'yb_plat', x: 20, z: -14, w: 9, d: 9, h: 0.65, kind: 'platform', blocksSight: false, blocksProjectile: false, climbable: true, label: 'B' },
      { id: 'yb_c1', x: 18, z: -11, w: 2.4, d: 2.0, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'yb_c2', x: 23, z: -16, w: 2.5, d: 2.5, h: 2.2, kind: 'crate', blocksSight: true, blocksProjectile: true, climbable: true },

      // Gates & tactical cover boxes
      { id: 'yg_1', x: 0, z: -16, w: 7.5, d: 1.5, h: 5.0, kind: 'gate', blocksSight: false, blocksProjectile: false },
      { id: 'yg_2', x: 0, z: 16, w: 7.5, d: 1.5, h: 5.0, kind: 'gate', blocksSight: false, blocksProjectile: false },
      { id: 'yc_s', x: -4.5, z: 22, w: 2.5, d: 2.0, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'yc_n', x: 4.5, z: -22, w: 2.5, d: 2.0, h: 1.5, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'yc_w', x: -22, z: -16, w: 2.6, d: 2.6, h: 1.8, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      { id: 'yc_e', x: 22, z: 16, w: 2.6, d: 2.6, h: 1.8, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
    ],
    props: [
      { x: -16, z: 24, kind: 'brazier', scale: 1.25 },
      { x: 16, z: -24, kind: 'brazier', scale: 1.25 },
      { x: -6, z: -6, kind: 'brazier' },
      { x: 6, z: -6, kind: 'brazier' },
      { x: -6, z: 6, kind: 'brazier' },
      { x: 6, z: 6, kind: 'brazier' },
      { x: -26, z: -6, kind: 'brazier' },
      { x: 26, z: 6, kind: 'brazier' },
      { x: -20, z: 5, kind: 'banner' },
      { x: 20, z: -5, kind: 'banner' },
      { x: -26, z: -24, kind: 'rock', scale: 1.6 },
      { x: 26, z: 24, kind: 'rock', scale: 1.6 },
      { x: -9, z: 25, kind: 'lantern' },
      { x: 9, z: -25, kind: 'lantern' },
    ],
    spawns: [
      [0, 26, Math.PI / 2],
      [0, -26, -Math.PI / 2],
      [-5, 26, Math.PI / 2],
      [5, 26, Math.PI / 2],
      [-10, 26, Math.PI / 2],
      [-5, -26, -Math.PI / 2],
      [5, -26, -Math.PI / 2],
      [10, -26, -Math.PI / 2],
    ],
    patrolPoints: [
      [0, 0],
      [-19, 13],
      [19, -13],
      [0, 14],
      [0, -14],
      [-22, -11],
      [22, 11],
      [14, -22],
      [-14, 22],
    ],
  },
};

// Builds a real enterable interior building/pavilion with wide walk-through doorways on chosen sides
// and a non-colliding overhanging glazed roof overhead (kind: 'roof')!
function buildEnterableHall(params: {
  id: string;
  cx: number;
  cz: number;
  w: number;
  d: number;
  h: number;
  doorW: number;
  wallT?: number;
  doors: Array<'n' | 's' | 'e' | 'w'>;
  includePlatform?: boolean;
  label?: string;
}): MapSpec['obstacles'] {
  const { id, cx, cz, w, d, h, doorW, doors, includePlatform, label } = params;
  const t = params.wallT ?? 1.4;
  const obs: MapSpec['obstacles'] = [];
  const hasDoor = (side: 'n' | 's' | 'e' | 'w') => doors.includes(side);

  if (includePlatform) {
    obs.push({
      id: `${id}_floor`,
      x: cx,
      z: cz,
      w: w - t * 0.4,
      d: d - t * 0.4,
      h: 0.28,
      kind: 'platform',
      blocksSight: false,
      blocksProjectile: false,
      climbable: true,
      label,
    });
  }

  // North & South walls
  const addNS = (side: 'n' | 's', zPos: number) => {
    if (!hasDoor(side)) {
      obs.push({ id: `${id}_${side}`, x: cx, z: zPos, w, d: t, h, kind: 'wall', blocksSight: true, blocksProjectile: true });
    } else {
      const segW = Math.max(2.2, (w - doorW) * 0.5);
      const offset = (doorW + segW) * 0.5;
      obs.push(
        { id: `${id}_${side}1`, x: cx - offset, z: zPos, w: segW, d: t, h, kind: 'wall', blocksSight: true, blocksProjectile: true },
        { id: `${id}_${side}2`, x: cx + offset, z: zPos, w: segW, d: t, h, kind: 'wall', blocksSight: true, blocksProjectile: true },
      );
    }
  };

  // West & East walls
  const addEW = (side: 'w' | 'e', xPos: number) => {
    if (!hasDoor(side)) {
      obs.push({ id: `${id}_${side}`, x: xPos, z: cz, w: t, d: d - t * 1.4, h, kind: 'wall', blocksSight: true, blocksProjectile: true });
    } else {
      const segD = Math.max(2.2, (d - doorW) * 0.5);
      const offset = (doorW + segD) * 0.5;
      obs.push(
        { id: `${id}_${side}1`, x: xPos, z: cz - offset, w: t, d: segD, h, kind: 'wall', blocksSight: true, blocksProjectile: true },
        { id: `${id}_${side}2`, x: xPos, z: cz + offset, w: t, d: segD, h, kind: 'wall', blocksSight: true, blocksProjectile: true },
      );
    }
  };

  addNS('n', cz - d * 0.5);
  addNS('s', cz + d * 0.5);
  addEW('w', cx - w * 0.5);
  addEW('e', cx + w * 0.5);

  // Overhead walk-under pavilion roof with lantern inside!
  obs.push({
    id: `${id}_roof`,
    x: cx,
    z: cz,
    w: w + 2.4,
    d: d + 2.4,
    h,
    y: h,
    kind: 'roof',
    blocksSight: false,
    blocksProjectile: false,
    climbable: false,
    label,
  });

  return obs;
}

function getEnterableHalls(mapId: MapId): { obstacles: MapSpec['obstacles']; props: MapSpec['props'] } {
  if (mapId === 'hwaryeon') {
    return {
      obstacles: [
        // Center grand open-air Lotus Pavilion (walk right inside from any side!)
        ...buildEnterableHall({
          id: 'hw_mid_hall', cx: 0, cz: 0, w: 18, d: 18, h: 6.8, doorW: 10.5,
          doors: ['n', 's', 'e', 'w'],
        }),
        // West A Shrine Hall (enterable room with wide doors on N, E, S)
        ...buildEnterableHall({
          id: 'hw_a_hall', cx: -41, cz: -22, w: 17, d: 16, h: 5.8, doorW: 6.2,
          doors: ['n', 'e', 's'], includePlatform: true, label: 'A',
        }),
        // East B Covered Gallery Hall (enterable flanking house with doors on N, W, S)
        ...buildEnterableHall({
          id: 'hw_b_hall', cx: 41, cz: 20, w: 17, d: 16, h: 5.8, doorW: 6.2,
          doors: ['n', 'w', 's'], includePlatform: true, label: 'B',
        }),
        // Small interior tactical cover crate inside A & B rooms
        { id: 'hw_a_in', x: -42.5, z: -22, w: 2.2, d: 2.2, h: 1.4, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
        { id: 'hw_b_in', x: 42.5, z: 20, w: 2.2, d: 2.2, h: 1.4, kind: 'crate', blocksSight: false, blocksProjectile: true, climbable: true },
      ],
      props: [
        { x: -41, z: -22, y: 0.28, kind: 'brazier', scale: 0.85 },
        { x: 41, z: 20, y: 0.28, kind: 'brazier', scale: 0.85 },
      ],
    };
  }
  if (mapId === 'cheongok') {
    return {
      obstacles: [
        // Central Jade Pavilion sheltering the obelisk
        ...buildEnterableHall({
          id: 'cg_mid_hall', cx: 0, cz: 0, w: 20, d: 20, h: 7.0, doorW: 11.5,
          doors: ['n', 's', 'e', 'w'],
        }),
        // West A Jade Sanctuary (enterable room with wide doors on N, E, S)
        ...buildEnterableHall({
          id: 'cg_a_hall', cx: -43, cz: 0, w: 17, d: 18, h: 5.8, doorW: 6.4,
          doors: ['n', 'e', 's'], includePlatform: true, label: 'A',
        }),
        // East B Bamboo Tea-House (enterable room with wide doors on N, W, S)
        ...buildEnterableHall({
          id: 'cg_b_hall', cx: 43, cz: 0, w: 17, d: 18, h: 5.8, doorW: 6.4,
          doors: ['n', 'w', 's'], includePlatform: true, label: 'B',
        }),
      ],
      props: [
        { x: -46, z: -5, y: 0.28, kind: 'brazier', scale: 0.8 },
        { x: 46, z: 5, y: 0.28, kind: 'brazier', scale: 0.8 },
      ],
    };
  }
  return {
    obstacles: [
      // Central Obsidian Forge Hall (imposing interior fighting hall!)
      ...buildEnterableHall({
        id: 'ym_mid_hall', cx: 0, cz: 0, w: 20, d: 18, h: 6.8, doorW: 8.5,
        doors: ['n', 's', 'e', 'w'],
      }),
      // West A Furnace Room (wide enterable bunker)
      ...buildEnterableHall({
        id: 'ym_a_hall', cx: -40, cz: 26, w: 17, d: 16, h: 5.8, doorW: 6.2,
        doors: ['n', 'e', 's'], includePlatform: true, label: 'A',
      }),
      // East B Iron Guardhouse (wide enterable bunker)
      ...buildEnterableHall({
        id: 'ym_b_hall', cx: 40, cz: -26, w: 17, d: 16, h: 5.8, doorW: 6.2,
        doors: ['n', 'w', 's'], includePlatform: true, label: 'B',
      }),
    ],
    props: [
      { x: -42, z: 26, y: 0.28, kind: 'brazier', scale: 0.9 },
      { x: 42, z: -26, y: 0.28, kind: 'brazier', scale: 0.9 },
    ],
  };
}

function expandToLargeMap(raw: MapSpec): MapSpec {
  const S = 2.0;
  const halls = getEnterableHalls(raw.id);
  // Skip original tiny site platform/boxes that now sit inside our full enterable halls
  const skipPrefixes = ['a_plat', 'b_plat', 'a_box', 'b_box', 'ca_plat', 'cb_plat', 'ca_b', 'cb_b', 'ya_plat', 'yb_plat', 'ya_c', 'yb_c'];
  const scaledObstacles = raw.obstacles
    .filter((ob) => !skipPrefixes.some((p) => ob.id.startsWith(p)))
    .map((ob) => {
      const compact = ob.kind === 'pillar' || ob.kind === 'crate' || ob.kind === 'statue';
      const isFlat = ob.kind === 'platform';
      const scaleW = compact ? 1.25 : S;
      const scaleD = compact ? 1.25 : S;
      const newH = ob.kind === 'crate'
        ? Math.min(2.1, ob.h)
        : isFlat
          ? ob.h
          : ob.h * 1.22;
      return {
        ...ob,
        x: ob.x * S,
        z: ob.z * S,
        w: ob.w * scaleW,
        d: ob.d * scaleD,
        h: newH,
      };
    });

  return {
    ...raw,
    halfSize: 64,
    theme: {
      ...raw.theme,
      fogDensity: raw.theme.fogDensity * 0.48,
    },
    zones: raw.zones.map((z) => ({
      ...z,
      x: z.x * S,
      z: z.z * S,
      r: z.r * 1.65,
    })),
    obstacles: [...scaledObstacles, ...halls.obstacles],
    props: [
      ...raw.props.map((pr) => ({
        ...pr,
        x: pr.x * S,
        z: pr.z * S,
        scale: (pr.scale ?? 1) * 1.26,
      })),
      ...halls.props,
    ],
    // 10 spacious obstacle-free spawn points (5 South + 5 North) for 1vs1~5vs5!
    spawns: [
      [0, 54, Math.PI / 2],
      [0, -54, -Math.PI / 2],
      [-8, 54, Math.PI / 2],
      [8, 54, Math.PI / 2],
      [-16, 54, Math.PI / 2],
      [16, 54, Math.PI / 2],
      [-8, -54, -Math.PI / 2],
      [8, -54, -Math.PI / 2],
      [-16, -54, -Math.PI / 2],
      [16, -54, -Math.PI / 2],
    ],
    patrolPoints: [
      ...raw.patrolPoints.map(([px, pz]) => [px * S, pz * S] as [number, number]),
      // Add enterable hall interior centers so AI actively fights inside buildings too!
      ...(raw.id === 'hwaryeon'
        ? ([[-41, -22], [41, 20], [0, 0]] as Array<[number, number]>)
        : raw.id === 'cheongok'
          ? ([[-43, 0], [43, 0], [0, 0]] as Array<[number, number]>)
          : ([[-40, 26], [40, -26], [0, 0]] as Array<[number, number]>)),
    ],
  };
}

export const MAPS: Record<MapId, MapSpec> = {
  hwaryeon: expandToLargeMap(RAW_MAPS.hwaryeon),
  cheongok: expandToLargeMap(RAW_MAPS.cheongok),
  yeomro: expandToLargeMap(RAW_MAPS.yeomro),
};

export const MAP_LIST: MapSpec[] = [MAPS.hwaryeon, MAPS.cheongok, MAPS.yeomro];
