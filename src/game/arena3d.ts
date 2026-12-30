import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Fighter3DRig } from './fighter3d';
import { MAPS } from './maps';
import {
  createBannerTexture,
  createBarkTexture,
  createCrateTexture,
  createFloorPbrMaps,
  createGlazedRoofMaps,
  createLanternTexture,
  createParticleTexture,
  createSiteDecalTexture,
  createSkyDomeTexture,
  createWallPbrMaps,
  createWaterTexture,
} from './pixelTextures';
import { FIGHTERS } from './fighters';
import { FighterState, MapId, MapSpec, ProjectileState, WeaponType } from './types';

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rotSpeed: number;
}

interface ShockRing {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  growSpeed: number;
}

interface GhostOrb {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

interface CustomVfx {
  group: THREE.Group;
  life: number;
  maxLife: number;
  disposables: Array<{ dispose: () => void }>;
  update: (t: number, dt: number, g: THREE.Group) => void;
}

interface AmbientParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  phase: number;
}

// High-quality 3D Tactical Arena Engine supporting 3 distinct 64×64m Valorant-style wuxia maps!
export class SakuraArena3D {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.PerspectiveCamera;
  public readonly isSoftwareGl: boolean;

  private readonly mapGroup = new THREE.Group();
  private mapDisposables: Array<{ dispose: () => void }> = [];
  private readonly permanentDisposables: Array<{ dispose: () => void }> = [];
  private readonly rigs = new Map<number, Fighter3DRig>();
  private readonly rigKeys = new Map<number, string>();

  private currentMapId: MapId | null = null;
  private currentMapSpec: MapSpec = MAPS.hwaryeon;
  private petalMesh: THREE.InstancedMesh | null = null;
  private particles: AmbientParticle[] = [];
  private swayingLanterns: THREE.Object3D[] = [];
  private flameCones: THREE.Mesh[] = [];
  private waterTex: THREE.CanvasTexture | null = null;

  private readonly sparks: SparkParticle[] = [];
  private readonly shockRings: ShockRing[] = [];
  private readonly ghosts: GhostOrb[] = [];
  private readonly customVfx: CustomVfx[] = [];
  private readonly projectileMeshes = new Map<number, THREE.Group>();

  private readonly dummy = new THREE.Object3D();
  private readonly sparkGeo: THREE.OctahedronGeometry;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly ghostGeo: THREE.CapsuleGeometry;

  private shakeTime = 0;
  private shakeIntensity = 0;
  private cameraZoomTarget = 0;
  private cameraZoom = 0;
  private elapsed = 0;

  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;

  // First-person 2-hand viewmodel attached to the camera (strictly left & right arms — zero 3rd limb!)
  private readonly fpvRoot = new THREE.Group();
  private readonly fpvRightArm = new THREE.Group();
  private readonly fpvLeftArm = new THREE.Group();
  private fpvFighterId: string | null = null;
  private fpvDisposables: Array<{ dispose: () => void }> = [];

  constructor(container: HTMLElement) {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(320, container.clientWidth);
    const h = Math.max(240, container.clientHeight);
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#b77985', 0.0085);
    this.scene.fog = this.fog;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.permanentDisposables.push(envTex);
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(92, w / h, 0.08, 440);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, 14, 58);
    this.fpvRoot.add(this.fpvRightArm, this.fpvLeftArm);
    this.fpvRoot.scale.setScalar(0.84);
    this.camera.add(this.fpvRoot);
    this.fpvRoot.visible = false;

    this.hemiLight = new THREE.HemisphereLight('#f4ddf0', '#443248', 1.38);
    this.keyLight = new THREE.DirectionalLight('#ffe4c4', 2.6);
    this.keyLight.position.set(44, 60, 38);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.set(2048, 2048);
      this.keyLight.shadow.camera.left = -78;
      this.keyLight.shadow.camera.right = 78;
      this.keyLight.shadow.camera.top = 78;
      this.keyLight.shadow.camera.bottom = -78;
      this.keyLight.shadow.camera.near = 2;
      this.keyLight.shadow.camera.far = 200;
      this.keyLight.shadow.bias = -0.0004;
      this.keyLight.shadow.normalBias = 0.035;
    }
    this.rimLight = new THREE.DirectionalLight('#ffaccb', 1.0);
    this.rimLight.position.set(-42, 30, -48);
    this.scene.add(this.hemiLight, this.keyLight, this.rimLight, this.mapGroup, this.camera);

    this.sparkGeo = new THREE.OctahedronGeometry(0.14, 0);
    this.ringGeo = new THREE.RingGeometry(0.55, 0.95, 32);
    this.ghostGeo = new THREE.CapsuleGeometry(0.36, 0.95, 6, 12);
    this.ghostGeo.translate(0, 0.85, 0);
    this.permanentDisposables.push(this.sparkGeo, this.ringGeo, this.ghostGeo);

    this.loadMap('hwaryeon');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public loadMap(mapId: MapId): void {
    if (this.currentMapId === mapId) return;
    this.currentMapId = mapId;
    const spec = MAPS[mapId];
    this.currentMapSpec = spec;
    const th = spec.theme;

    // Dispose old map cleanly
    while (this.mapGroup.children.length > 0) {
      this.mapGroup.remove(this.mapGroup.children[0]);
    }
    this.mapDisposables.forEach((d) => d.dispose());
    this.mapDisposables = [];
    this.swayingLanterns = [];
    this.flameCones = [];
    this.particles = [];
    this.petalMesh = null;
    this.waterTex = null;

    // Update sky/fog/lighting atmosphere
    this.scene.background = new THREE.Color(th.skyMid);
    this.fog.color.set(th.fogColor);
    this.fog.density = th.fogDensity;
    this.hemiLight.color.set(th.hemiSky);
    this.hemiLight.groundColor.set(th.hemiGround);
    this.keyLight.color.set(th.keyColor);
    this.keyLight.intensity = th.keyIntensity;
    this.rimLight.color.set(th.rimColor);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.mapDisposables.push(d);
      return d;
    };

    // === 1. 360° HIGH-RES PAINTED SKY DOME ===
    const skyTex = track(createSkyDomeTexture(th.skyTop, th.skyMid, th.skyHorizon, th.sunColor));
    const skyGeo = track(new THREE.SphereGeometry(300, 48, 28));
    const skyMat = track(new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }));
    this.mapGroup.add(new THREE.Mesh(skyGeo, skyMat));

    // === 2. GRAND DISTANT LANDSCAPE (LAYERED MOUNTAINS + SHIMMERING WATER/LAVA MOAT) ===
    const waterTex = track(createWaterTexture(th.waterColor, maxAniso));
    this.waterTex = waterTex;
    const waterGeo = track(new THREE.CircleGeometry(285, 48));
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = track(new THREE.MeshStandardMaterial({
      map: waterTex, roughness: 0.24, metalness: 0.42,
    }));
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.position.y = -2.6;
    this.mapGroup.add(water);

    const peakCount = 26;
    const peakGeo = track(new THREE.ConeGeometry(34, 58, 12));
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * Math.PI * 2;
      const dist = 148 + (i % 3) * 24;
      const pMat = track(new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? th.floorAlt : th.wallMain,
        roughness: 0.9,
        metalness: 0.04,
      }));
      const peak = new THREE.Mesh(peakGeo, pMat);
      peak.scale.set(0.95 + (i % 3) * 0.35, 0.72 + (i % 4) * 0.3, 0.9 + (i % 2) * 0.3);
      peak.position.set(Math.cos(a) * dist, 15 + (i % 3) * 6, Math.sin(a) * dist);
      peak.rotation.y = a;
      this.mapGroup.add(peak);
    }

    // === 3. HIGH-RES 512px PBR STONE FLOOR DECK ===
    const floorMaps = createFloorPbrMaps(th.floorBase, th.floorAlt, th.accentColor, 28, maxAniso);
    track(floorMaps.map);
    track(floorMaps.bumpMap);
    const floorMat = track(new THREE.MeshStandardMaterial({
      map: floorMaps.map,
      bumpMap: floorMaps.bumpMap,
      bumpScale: 0.16,
      roughness: 0.76,
      metalness: 0.08,
    }));
    const floorSize = spec.halfSize * 2 + 8;
    const floorGeo = track(new THREE.BoxGeometry(floorSize, 2.6, floorSize));
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -1.3;
    floorMesh.receiveShadow = true;
    this.mapGroup.add(floorMesh);

    // Subtle stone outer trim
    const trimMat = track(new THREE.MeshStandardMaterial({ color: th.wallTrim, roughness: 0.5, metalness: 0.22 }));
    const goldMat = track(new THREE.MeshStandardMaterial({ color: th.accentColor, roughness: 0.25, metalness: 0.86 }));
    const pillarMat = track(new THREE.MeshStandardMaterial({ color: th.pillarColor, roughness: 0.45, metalness: 0.14 }));
    const barkTex = track(createBarkTexture(maxAniso));
    const barkMat = track(new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.9, metalness: 0.02 }));
    const wallMaps = createWallPbrMaps(th.wallMain, th.wallTrim, maxAniso);
    track(wallMaps.map);
    track(wallMaps.bumpMap);
    const wallMat = track(new THREE.MeshStandardMaterial({
      map: wallMaps.map,
      bumpMap: wallMaps.bumpMap,
      bumpScale: 0.12,
      roughness: 0.78,
      metalness: 0.06,
    }));
    const roofMaps = createGlazedRoofMaps(th.roofColor, maxAniso);
    track(roofMaps.map);
    track(roofMaps.bumpMap);
    const roofMat = track(new THREE.MeshStandardMaterial({
      map: roofMaps.map,
      bumpMap: roofMaps.bumpMap,
      bumpScale: 0.16,
      roughness: 0.52,
      metalness: 0.24,
    }));
    const crateTex = track(createCrateTexture(
      spec.id === 'cheongok' ? '#6c8791' : spec.id === 'yeomro' ? '#4a3531' : '#7a523c',
      th.accentColor,
      maxAniso,
    ));
    const crateMat = track(new THREE.MeshStandardMaterial({
      map: crateTex, roughness: 0.7, metalness: 0.14,
    }));
    const lanternTex = track(createLanternTexture(spec.id === 'cheongok' ? '#baf7eb' : '#ffe09c'));
    const lanternMat = track(new THREE.MeshBasicMaterial({ map: lanternTex }));

    // === 4. BUILD ALL TACTICAL OBSTACLES (MULTI-PART COMPOSITE ARCHITECTURE!) ===
    const lanternBodyGeo = track(new THREE.CylinderGeometry(0.28, 0.24, 0.65, 8));
    const lanternCordGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 4));
    const flameGeo = track(new THREE.ConeGeometry(0.32, 0.9, 6));

    spec.obstacles.forEach((ob) => {
      const baseY = ob.y ?? 0;
      if (ob.kind === 'wall') {
        const g = track(new THREE.BoxGeometry(ob.w, ob.h, ob.d));
        const mesh = new THREE.Mesh(g, wallMat);
        mesh.position.set(ob.x, baseY + ob.h * 0.5, ob.z);
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = true;
        this.mapGroup.add(mesh);

        // Layered overhanging glazed roof cap for rich Eastern silhouette!
        const capG = track(new THREE.BoxGeometry(ob.w + 0.75, 0.45, ob.d + 0.75));
        const cap = new THREE.Mesh(capG, roofMat);
        cap.position.set(ob.x, baseY + ob.h + 0.22, ob.z);
        cap.castShadow = !this.isSoftwareGl;
        this.mapGroup.add(cap);

        const ridgeG = track(new THREE.BoxGeometry(ob.w + 0.85, 0.16, 0.24));
        const ridge = new THREE.Mesh(ridgeG, goldMat);
        ridge.position.set(ob.x, baseY + ob.h + 0.5, ob.z);
        this.mapGroup.add(ridge);
      } else if (ob.kind === 'pillar') {
        const plinthG = track(new THREE.BoxGeometry(ob.w + 0.4, 0.45, ob.d + 0.4));
        const plinth = new THREE.Mesh(plinthG, floorMat);
        plinth.position.set(ob.x, baseY + 0.22, ob.z);
        const shaftG = track(new THREE.CylinderGeometry(ob.w * 0.42, ob.w * 0.48, ob.h - 0.8, 10));
        const shaft = new THREE.Mesh(shaftG, pillarMat);
        shaft.position.set(ob.x, baseY + ob.h * 0.5, ob.z);
        shaft.castShadow = !this.isSoftwareGl;
        const capG = track(new THREE.BoxGeometry(ob.w + 0.5, 0.42, ob.d + 0.5));
        const cap = new THREE.Mesh(capG, goldMat);
        cap.position.set(ob.x, baseY + ob.h - 0.18, ob.z);
        this.mapGroup.add(plinth, shaft, cap);
      } else if (ob.kind === 'crate') {
        const g = track(new THREE.BoxGeometry(ob.w, ob.h, ob.d));
        const mesh = new THREE.Mesh(g, crateMat);
        mesh.position.set(ob.x, baseY + ob.h * 0.5, ob.z);
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = true;
        this.mapGroup.add(mesh);
      } else if (ob.kind === 'platform') {
        const g = track(new THREE.BoxGeometry(ob.w, ob.h, ob.d));
        const mesh = new THREE.Mesh(g, floorMat);
        mesh.position.set(ob.x, baseY + ob.h * 0.5, ob.z);
        mesh.receiveShadow = true;
        this.mapGroup.add(mesh);
        const rimG = track(new THREE.BoxGeometry(ob.w + 0.2, 0.14, ob.d + 0.2));
        const rim = new THREE.Mesh(rimG, trimMat);
        rim.position.set(ob.x, baseY + ob.h - 0.08, ob.z);
        this.mapGroup.add(rim);

        if (ob.label) {
          const decTex = track(createSiteDecalTexture(ob.label, th.accentColor));
          const decG = track(new THREE.PlaneGeometry(Math.min(ob.w, ob.d) * 0.72, Math.min(ob.w, ob.d) * 0.72));
          decG.rotateX(-Math.PI / 2);
          const decM = track(new THREE.MeshBasicMaterial({
            map: decTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
          }));
          const dec = new THREE.Mesh(decG, decM);
          dec.position.set(ob.x, baseY + ob.h + 0.03, ob.z);
          this.mapGroup.add(dec);
        }
      } else if (ob.kind === 'statue') {
        const baseG = track(new THREE.BoxGeometry(ob.w + 0.5, 1.0, ob.d + 0.5));
        const b = new THREE.Mesh(baseG, trimMat);
        b.position.set(ob.x, 0.5, ob.z);
        const colG = track(new THREE.CylinderGeometry(ob.w * 0.34, ob.w * 0.44, ob.h - 1.5, 6));
        const c = new THREE.Mesh(colG, wallMat);
        c.position.set(ob.x, 1.0 + (ob.h - 1.5) * 0.5, ob.z);
        c.castShadow = !this.isSoftwareGl;
        const orbG = track(new THREE.OctahedronGeometry(0.95, 0));
        const orbM = track(new THREE.MeshStandardMaterial({
          color: th.accentColor, emissive: th.accentColor, emissiveIntensity: 0.45, roughness: 0.2, metalness: 0.85,
        }));
        const orb = new THREE.Mesh(orbG, orbM);
        orb.position.set(ob.x, ob.h + 0.35, ob.z);
        this.mapGroup.add(b, c, orb);
      } else if (ob.kind === 'gate') {
        const pG = track(new THREE.CylinderGeometry(0.32, 0.38, ob.h, 8));
        const span = Math.max(ob.w, ob.d) * 0.42;
        const alongX = ob.w >= ob.d;
        const p1 = new THREE.Mesh(pG, pillarMat);
        const p2 = new THREE.Mesh(pG, pillarMat);
        p1.position.set(ob.x + (alongX ? -span : 0), ob.h * 0.5, ob.z + (alongX ? 0 : -span));
        p2.position.set(ob.x + (alongX ? span : 0), ob.h * 0.5, ob.z + (alongX ? 0 : span));
        const bG = track(new THREE.BoxGeometry(alongX ? ob.w + 1.4 : 1.5, 0.55, alongX ? 1.5 : ob.d + 1.4));
        const beam = new THREE.Mesh(bG, roofMat);
        beam.position.set(ob.x, ob.h + 0.15, ob.z);
        const gG = track(new THREE.BoxGeometry(alongX ? ob.w + 1.6 : 0.4, 0.2, alongX ? 0.4 : ob.d + 1.6));
        const gCap = new THREE.Mesh(gG, goldMat);
        gCap.position.set(ob.x, ob.h + 0.52, ob.z);
        this.mapGroup.add(p1, p2, beam, gCap);
      } else if (ob.kind === 'roof') {
        // Walk-under Eastern pavilion/hall interior roof with soffit beams, pitched glazed eaves & hanging lantern!
        const ry = ob.y ?? ob.h;
        const eavesG = track(new THREE.BoxGeometry(ob.w, 0.48, ob.d));
        const eaves = new THREE.Mesh(eavesG, roofMat);
        eaves.position.set(ob.x, ry + 0.24, ob.z);
        eaves.castShadow = !this.isSoftwareGl;
        eaves.receiveShadow = true;

        const soffitG = track(new THREE.BoxGeometry(ob.w - 1.2, 0.16, ob.d - 1.2));
        const soffit = new THREE.Mesh(soffitG, pillarMat);
        soffit.position.set(ob.x, ry - 0.04, ob.z);

        const tier2G = track(new THREE.BoxGeometry(ob.w * 0.74, 0.85, ob.d * 0.74));
        const tier2 = new THREE.Mesh(tier2G, roofMat);
        tier2.position.set(ob.x, ry + 0.88, ob.z);
        tier2.castShadow = !this.isSoftwareGl;

        const ridgeG = track(new THREE.BoxGeometry(ob.w * 0.76, 0.26, 0.55));
        const ridge = new THREE.Mesh(ridgeG, goldMat);
        ridge.position.set(ob.x, ry + 1.42, ob.z);

        // Soft glowing interior lantern suspended cleanly above player heads
        const pivot = new THREE.Group();
        pivot.position.set(ob.x, ry - 0.12, ob.z);
        const cord = new THREE.Mesh(lanternCordGeo, barkMat);
        cord.position.y = -0.35;
        const lBody = new THREE.Mesh(lanternBodyGeo, lanternMat);
        lBody.scale.setScalar(1.35);
        lBody.position.y = -0.95;
        pivot.add(cord, lBody);
        this.swayingLanterns.push(pivot);

        // Warm interior ceiling beam cross-accents
        const b1 = new THREE.Mesh(track(new THREE.BoxGeometry(ob.w - 1.8, 0.28, 0.36)), trimMat);
        b1.position.set(ob.x, ry - 0.12, ob.z);
        const b2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.28, ob.d - 1.8)), trimMat);
        b2.position.set(ob.x, ry - 0.12, ob.z);

        this.mapGroup.add(eaves, soffit, tier2, ridge, b1, b2, pivot);
      }
    });

    // === 5. SMOOTH ORGANIC 3D TREES, BAMBOO, BRAZIERS, LANTERNS & BANNERS ===
    const canopyGeo = track(new THREE.SphereGeometry(1.75, 16, 14));
    const canopyMatBase = spec.id === 'hwaryeon'
      ? ['#ffb4cd', '#ff92b6', '#ffdce9']
      : ['#5fbf82', '#429e68', '#8ad9a4'];

    spec.props.forEach((pr, idx) => {
      const s = pr.scale ?? 1;
      const py = pr.y ?? 0;
      if (pr.kind === 'tree') {
        const tree = new THREE.Group();
        tree.position.set(pr.x, py, pr.z);
        tree.scale.setScalar(s);
        const trunkG = track(new THREE.CylinderGeometry(0.28, 0.56, 4.4, 14));
        const trunk = new THREE.Mesh(trunkG, barkMat);
        trunk.position.y = 2.1;
        trunk.castShadow = !this.isSoftwareGl;
        tree.add(trunk);
        const offsets = [
          [0, 4.9, 0, 1.38], [-1.35, 4.3, 0.65, 1.02], [1.35, 4.4, -0.55, 1.08],
          [0.42, 5.9, 0.42, 0.96], [-0.52, 5.3, -0.95, 0.88], [0.8, 3.9, 1.1, 0.82],
        ];
        offsets.forEach(([ox, oy, oz, os], oi) => {
          const cMat = track(new THREE.MeshStandardMaterial({
            color: canopyMatBase[(idx + oi) % canopyMatBase.length],
            roughness: 0.78,
            metalness: 0.02,
          }));
          const puff = new THREE.Mesh(canopyGeo, cMat);
          puff.position.set(ox, oy, oz);
          puff.scale.set(os * 1.08, os * 0.82, os * 1.08);
          puff.castShadow = !this.isSoftwareGl;
          tree.add(puff);
        });
        this.mapGroup.add(tree);
      } else if (pr.kind === 'bamboo') {
        const grp = new THREE.Group();
        grp.position.set(pr.x, py, pr.z);
        grp.scale.setScalar(s);
        const bMat = track(new THREE.MeshStandardMaterial({ color: '#458f5b', roughness: 0.5, metalness: 0.08 }));
        const lMat = track(new THREE.MeshStandardMaterial({ color: '#6cc782', roughness: 0.72 }));
        for (let i = 0; i < 5; i++) {
          const ox = Math.cos(i * 1.3) * 0.85;
          const oz = Math.sin(i * 1.3) * 0.85;
          const h = 4.8 + (i % 2) * 2.4;
          const stG = track(new THREE.CylinderGeometry(0.11, 0.14, h, 10));
          const st = new THREE.Mesh(stG, bMat);
          st.position.set(ox, h * 0.5, oz);
          const lf = new THREE.Mesh(canopyGeo, lMat);
          lf.scale.set(0.58, 0.34, 0.58);
          lf.position.set(ox, h + 0.25, oz);
          grp.add(st, lf);
        }
        this.mapGroup.add(grp);
      } else if (pr.kind === 'lantern') {
        const postG = track(new THREE.CylinderGeometry(0.1, 0.13, 3.6, 6));
        const post = new THREE.Mesh(postG, pillarMat);
        post.position.set(pr.x, py + 1.8, pr.z);
        const armG = track(new THREE.BoxGeometry(0.9, 0.12, 0.12));
        const arm = new THREE.Mesh(armG, pillarMat);
        arm.position.set(pr.x + 0.35, py + 3.45, pr.z);
        const pivot = new THREE.Group();
        pivot.position.set(pr.x + 0.7, py + 3.4, pr.z);
        const cord = new THREE.Mesh(lanternCordGeo, barkMat);
        cord.position.y = -0.3;
        const body = new THREE.Mesh(lanternBodyGeo, lanternMat);
        body.position.y = -0.82;
        pivot.add(cord, body);
        this.swayingLanterns.push(pivot);
        this.mapGroup.add(post, arm, pivot);
      } else if (pr.kind === 'brazier') {
        const bGroup = new THREE.Group();
        bGroup.position.set(pr.x, py, pr.z);
        bGroup.scale.setScalar(s);
        const standG = track(new THREE.CylinderGeometry(0.65, 0.85, 0.75, 8));
        const stand = new THREE.Mesh(standG, trimMat);
        stand.position.y = 0.38;
        const bowlG = track(new THREE.CylinderGeometry(0.88, 0.45, 0.45, 8));
        const bowl = new THREE.Mesh(bowlG, goldMat);
        bowl.position.y = 0.92;
        const fMat = track(new THREE.MeshBasicMaterial({
          color: spec.id === 'cheongok' ? '#63f0dc' : '#ff8c3a',
        }));
        const flame = new THREE.Mesh(flameGeo, fMat);
        flame.position.y = 1.48;
        this.flameCones.push(flame);
        bGroup.add(stand, bowl, flame);
        this.mapGroup.add(bGroup);
      } else if (pr.kind === 'banner') {
        const poleG = track(new THREE.CylinderGeometry(0.08, 0.1, 5.2, 6));
        const pole = new THREE.Mesh(poleG, pillarMat);
        pole.position.set(pr.x, 2.6, pr.z);
        const banTex = track(createBannerTexture(
          spec.id === 'yeomro' ? '炎爐' : spec.id === 'cheongok' ? '靑玉' : '花影',
          th.wallTrim,
          th.accentColor,
        ));
        const banG = track(new THREE.PlaneGeometry(1.1, 2.8));
        const banM = track(new THREE.MeshBasicMaterial({ map: banTex, side: THREE.DoubleSide }));
        const ban = new THREE.Mesh(banG, banM);
        ban.position.set(pr.x + 0.65, 3.6, pr.z);
        this.mapGroup.add(pole, ban);
      } else if (pr.kind === 'rock') {
        const rG = track(new THREE.DodecahedronGeometry(1.3 * s, 0));
        const rM = track(new THREE.MeshStandardMaterial({ color: th.floorAlt, roughness: 0.92, flatShading: true }));
        const r = new THREE.Mesh(rG, rM);
        r.position.set(pr.x, 0.55 * s, pr.z);
        this.mapGroup.add(r);
      }
    });

    // === 6. THEMATIC INSTANCED PARTICLES (PETALS / SNOW / EMBERS) ===
    const count = 360;
    const pTex = track(createParticleTexture(th.particleKind, th.particleColor));
    const pGeo = track(new THREE.PlaneGeometry(0.32, 0.28));
    const pMat = track(new THREE.MeshBasicMaterial({
      map: pTex, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide,
    }));
    const inst = new THREE.InstancedMesh(pGeo, pMat, count);
    inst.frustumCulled = false;
    this.petalMesh = inst;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: (Math.random() - 0.5) * 124,
        y: Math.random() * 20,
        z: (Math.random() - 0.5) * 124,
        vx: (Math.random() - 0.5) * 1.5,
        vy: th.particleKind === 'ember' ? 1.2 + Math.random() * 1.8 : -0.85 - Math.random() * 0.95,
        vz: (Math.random() - 0.5) * 1.3,
        rx: Math.random() * Math.PI,
        ry: Math.random() * Math.PI,
        rz: Math.random() * Math.PI,
        scale: 0.72 + Math.random() * 0.95,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.mapGroup.add(inst);
  }

  public triggerShake(intensity: number, duration = 0.15): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public triggerZoomPunch(amount: number): void {
    this.cameraZoomTarget = Math.min(2.2, Math.max(this.cameraZoomTarget, amount));
  }

  public spawnHitBurst(
    x: number,
    y: number,
    z: number,
    color: string,
    count = 6,
    horizontalRing = false,
  ): void {
    const capped = Math.min(10, Math.max(3, count));
    for (let i = 0; i < capped; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? '#ffffff' : color });
      const mesh = new THREE.Mesh(this.sparkGeo, mat);
      const a = Math.random() * Math.PI * 2;
      const spd = 2.6 + Math.random() * 5.2;
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(0.45 + Math.random() * 0.55);
      this.scene.add(mesh);
      this.sparks.push({
        mesh,
        vx: Math.cos(a) * spd,
        vy: 1.0 + Math.random() * 3.2,
        vz: Math.sin(a) * spd,
        life: 0,
        maxLife: 0.18 + Math.random() * 0.12,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
    const rMat = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false,
    });
    const rMesh = new THREE.Mesh(this.ringGeo, rMat);
    rMesh.position.set(x, horizontalRing ? Math.max(0.12, y * 0.25) : y, z);
    if (horizontalRing) rMesh.rotation.x = -Math.PI / 2;
    else rMesh.lookAt(this.camera.position);
    rMesh.scale.setScalar(0.35);
    this.scene.add(rMesh);
    this.shockRings.push({
      mesh: rMesh,
      life: 0,
      maxLife: horizontalRing ? 0.3 : 0.2,
      growSpeed: horizontalRing ? 9.5 : 5.2,
    });
  }

  public spawnGhost(f: FighterState, colorHex: string): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex, transparent: true, opacity: 0.28, depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ghostGeo, mat);
    mesh.position.set(f.x, f.y, f.z);
    this.scene.add(mesh);
    this.ghosts.push({ mesh, life: 0, maxLife: 0.24 });
  }

  public spawnSkillVfx(
    skill: 'Q' | 'F' | 'C',
    x: number,
    y: number,
    z: number,
    yaw: number,
    color: string,
    accent: string,
  ): void {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw - Math.PI / 2;
    const disp: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(d: T): T => { disp.push(d); return d; };
    const mkGlow = (col: string, op = 0.5) => track(new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));

    const mainMat = mkGlow(color, 0.48);
    const accMat = mkGlow(accent, 0.52);

    if (skill === 'Q') {
      // Sleek minimal forward ring pulse
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.95, 0.08, 8, 24)), accMat);
      ring.position.set(0, 1.2, 0.2);
      group.add(ring);
      this.scene.add(group);
      this.customVfx.push({
        group, life: 0, maxLife: 0.26, disposables: disp,
        update: (t) => {
          ring.scale.setScalar(0.65 + t * 1.15);
          ring.position.z = 0.2 + t * 1.8;
          accMat.opacity = (1 - t) * 0.52;
        },
      });
    } else if (skill === 'F') {
      // Crisp single cast flash sphere
      const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.45, 14, 12)), accMat);
      orb.position.set(0, 1.32, -1.1);
      group.add(orb);
      this.scene.add(group);
      this.customVfx.push({
        group, life: 0, maxLife: 0.22, disposables: disp,
        update: (t) => {
          orb.scale.setScalar(0.55 + t * 1.35);
          accMat.opacity = (1 - t) * 0.55;
        },
      });
    } else {
      // Clean translucent shockwave dome + ground rim ring (zero clutter!)
      const dome = new THREE.Mesh(track(new THREE.SphereGeometry(2.0, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2)), mainMat);
      const rim = new THREE.Mesh(track(new THREE.TorusGeometry(2.2, 0.1, 8, 28)), accMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.15;
      group.add(dome, rim);
      this.scene.add(group);
      this.customVfx.push({
        group, life: 0, maxLife: 0.42, disposables: disp,
        update: (t) => {
          dome.scale.setScalar(0.55 + t * 1.85);
          rim.scale.setScalar(0.55 + t * 2.1);
          mainMat.opacity = (1 - t) * 0.36;
          accMat.opacity = (1 - t) * 0.58;
        },
      });
    }
  }

  public spawnCharacterSuperVfx(
    fighterId: FighterState['fighterId'],
    x: number,
    y: number,
    z: number,
    yaw: number,
    color: string,
    accent: string,
  ): void {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = yaw - Math.PI / 2;
    const disp: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(d: T): T => {
      disp.push(d);
      return d;
    };
    const mkBasic = (col: string, op = 0.58) => track(new THREE.MeshBasicMaterial({
      color: col, transparent: true, opacity: op, side: THREE.DoubleSide, depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const mainMat = mkBasic(color, 0.56);
    const accentMat = mkBasic(accent, 0.52);
    const whiteMat = mkBasic('#ffffff', 0.46);

    let maxLife = 0.95;
    let update = (t: number, _dt: number, _g: THREE.Group) => {
      const op = Math.max(0, 1 - t);
      mainMat.opacity = op * 0.55;
      accentMat.opacity = op * 0.5;
      whiteMat.opacity = op * 0.44;
    };

    switch (fighterId) {
      case 'seolhwa': {
        // Sakura Blade Tornado: 3 spiraling katana tiers + blooming ring
        const rings: THREE.Mesh[] = [];
        for (let i = 0; i < 4; i++) {
          const r = track(new THREE.TorusGeometry(1.4 + i * 0.95, 0.14, 10, 32));
          const m = new THREE.Mesh(r, i % 2 === 0 ? mainMat : accentMat);
          m.rotation.x = Math.PI / 2;
          m.position.y = 0.5 + i * 1.1;
          group.add(m);
          rings.push(m);
        }
        const bladeG = track(new THREE.BoxGeometry(0.12, 2.2, 0.04));
        const blades = new THREE.Group();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const b = new THREE.Mesh(bladeG, i % 2 === 0 ? whiteMat : mainMat);
          b.position.set(Math.cos(a) * 3.1, 1.8 + (i % 3) * 0.9, Math.sin(a) * 3.1);
          b.rotation.set(0.4, -a, 0.45);
          blades.add(b);
        }
        group.add(blades);
        update = (t) => {
          blades.rotation.y = t * 9.5;
          blades.scale.setScalar(0.65 + t * 0.95);
          rings.forEach((m, idx) => {
            m.position.y = 0.3 + idx * 1.1 + t * 2.2;
            m.scale.setScalar(0.6 + t * (1.2 + idx * 0.18));
          });
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * 0.9;
        };
        break;
      }
      case 'jeokyeom': {
        // Phoenix Fire Wings + Rising Magma Pillar
        const pillarG = track(new THREE.CylinderGeometry(1.6, 2.6, 12, 20, 1, true));
        const pillar = new THREE.Mesh(pillarG, mainMat);
        pillar.position.y = 5.5;
        const wingG = track(new THREE.ConeGeometry(1.6, 5.8, 6));
        const lw = new THREE.Mesh(wingG, accentMat);
        lw.position.set(-2.4, 2.4, 0.6);
        lw.rotation.z = 1.05;
        const rw = new THREE.Mesh(wingG, accentMat);
        rw.position.set(2.4, 2.4, 0.6);
        rw.rotation.z = -1.05;
        const ringG = track(new THREE.TorusGeometry(2.8, 0.25, 10, 32));
        const ring = new THREE.Mesh(ringG, whiteMat);
        ring.rotation.x = Math.PI / 2;
        group.add(pillar, lw, rw, ring);
        update = (t) => {
          pillar.scale.set(0.7 + t * 1.3, 0.4 + t * 1.2, 0.7 + t * 1.3);
          pillar.rotation.y = t * 6;
          lw.position.x = -2.2 - t * 2.6;
          rw.position.x = 2.2 + t * 2.6;
          lw.rotation.z = 0.85 + Math.sin(t * 14) * 0.3;
          rw.rotation.z = -0.85 - Math.sin(t * 14) * 0.3;
          ring.scale.setScalar(0.5 + t * 2.2);
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * 0.9;
        };
        break;
      }
      case 'yacha': {
        // Giant Twin Crimson Crescent Moon Slashes
        const arcG = track(new THREE.TorusGeometry(4.4, 0.36, 10, 32, Math.PI * 1.1));
        const s1 = new THREE.Mesh(arcG, mainMat);
        s1.position.y = 1.6;
        s1.rotation.set(Math.PI / 2 - 0.32, 0, -Math.PI * 0.55);
        const s2 = new THREE.Mesh(arcG, accentMat);
        s2.position.y = 2.1;
        s2.rotation.set(Math.PI / 2 + 0.38, 0, -Math.PI * 0.55);
        const domeG = track(new THREE.SphereGeometry(2.8, 18, 12));
        const dome = new THREE.Mesh(domeG, mkBasic('#2a0814', 0.48));
        dome.position.y = 1.2;
        group.add(s1, s2, dome);
        update = (t) => {
          s1.scale.setScalar(0.55 + t * 1.15);
          s2.scale.setScalar(0.55 + t * 1.25);
          s1.rotation.z += 0.14;
          s2.rotation.z -= 0.14;
          dome.scale.setScalar(0.6 + t * 1.8);
          mainMat.opacity = accentMat.opacity = (1 - t) * 0.95;
          (dome.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.45;
        };
        break;
      }
      case 'pungryong': {
        // Jade Dragon Helix spiraling skyward
        const dragonGrp = new THREE.Group();
        const beadG = track(new THREE.SphereGeometry(0.42, 10, 10));
        for (let i = 0; i < 26; i++) {
          const a = i * 0.55;
          const rad = 1.8 + (i / 26) * 1.4;
          const b1 = new THREE.Mesh(beadG, i % 3 === 0 ? whiteMat : mainMat);
          b1.position.set(Math.cos(a) * rad, i * 0.32, Math.sin(a) * rad);
          b1.scale.setScalar(1.3 - i * 0.025);
          const b2 = new THREE.Mesh(beadG, accentMat);
          b2.position.set(Math.cos(a + Math.PI) * rad, i * 0.32, Math.sin(a + Math.PI) * rad);
          b2.scale.setScalar(1.0 - i * 0.02);
          dragonGrp.add(b1, b2);
        }
        group.add(dragonGrp);
        update = (t) => {
          dragonGrp.rotation.y = t * 9.0;
          dragonGrp.position.y = t * 2.5;
          dragonGrp.scale.setScalar(0.65 + t * 0.9);
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * 0.9;
        };
        break;
      }
      case 'heugun': {
        // Golden-Ink Shock Fist Slam + 8 Erupting Earth Pillars
        const fistG = track(new THREE.SphereGeometry(1.5, 16, 12));
        const fist = new THREE.Mesh(fistG, accentMat);
        fist.position.y = 4.2;
        const pillars: THREE.Mesh[] = [];
        const pGeo = track(new THREE.ConeGeometry(0.65, 3.8, 6));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const p = new THREE.Mesh(pGeo, i % 2 === 0 ? mainMat : accentMat);
          p.position.set(Math.cos(a) * 4.1, 0, Math.sin(a) * 4.1);
          group.add(p);
          pillars.push(p);
        }
        group.add(fist);
        update = (t) => {
          fist.position.y = Math.max(0.8, 5.2 - t * 9.5);
          fist.scale.setScalar(1 + t * 0.9);
          pillars.forEach((p, idx) => {
            const grow = Math.min(1, t * 2.2 - idx * 0.03);
            p.scale.set(1, Math.max(0.05, grow * 1.4), 1);
            p.position.y = Math.max(0, grow * 1.8);
          });
          mainMat.opacity = accentMat.opacity = (1 - t * 0.85) * 0.9;
        };
        break;
      }
      case 'gwangmyeong': {
        // Solar Beam Column + Expanding Ring of 8 Golden Arrows
        const beamG = track(new THREE.CylinderGeometry(1.1, 1.1, 16, 18));
        const beam = new THREE.Mesh(beamG, whiteMat);
        beam.position.y = 7;
        const arrows = new THREE.Group();
        const aGeo = track(new THREE.ConeGeometry(0.24, 2.2, 6));
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const ar = new THREE.Mesh(aGeo, i % 2 === 0 ? mainMat : accentMat);
          ar.rotation.set(Math.PI / 2, 0, -a - Math.PI / 2);
          ar.position.set(Math.cos(a) * 2.2, 1.8, Math.sin(a) * 2.2);
          arrows.add(ar);
        }
        group.add(beam, arrows);
        update = (t) => {
          beam.scale.set(1.5 - t * 0.9, 1, 1.5 - t * 0.9);
          arrows.scale.setScalar(0.8 + t * 3.8);
          arrows.rotation.y = t * 1.6;
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * 0.92;
        };
        break;
      }
      case 'noeje': {
        // 5 Jagged Lightning Bolts Arcing Sky-to-Ground
        const bolts: THREE.Mesh[] = [];
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const rad = i === 0 ? 0.1 : 3.5;
          const pts = [
            new THREE.Vector3(Math.cos(a) * rad, 13, Math.sin(a) * rad),
            new THREE.Vector3(Math.cos(a) * rad + (Math.random() - 0.5) * 1.4, 9, Math.sin(a) * rad + (Math.random() - 0.5) * 1.4),
            new THREE.Vector3(Math.cos(a) * rad + (Math.random() - 0.5) * 1.6, 5, Math.sin(a) * rad + (Math.random() - 0.5) * 1.6),
            new THREE.Vector3(Math.cos(a) * rad, 0.2, Math.sin(a) * rad),
          ];
          const bGeo = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.22, 6, false));
          const bMesh = new THREE.Mesh(bGeo, i % 2 === 0 ? whiteMat : mainMat);
          group.add(bMesh);
          bolts.push(bMesh);
        }
        const eRing = new THREE.Mesh(track(new THREE.TorusGeometry(3.2, 0.2, 8, 28)), accentMat);
        eRing.rotation.x = Math.PI / 2;
        eRing.position.y = 0.4;
        group.add(eRing);
        update = (t) => {
          const flicker = Math.sin(t * 60) > -0.2 ? 1 : 0.35;
          bolts.forEach((b) => { b.visible = flicker > 0.5; });
          eRing.scale.setScalar(0.5 + t * 2.2);
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * flicker;
        };
        break;
      }
      case 'yeonu': {
        // Flowing Violet Silk Ribbon Vortex
        const ribbons = new THREE.Group();
        for (let i = 0; i < 4; i++) {
          const a0 = (i / 4) * Math.PI * 2;
          const pts: THREE.Vector3[] = [];
          for (let j = 0; j < 14; j++) {
            const p = j / 13;
            const ang = a0 + p * Math.PI * 2.4;
            const r = 1.1 + Math.sin(p * Math.PI) * 3.4;
            pts.push(new THREE.Vector3(Math.cos(ang) * r, 0.5 + p * 4.5, Math.sin(ang) * r));
          }
          const rg = track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.16, 6, false));
          ribbons.add(new THREE.Mesh(rg, i % 2 === 0 ? mainMat : accentMat));
        }
        group.add(ribbons);
        update = (t) => {
          ribbons.rotation.y = t * 7.2;
          ribbons.scale.setScalar(0.6 + t * 1.1);
          mainMat.opacity = accentMat.opacity = (1 - t) * 0.9;
        };
        break;
      }
      case 'cheongpung': {
        // Twin Jade Wind Cyclones Orbiting Outward
        const mkCyclone = () => {
          const cy = new THREE.Group();
          for (let i = 0; i < 5; i++) {
            const g = track(new THREE.TorusGeometry(0.45 + i * 0.34, 0.11, 8, 22));
            const m = new THREE.Mesh(g, i % 2 === 0 ? mainMat : whiteMat);
            m.rotation.x = Math.PI / 2 + 0.18;
            m.position.y = 0.4 + i * 0.92;
            cy.add(m);
          }
          return cy;
        };
        const c1 = mkCyclone();
        const c2 = mkCyclone();
        group.add(c1, c2);
        update = (t) => {
          const orbitR = 1.4 + t * 3.8;
          const ang = t * 7.5;
          c1.position.set(Math.cos(ang) * orbitR, 0, Math.sin(ang) * orbitR);
          c2.position.set(Math.cos(ang + Math.PI) * orbitR, 0, Math.sin(ang + Math.PI) * orbitR);
          c1.rotation.y = t * 12;
          c2.rotation.y = -t * 12;
          mainMat.opacity = whiteMat.opacity = (1 - t) * 0.88;
        };
        break;
      }
      case 'myeongwol': {
        // Frost Full Moon Above + 10 Erupting Ice Crystal Spires
        const moon = new THREE.Mesh(track(new THREE.SphereGeometry(1.8, 22, 16)), whiteMat);
        moon.position.y = 6.2;
        const spires: THREE.Mesh[] = [];
        const spGeo = track(new THREE.OctahedronGeometry(0.75, 0));
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const sp = new THREE.Mesh(spGeo, i % 2 === 0 ? mainMat : accentMat);
          sp.position.set(Math.cos(a) * 4.2, 0.6, Math.sin(a) * 4.2);
          sp.scale.set(0.7, 2.8, 0.7);
          group.add(sp);
          spires.push(sp);
        }
        group.add(moon);
        update = (t) => {
          moon.scale.setScalar(0.6 + t * 0.85);
          spires.forEach((sp, idx) => {
            const g = Math.min(1, t * 2.4 - idx * 0.025);
            sp.scale.set(0.65, Math.max(0.1, g * 3.5), 0.65);
            sp.position.y = Math.max(0.2, g * 1.9);
          });
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * 0.9;
        };
        break;
      }
      case 'hyeokrin': {
        // Rotating Crimson Talisman Circle + 6 Hovering Talisman Plates
        const c1 = new THREE.Mesh(track(new THREE.TorusGeometry(4.4, 0.14, 8, 36)), mainMat);
        c1.rotation.x = Math.PI / 2;
        c1.position.y = 0.3;
        const c2 = new THREE.Mesh(track(new THREE.RingGeometry(2.6, 3.2, 6)), accentMat);
        c2.rotation.x = -Math.PI / 2;
        c2.position.y = 0.32;
        const plates = new THREE.Group();
        const pGeo = track(new THREE.BoxGeometry(0.65, 1.5, 0.06));
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const pl = new THREE.Mesh(pGeo, i % 2 === 0 ? accentMat : mainMat);
          pl.position.set(Math.cos(a) * 3.6, 2.3, Math.sin(a) * 3.6);
          pl.lookAt(0, 2.3, 0);
          plates.add(pl);
        }
        group.add(c1, c2, plates);
        update = (t) => {
          c2.rotation.z = t * 4.5;
          plates.rotation.y = -t * 5.2;
          plates.scale.setScalar(0.75 + t * 0.85);
          mainMat.opacity = accentMat.opacity = (1 - t) * 0.92;
        };
        break;
      }
      case 'eunha': {
        // Dual Tilted Galaxy Rings + 12 Shooting Stars
        const r1 = new THREE.Mesh(track(new THREE.TorusGeometry(3.8, 0.16, 10, 40)), mainMat);
        r1.rotation.set(Math.PI / 3, 0.3, 0);
        r1.position.y = 2.4;
        const r2 = new THREE.Mesh(track(new THREE.TorusGeometry(2.6, 0.14, 10, 34)), accentMat);
        r2.rotation.set(-Math.PI / 3, -0.4, 0);
        r2.position.y = 2.4;
        const stars = new THREE.Group();
        const stGeo = track(new THREE.OctahedronGeometry(0.32, 0));
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const st = new THREE.Mesh(stGeo, i % 2 === 0 ? whiteMat : accentMat);
          st.position.set(Math.cos(a) * 3.0, 0.8 + (i % 4) * 1.1, Math.sin(a) * 3.0);
          stars.add(st);
        }
        group.add(r1, r2, stars);
        update = (t) => {
          r1.rotation.z = t * 5.5;
          r2.rotation.z = -t * 6.5;
          stars.rotation.y = t * 6.2;
          stars.scale.setScalar(0.6 + t * 1.55);
          mainMat.opacity = accentMat.opacity = whiteMat.opacity = (1 - t) * 0.92;
        };
        break;
      }
      case 'baekho': {
        // White-Tiger Sanctuary Dome + Triple Shock Rings
        const dome = new THREE.Mesh(track(new THREE.SphereGeometry(3.8, 22, 16, 0, Math.PI * 2, 0, Math.PI / 2)), mkBasic(color, 0.38));
        const r1 = new THREE.Mesh(track(new THREE.TorusGeometry(3.2, 0.2, 8, 32)), whiteMat);
        const r2 = new THREE.Mesh(track(new THREE.TorusGeometry(4.4, 0.18, 8, 32)), accentMat);
        r1.rotation.x = r2.rotation.x = Math.PI / 2;
        r1.position.y = 0.5;
        r2.position.y = 1.6;
        group.add(dome, r1, r2);
        update = (t) => {
          dome.scale.setScalar(0.55 + t * 1.15);
          r1.scale.setScalar(0.6 + t * 1.7);
          r2.scale.setScalar(0.5 + t * 1.5);
          r2.position.y = 0.8 + t * 3.4;
          (dome.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.4;
          whiteMat.opacity = accentMat.opacity = (1 - t) * 0.9;
        };
        break;
      }
      case 'nokrim': {
        // 12 Emerald Bamboo Spears Bursting Outward Radially
        const spears = new THREE.Group();
        const sGeo = track(new THREE.ConeGeometry(0.22, 3.4, 8));
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const sp = new THREE.Mesh(sGeo, i % 2 === 0 ? mainMat : accentMat);
          sp.position.set(Math.cos(a) * 1.8, 1.3 + (i % 3) * 0.5, Math.sin(a) * 1.8);
          sp.rotation.set(Math.PI / 2 - 0.18, 0, -a - Math.PI / 2);
          spears.add(sp);
        }
        group.add(spears);
        update = (t) => {
          spears.scale.setScalar(0.75 + t * 2.5);
          spears.rotation.y = t * 1.2;
          mainMat.opacity = accentMat.opacity = (1 - t) * 0.92;
        };
        break;
      }
      case 'jinmu': {
        // Golden Hexagonal Barrier Cage + Triple Jade Pulse Rings
        const cage = new THREE.Mesh(track(new THREE.CylinderGeometry(4.2, 4.2, 5.2, 6, 1, true)), mkBasic(accent, 0.45));
        cage.position.y = 2.6;
        const pulses: THREE.Mesh[] = [];
        for (let i = 0; i < 3; i++) {
          const pr = new THREE.Mesh(track(new THREE.TorusGeometry(2.6 + i * 1.1, 0.18, 8, 6)), i % 2 === 0 ? mainMat : whiteMat);
          pr.rotation.x = Math.PI / 2;
          pr.position.y = 0.4 + i * 1.3;
          group.add(pr);
          pulses.push(pr);
        }
        group.add(cage);
        update = (t) => {
          cage.rotation.y = t * 3.2;
          cage.scale.setScalar(0.65 + t * 0.78);
          pulses.forEach((pr, idx) => {
            pr.scale.setScalar(0.55 + t * (1.8 + idx * 0.25));
            pr.position.y = 0.4 + idx * 1.2 + t * 1.6;
          });
          (cage.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.48;
          mainMat.opacity = whiteMat.opacity = (1 - t) * 0.92;
        };
        break;
      }
      default: {
        maxLife = 0.8;
        break;
      }
    }

    const innerUpdate = update;
    const wrappedUpdate = (t: number, dt2: number, g: THREE.Group) => {
      innerUpdate(t, dt2, g);
      // Keep every hero super crisp & never over-saturated/blinding
      mainMat.opacity = Math.min(mainMat.opacity, (1 - t) * 0.58);
      accentMat.opacity = Math.min(accentMat.opacity, (1 - t) * 0.54);
      whiteMat.opacity = Math.min(whiteMat.opacity, (1 - t) * 0.45);
    };
    this.scene.add(group);
    this.customVfx.push({ group, life: 0, maxLife, disposables: disp, update: wrappedUpdate });
  }

  public syncScene(params: {
    dt: number;
    fighters: FighterState[];
    targetSlot: number | null;
    projectiles: ProjectileState[];
    isRewinding: boolean;
    superFlash: number;
    isBrawl: boolean;
    isTitle: boolean;
    cameraYaw: number;
    cameraPitch: number;
  }): void {
    const {
      dt, fighters, targetSlot, projectiles, isRewinding, superFlash, isTitle, cameraYaw, cameraPitch,
    } = params;
    this.elapsed += dt;

    if (this.waterTex) {
      this.waterTex.offset.x = (this.waterTex.offset.x + dt * (isRewinding ? -0.18 : 0.03)) % 1;
    }
    this.swayingLanterns.forEach((l, i) => {
      l.rotation.z = Math.sin(this.elapsed * 1.4 + i * 1.2) * 0.09;
    });
    this.flameCones.forEach((fl, i) => {
      const s = 0.9 + Math.sin(this.elapsed * 12 + i) * 0.16;
      fl.scale.set(1, s, 1);
    });

    if (this.petalMesh) {
      const dir = isRewinding ? -4.5 : 1.0;
      const isEmber = this.currentMapSpec.theme.particleKind === 'ember';
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.x += (p.vx + Math.sin(this.elapsed * 0.9 + p.phase) * 0.5) * dt * dir;
        p.y += p.vy * dt * dir;
        p.z += p.vz * dt * dir;
        p.rx += dt * 1.6 * dir;
        p.ry += dt * 1.2 * dir;
        if (!isEmber && p.y < 0.2) { p.y = 20; p.x = (Math.random() - 0.5) * 124; p.z = (Math.random() - 0.5) * 124; }
        if (isEmber && p.y > 20) { p.y = 0.5; p.x = (Math.random() - 0.5) * 124; p.z = (Math.random() - 0.5) * 124; }
        if (p.y > 21) p.y = 0.5;
        if (p.y < 0) p.y = 19;
        this.dummy.position.set(p.x, p.y, p.z);
        this.dummy.rotation.set(p.rx, p.ry, p.rz);
        this.dummy.scale.setScalar(p.scale);
        this.dummy.updateMatrix();
        this.petalMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.petalMesh.instanceMatrix.needsUpdate = true;
    }

    // Dynamic atmospheric shift on Rewind / Super
    if (isRewinding) {
      this.fog.color.lerp(new THREE.Color('#2c5c70'), Math.min(1, dt * 8));
      this.keyLight.color.lerp(new THREE.Color('#8be3f2'), Math.min(1, dt * 8));
    } else if (superFlash > 0) {
      this.fog.color.lerp(new THREE.Color('#421c2e'), Math.min(1, dt * 10));
      this.keyLight.color.lerp(new THREE.Color('#ff8ea8'), Math.min(1, dt * 10));
    } else {
      this.fog.color.lerp(new THREE.Color(this.currentMapSpec.theme.fogColor), Math.min(1, dt * 4));
      this.keyLight.color.lerp(new THREE.Color(this.currentMapSpec.theme.keyColor), Math.min(1, dt * 4));
    }

    // Sync articulated 3D fighter rigs (hide player's own body in locked first-person view!)
    const playerTeam = fighters[0]?.team ?? 0;
    const activeSlots = new Set<number>();
    fighters.forEach((f) => {
      activeSlots.add(f.slot);
      let rig = this.rigs.get(f.slot);
      if (!rig || this.rigKeys.get(f.slot) !== f.fighterId) {
        if (rig) {
          rig.detachHelpers(this.scene);
          rig.dispose();
        }
        rig = new Fighter3DRig(f.slot, f.fighterId, this.isSoftwareGl);
        rig.attachHelpers(this.scene);
        this.rigs.set(f.slot, rig);
        this.rigKeys.set(f.slot, f.fighterId);
      }
      rig.sync(
        f,
        this.camera,
        this.elapsed,
        !isTitle && f.slot === targetSlot,
        !f.isPlayer && !isTitle,
        isRewinding,
        f.isPlayer && !isTitle,
        !f.isPlayer && f.team === playerTeam,
      );
    });
    this.rigs.forEach((rig, slot) => {
      if (!activeSlots.has(slot)) {
        rig.detachHelpers(this.scene);
        rig.dispose();
        this.rigs.delete(slot);
        this.rigKeys.delete(slot);
      }
    });

    // Update 3D projectiles
    const aliveIds = new Set<number>();
    projectiles.forEach((p) => {
      aliveIds.add(p.id);
      let grp = this.projectileMeshes.get(p.id);
      if (!grp) {
        grp = this.createProjectileMesh(p);
        this.projectileMeshes.set(p.id, grp);
        this.scene.add(grp);
      }
      grp.position.set(p.x, p.y, p.z);
      if (p.kind === 'cyclone') grp.rotation.y += dt * 15;
      else grp.rotation.y = p.yaw;
    });
    this.projectileMeshes.forEach((grp, id) => {
      if (!aliveIds.has(id)) {
        this.scene.remove(grp);
        this.projectileMeshes.delete(id);
      }
    });

    // Sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.scene.remove(s.mesh);
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.rotation.x += s.rotSpeed * dt;
      s.mesh.scale.setScalar((1 - s.life / s.maxLife) * 1.15);
    }

    // Shock Rings
    for (let i = this.shockRings.length - 1; i >= 0; i--) {
      const r = this.shockRings[i];
      r.life += dt;
      if (r.life >= r.maxLife) {
        this.scene.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.shockRings.splice(i, 1);
        continue;
      }
      const p = r.life / r.maxLife;
      r.mesh.scale.setScalar(0.45 + p * r.growSpeed * 0.45);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.85;
    }

    // Ghosts
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.life += dt;
      if (g.life >= g.maxLife) {
        this.scene.remove(g.mesh);
        (g.mesh.material as THREE.Material).dispose();
        this.ghosts.splice(i, 1);
        continue;
      }
      (g.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - g.life / g.maxLife) * 0.45;
    }

    // Custom 3D Super & Slash VFX
    for (let i = this.customVfx.length - 1; i >= 0; i--) {
      const v = this.customVfx[i];
      v.life += dt;
      if (v.life >= v.maxLife) {
        this.scene.remove(v.group);
        v.disposables.forEach((d) => d.dispose());
        this.customVfx.splice(i, 1);
        continue;
      }
      v.update(v.life / v.maxLife, dt, v.group);
    }

    // === LOCKED FIRST-PERSON TACTICAL 3D CAMERA ===
    this.cameraZoomTarget = THREE.MathUtils.damp(this.cameraZoomTarget, 0, 6.0, dt);
    this.cameraZoom = THREE.MathUtils.damp(this.cameraZoom, this.cameraZoomTarget, 10.0, dt);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      sx = (Math.random() - 0.5) * this.shakeIntensity * 0.45;
      sy = (Math.random() - 0.5) * this.shakeIntensity * 0.45;
    } else {
      this.shakeIntensity = 0;
    }

    if (isTitle || fighters.length === 0) {
      this.fpvRoot.visible = false;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60, 8, dt);
      this.camera.updateProjectionMatrix();
      const a = this.elapsed * 0.14;
      const dist = 34;
      this.camera.position.set(Math.sin(a) * dist, 15.5, Math.cos(a) * dist);
      this.camera.lookAt(0, 1.8, 0);
    } else {
      const p = fighters[0];
      const speed = Math.hypot(p.vx, p.vz);
      const bob = p.grounded && speed > 1.2 ? Math.sin(this.elapsed * 11.5) * 0.048 : 0;
      const eyeY = p.y + (p.alive ? 1.88 : 0.72) + bob;

      // Exact locked first-person eye placement with wide 92° tactical FOV
      this.camera.position.set(p.x + sx, eyeY + sy, p.z);
      const pitch = THREE.MathUtils.clamp(cameraPitch, -0.82, 0.82);
      this.camera.rotation.set(pitch, cameraYaw - Math.PI / 2, 0, 'YXZ');

      const targetFov = p.state === 'dash' || p.state === 'skillQ' ? 102 : 92 + this.cameraZoom * 3.5;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 12, dt);
        this.camera.updateProjectionMatrix();
      }

      // Sync first-person hands & wuxia weapon viewmodel
      this.fpvRoot.visible = p.alive;
      if (p.alive) {
        if (this.fpvFighterId !== p.fighterId) {
          this.rebuildFpvViewmodel(p.fighterId);
        }
        this.animateFpvViewmodel(p, speed, dt);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  private rebuildFpvViewmodel(fighterId: FighterState['fighterId']): void {
    this.fpvFighterId = fighterId;
    while (this.fpvRightArm.children.length > 0) this.fpvRightArm.remove(this.fpvRightArm.children[0]);
    while (this.fpvLeftArm.children.length > 0) this.fpvLeftArm.remove(this.fpvLeftArm.children[0]);
    this.fpvDisposables.forEach((d) => d.dispose());
    this.fpvDisposables = [];

    const spec = FIGHTERS[fighterId];
    const pal = spec.palette;
    const track = <T extends { dispose: () => void }>(d: T): T => {
      this.fpvDisposables.push(d);
      return d;
    };

    const addGeo = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      rx = 0,
      ry = 0,
      rz = 0,
    ) => {
      const m = new THREE.Mesh(track(geo), mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      return m;
    };

    const sleeveMat = track(new THREE.MeshStandardMaterial({ color: pal.outfitMain, roughness: 0.56, metalness: 0.08 }));
    const accentMat = track(new THREE.MeshStandardMaterial({ color: pal.accent, roughness: 0.36, metalness: 0.3 }));
    const skinMat = track(new THREE.MeshStandardMaterial({ color: pal.skin, roughness: 0.68, metalness: 0.02 }));
    const goldMat = track(new THREE.MeshStandardMaterial({ color: '#e8b84f', roughness: 0.22, metalness: 0.88 }));
    const weaponMat = track(new THREE.MeshStandardMaterial({
      color: pal.weaponMain,
      roughness: 0.22,
      metalness: 0.78,
      emissive: pal.aura,
      emissiveIntensity: 0.18,
      side: THREE.DoubleSide,
    }));
    const shaftMat = track(new THREE.MeshStandardMaterial({ color: '#5c3028', roughness: 0.72 }));

    // Strictly 2 natural sculpted arms: left sleeve/cuff/hand and right sleeve/cuff/hand
    [this.fpvRightArm, this.fpvLeftArm].forEach((arm, idx) => {
      const thumbSide = idx === 0 ? -0.05 : 0.05;
      addGeo(arm, new THREE.CylinderGeometry(0.068, 0.088, 0.44, 14), sleeveMat, 0, -0.02, 0.14, Math.PI / 2);
      addGeo(arm, new THREE.TorusGeometry(0.072, 0.018, 8, 16), accentMat, 0, -0.02, -0.06);
      addGeo(arm, new THREE.SphereGeometry(0.068, 14, 12), skinMat, 0, -0.01, -0.14);
      addGeo(arm, new THREE.CapsuleGeometry(0.02, 0.04, 4, 8), skinMat, thumbSide, 0.025, -0.17, 0.5, 0, idx === 0 ? 0.5 : -0.5);
    });

    const wt: WeaponType = spec.weaponType;
    if (wt === 'katana') {
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.022, 0.025, 0.22, 10), accentMat, 0, 0.02, -0.16, Math.PI / 2);
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.072, 0.072, 0.026, 16), goldMat, 0, 0.04, -0.26, Math.PI / 2);
      addGeo(this.fpvRightArm, new THREE.BoxGeometry(0.022, 0.062, 0.9), weaponMat, 0, 0.065, -0.71, 0.06);
      addGeo(this.fpvRightArm, new THREE.ConeGeometry(0.036, 0.18, 4), weaponMat, 0, 0.09, -1.24, -Math.PI / 2 + 0.06, Math.PI / 4);
    } else if (wt === 'dualblade') {
      [this.fpvRightArm, this.fpvLeftArm].forEach((arm) => {
        addGeo(arm, new THREE.CylinderGeometry(0.02, 0.022, 0.18, 10), accentMat, 0, 0.02, -0.14, Math.PI / 2);
        addGeo(arm, new THREE.BoxGeometry(0.022, 0.055, 0.62), weaponMat, 0, 0.04, -0.48);
        addGeo(arm, new THREE.ConeGeometry(0.032, 0.16, 4), weaponMat, 0, 0.04, -0.86, -Math.PI / 2, Math.PI / 4);
      });
    } else if (wt === 'greatsword') {
      addGeo(this.fpvRightArm, new THREE.TorusGeometry(0.11, 0.028, 8, 14, Math.PI), goldMat, 0, 0.05, -0.23, 0, Math.PI / 2, -Math.PI / 2);
      addGeo(this.fpvRightArm, new THREE.BoxGeometry(0.24, 0.075, 0.05), goldMat, 0, 0.05, -0.22);
      addGeo(this.fpvRightArm, new THREE.BoxGeometry(0.048, 0.16, 1.0), weaponMat, 0, 0.075, -0.74);
      addGeo(this.fpvRightArm, new THREE.ConeGeometry(0.09, 0.24, 4), weaponMat, 0, 0.075, -1.35, -Math.PI / 2, Math.PI / 4);
    } else if (wt === 'spear') {
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.028, 0.03, 1.4, 12), shaftMat, 0, 0.02, -0.55, Math.PI / 2);
      addGeo(this.fpvRightArm, new THREE.ConeGeometry(0.068, 0.2, 10), accentMat, 0, -0.05, -1.16, 0.25);
      addGeo(this.fpvRightArm, new THREE.ConeGeometry(0.062, 0.42, 6), weaponMat, 0, 0.02, -1.42, -Math.PI / 2);
    } else if (wt === 'gauntlets') {
      [this.fpvRightArm, this.fpvLeftArm].forEach((arm) => {
        addGeo(arm, new THREE.SphereGeometry(0.118, 14, 12), weaponMat, 0, 0, -0.18);
        addGeo(arm, new THREE.TorusGeometry(0.098, 0.025, 8, 16), goldMat, 0, 0, -0.11);
        addGeo(arm, new THREE.ConeGeometry(0.028, 0.09, 6), goldMat, 0.05, 0.07, -0.24, -Math.PI / 3);
        addGeo(arm, new THREE.ConeGeometry(0.028, 0.09, 6), goldMat, -0.05, 0.07, -0.24, -Math.PI / 3);
      });
    } else if (wt === 'fan') {
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.02, 0.024, 0.16, 8), goldMat, 0, 0.04, -0.18);
      addGeo(this.fpvRightArm, new THREE.CircleGeometry(0.34, 18, 0.2, Math.PI - 0.4), weaponMat, -0.04, 0.1, -0.34, 0, -0.35);
      addGeo(this.fpvRightArm, new THREE.TorusGeometry(0.34, 0.018, 8, 18, Math.PI - 0.4), goldMat, -0.04, 0.1, -0.34, 0, -0.35, 0.2);
    } else if (wt === 'bow') {
      addGeo(this.fpvLeftArm, new THREE.TorusGeometry(0.36, 0.026, 10, 22, Math.PI * 1.1), goldMat, 0, 0.08, -0.32, 0, Math.PI / 2, -Math.PI * 0.55);
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.014, 0.014, 0.65, 8), weaponMat, -0.08, 0.05, -0.45, Math.PI / 2);
      addGeo(this.fpvRightArm, new THREE.ConeGeometry(0.036, 0.12, 6), goldMat, -0.08, 0.05, -0.8, -Math.PI / 2);
    } else if (wt === 'staff') {
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.028, 0.032, 1.35, 12), shaftMat, 0, 0.05, -0.5, Math.PI / 2);
      addGeo(this.fpvRightArm, new THREE.TorusGeometry(0.12, 0.022, 8, 18), goldMat, 0, 0.08, -1.18, 0.4, 0.4);
      addGeo(this.fpvRightArm, new THREE.OctahedronGeometry(0.095, 1), weaponMat, 0, 0.08, -1.18);
    } else if (wt === 'whip') {
      addGeo(this.fpvRightArm, new THREE.CylinderGeometry(0.024, 0.028, 0.2, 10), goldMat, 0, 0, -0.18, Math.PI / 2);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, -0.22),
        new THREE.Vector3(-0.08, 0.04, -0.48),
        new THREE.Vector3(0.05, -0.01, -0.78),
        new THREE.Vector3(-0.14, -0.03, -1.06),
      ]);
      addGeo(this.fpvRightArm, new THREE.TubeGeometry(curve, 16, 0.018, 8, false), accentMat, 0, 0, 0);
      addGeo(this.fpvRightArm, new THREE.ConeGeometry(0.035, 0.14, 8), weaponMat, -0.14, -0.03, -1.1, -Math.PI / 2);
    } else if (wt === 'twinaxes') {
      [this.fpvRightArm, this.fpvLeftArm].forEach((arm) => {
        addGeo(arm, new THREE.CylinderGeometry(0.022, 0.024, 0.56, 10), shaftMat, 0, 0.03, -0.38, Math.PI / 2);
        addGeo(arm, new THREE.CylinderGeometry(0.17, 0.17, 0.032, 14, 1, false, -0.8, 1.6), weaponMat, 0, 0.08, -0.58, 0, Math.PI / 2, Math.PI / 2);
      });
    }
  }

  private animateFpvViewmodel(p: FighterState, speed: number, dt: number): void {
    const moveRatio = Math.min(1, speed / 8);
    const swayX = Math.cos(this.elapsed * 5.8) * 0.024 * moveRatio;
    const swayY = Math.abs(Math.sin(this.elapsed * 5.8)) * 0.02 * moveRatio;
    const wt = FIGHTERS[p.fighterId].weaponType;

    // Grounded 2-hand resting pose
    let rx = 0.5 + swayX;
    let ry = -0.38 - swayY;
    let rz = -0.62;
    let rRotX = wt === 'spear' ? 0.04 : 0.12;
    let rRotY = wt === 'spear' ? 0.04 : 0.14;
    let rRotZ = -0.06;

    let lx = -0.5 + swayX;
    let ly = -0.38 - swayY;
    let lz = -0.62;
    let lRotX = 0.12;
    let lRotY = -0.14;
    let lRotZ = 0.06;

    // Clean 3-phase strike curve (anticipation -> snappy strike -> recovery)
    const swingT = Math.min(1, p.stateTime / Math.max(0.18, p.stateDuration || 0.28));
    const snap = swingT < 0.22
      ? -0.3 * Math.sin((swingT / 0.22) * Math.PI * 0.5)
      : Math.sin(((swingT - 0.22) / 0.78) * Math.PI);
    const thrust = Math.sin(swingT * Math.PI);

    // Every single attack strictly uses ONE of the 2 hands (Left OR Right)!
    if (p.state === 'block') {
      rx = 0.18; ry = -0.18; rz = -0.44; rRotX = 0.5; rRotZ = 0.56;
      lx = -0.18; ly = -0.18; lz = -0.44; lRotX = 0.5; lRotZ = -0.56;
    } else if (p.state === 'punch1') {
      // RIGHT hand attack
      if (wt === 'spear') {
        rx = 0.2; ry = -0.24; rz = -0.56 - thrust * 0.62; rRotX = -0.04;
      } else if (wt === 'bow') {
        lx = -0.16; ly = -0.16; lz = -0.62; lRotX = 0.04;
        rx = 0.2; ry = -0.16; rz = -0.46 + thrust * 0.34;
      } else if (wt === 'greatsword') {
        rx = 0.58 - snap * 0.85; ry = -0.16 + (1 - swingT) * 0.28 - snap * 0.32;
        rz = -0.52 - thrust * 0.38; rRotX = 0.26 - snap * 1.1; rRotZ = -0.5 + snap * 1.25;
      } else {
        rx = 0.48 - snap * 0.76; ry = -0.26 + thrust * 0.2; rz = -0.52 - thrust * 0.5;
        rRotX = 0.12 - snap * 1.05; rRotY = 0.14 + snap * 0.82; rRotZ = -0.06 + snap * 0.48;
      }
    } else if (p.state === 'punch2') {
      // LEFT hand attack
      if (wt === 'bow') {
        lx = -0.16; ly = -0.14; lz = -0.64;
        rx = 0.22; ry = -0.14; rz = -0.46 + thrust * 0.38;
      } else {
        lx = -0.48 + snap * 0.78; ly = -0.26 + thrust * 0.2; lz = -0.52 - thrust * 0.48;
        lRotX = 0.12 - snap * 1.05; lRotY = -0.14 - snap * 0.84; lRotZ = 0.06 - snap * 0.48;
      }
    } else if (p.state === 'punch3') {
      // RIGHT hand rising finisher
      if (wt === 'bow') {
        lx = -0.14; ly = -0.15; lz = -0.6 + (swingT > 0.5 ? 0.12 : 0);
        rx = 0.18; ry = -0.15; rz = -0.42 + thrust * 0.42;
      } else {
        rx = 0.24 - thrust * 0.2; ry = -0.5 + snap * 0.76; rz = -0.54 - thrust * 0.42;
        rRotX = -0.2 + snap * 1.3; rRotZ = -0.16 + snap * 0.32;
      }
    } else if (p.state === 'kick1') {
      // Left-click 1: Crisp LEFT hand straight strike / backhand!
      lx = -0.42 + snap * 0.7; ly = -0.24 + thrust * 0.18; lz = -0.52 - thrust * 0.54;
      lRotX = 0.1 - snap * 0.92; lRotY = -0.1 - snap * 0.65; lRotZ = 0.08 - snap * 0.32;
      rx = 0.54; ry = -0.42; rz = -0.56;
    } else if (p.state === 'kick2') {
      // Left-click 2: Crisp RIGHT hand diagonal slash / cross!
      rx = 0.52 - snap * 0.88; ry = -0.22 + thrust * 0.16; rz = -0.5 - thrust * 0.52;
      rRotX = 0.14 - snap * 0.98; rRotY = 0.16 + snap * 0.85; rRotZ = -0.2 + snap * 0.72;
      lx = -0.54; ly = -0.42; lz = -0.56;
    } else if (p.state === 'kick3' || p.state === 'airAttack') {
      // Left-click 3 / Air: Strong LEFT hand sweeping overhead finisher!
      lx = -0.34 + thrust * 0.36; ly = -0.1 + (1 - swingT) * 0.36 - thrust * 0.38;
      lz = -0.5 - thrust * 0.52; lRotX = -0.3 + snap * 1.25; lRotZ = 0.25 - snap * 0.55;
      rx = 0.54; ry = -0.42; rz = -0.56;
    } else if (p.state === 'skillQ') {
      // Forward lunge thrust with RIGHT hand
      rx = 0.16; ry = -0.22 + thrust * 0.12; rz = -0.42 - thrust * 0.7;
      rRotX = -0.16 - thrust * 0.4;
      lx = -0.56; ly = -0.42; lz = -0.52;
    } else if (p.state === 'skillF') {
      // Crisp cast push with dominant RIGHT hand
      rx = 0.18 - thrust * 0.08; ry = -0.2 + thrust * 0.12; rz = -0.48 - thrust * 0.46;
      rRotX = -0.62 * thrust;
      lx = -0.52; ly = -0.4; lz = -0.58;
    } else if (p.state === 'skillC') {
      // Clean wide RIGHT hand circular sweep
      rx = 0.52 - thrust * 0.94; ry = -0.26 + thrust * 0.18; rz = -0.5 - thrust * 0.42;
      rRotZ = -0.3 + swingT * Math.PI * 1.8;
      lx = -0.54; ly = -0.42; lz = -0.56;
    } else if (p.state === 'super') {
      // Heroic RIGHT hand skyward raise then downward unleash
      const raise = swingT < 0.38 ? swingT / 0.38 : 1 - (swingT - 0.38) / 0.62;
      rx = 0.24 - raise * 0.14; ry = -0.3 + raise * 0.62; rz = -0.48 - thrust * 0.46;
      rRotX = -0.38 + raise * 0.85 - (1 - raise) * 1.05;
      lx = -0.5; ly = -0.36; lz = -0.58;
    }

    const damp = 24;
    this.fpvRightArm.position.x = THREE.MathUtils.damp(this.fpvRightArm.position.x, rx, damp, dt);
    this.fpvRightArm.position.y = THREE.MathUtils.damp(this.fpvRightArm.position.y, ry, damp, dt);
    this.fpvRightArm.position.z = THREE.MathUtils.damp(this.fpvRightArm.position.z, rz, damp, dt);
    this.fpvRightArm.rotation.x = THREE.MathUtils.damp(this.fpvRightArm.rotation.x, rRotX, damp, dt);
    this.fpvRightArm.rotation.y = THREE.MathUtils.damp(this.fpvRightArm.rotation.y, rRotY, damp, dt);
    this.fpvRightArm.rotation.z = THREE.MathUtils.damp(this.fpvRightArm.rotation.z, rRotZ, damp, dt);

    this.fpvLeftArm.position.x = THREE.MathUtils.damp(this.fpvLeftArm.position.x, lx, damp, dt);
    this.fpvLeftArm.position.y = THREE.MathUtils.damp(this.fpvLeftArm.position.y, ly, damp, dt);
    this.fpvLeftArm.position.z = THREE.MathUtils.damp(this.fpvLeftArm.position.z, lz, damp, dt);
    this.fpvLeftArm.rotation.x = THREE.MathUtils.damp(this.fpvLeftArm.rotation.x, lRotX, damp, dt);
    this.fpvLeftArm.rotation.y = THREE.MathUtils.damp(this.fpvLeftArm.rotation.y, lRotY, damp, dt);
    this.fpvLeftArm.rotation.z = THREE.MathUtils.damp(this.fpvLeftArm.rotation.z, lRotZ, damp, dt);
  }

  private createProjectileMesh(proj: ProjectileState): THREE.Group {
    const grp = new THREE.Group();
    const mainMat = new THREE.MeshBasicMaterial({
      color: proj.color, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: proj.accent, transparent: true, opacity: 0.95, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });

    if (proj.kind === 'wave') {
      const m1 = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 16, 12),
        mainMat,
      );
      m1.scale.set(0.55, 0.28, 1.85);
      const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), coreMat);
      m2.scale.set(0.6, 0.22, 1.4);
      grp.add(m1, m2);
    } else if (proj.kind === 'arrow') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 10), coreMat);
      shaft.rotation.z = Math.PI / 2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.65, 10), mainMat);
      tip.rotation.z = -Math.PI / 2;
      tip.position.x = 1.2;
      const glow = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), mainMat);
      glow.position.x = 0.85;
      grp.add(shaft, tip, glow);
    } else if (proj.kind === 'orb' || proj.kind === 'bolt') {
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 14), coreMat);
      const aura = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 14), mainMat);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.08, 10, 22), coreMat);
      grp.add(core, aura, halo);
    } else if (proj.kind === 'cyclone') {
      for (let i = 0; i < 5; i++) {
        const rm = new THREE.Mesh(
          new THREE.TorusGeometry(0.38 + i * 0.2, 0.11, 8, 22),
          i % 2 === 0 ? mainMat : coreMat,
        );
        rm.rotation.x = Math.PI / 2 + 0.14;
        rm.position.y = -0.8 + i * 0.56;
        grp.add(rm);
      }
    } else if (proj.kind === 'tiger') {
      const m1 = new THREE.Mesh(new THREE.SphereGeometry(0.88, 16, 12), mainMat);
      const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 10), coreMat);
      grp.add(m1, m2);
    } else {
      const m1 = new THREE.Mesh(new THREE.ConeGeometry(0.56, 2.15, 12), mainMat);
      m1.rotation.z = -Math.PI / 2;
      const m2 = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 12), coreMat);
      m2.position.x = -0.4;
      grp.add(m1, m2);
    }
    return grp;
  }

  public resize(width: number, height: number): void {
    const w = Math.max(320, width);
    const h = Math.max(240, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose(): void {
    this.rigs.forEach((rig) => {
      rig.detachHelpers(this.scene);
      rig.dispose();
    });
    this.rigs.clear();
    this.customVfx.forEach((v) => {
      this.scene.remove(v.group);
      v.disposables.forEach((d) => d.dispose());
    });
    this.customVfx.length = 0;
    this.fpvDisposables.forEach((d) => d.dispose());
    this.fpvDisposables = [];
    this.mapDisposables.forEach((d) => d.dispose());
    this.permanentDisposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
