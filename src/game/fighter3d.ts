import * as THREE from 'three';
import { FIGHTERS } from './fighters';
import { createContactShadowTexture } from './pixelTextures';
import { FighterId, FighterPalette, FighterState, HeadgearStyle, WeaponType } from './types';

function makeMat(
  color: string,
  roughness = 0.65,
  metalness = 0.08,
  emissive = '#000000',
  emissiveIntensity = 0,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    emissive,
    emissiveIntensity,
  });
}

function createAnimeFaceTexture(
  pal: FighterPalette,
  mood: 'calm' | 'fierce' | 'hit',
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;

  // Soft warm skin gradient
  const skinGrad = ctx.createRadialGradient(128, 128, 28, 128, 132, 136);
  skinGrad.addColorStop(0, pal.skin);
  skinGrad.addColorStop(0.85, pal.skin);
  skinGrad.addColorStop(1, pal.skinShadow);
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft painted cheek blush
  const drawBlush = (cx: number) => {
    const bg = ctx.createRadialGradient(cx, 162, 4, cx, 162, 26);
    bg.addColorStop(0, pal.blush);
    bg.addColorStop(1, 'rgba(255,150,160,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.ellipse(cx, 162, 26, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(56);
  drawBlush(200);

  if (mood === 'hit') {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(62, 112); ctx.lineTo(94, 130); ctx.lineTo(62, 148); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(194, 112); ctx.lineTo(162, 130); ctx.lineTo(194, 148); ctx.stroke();
    ctx.fillStyle = '#c44d52';
    ctx.beginPath(); ctx.ellipse(128, 186, 18, 14, 0, 0, Math.PI * 2); ctx.fill();
  } else {
    const drawEye = (cx: number) => {
      // Sclera
      ctx.fillStyle = '#fffaf7';
      ctx.beginPath(); ctx.ellipse(cx, 126, 26, 25, 0, 0, Math.PI * 2); ctx.fill();
      // Gradient iris
      const ig = ctx.createLinearGradient(cx, 104, cx, 148);
      ig.addColorStop(0, pal.ink);
      ig.addColorStop(0.55, pal.eye);
      ig.addColorStop(1, '#ffffff');
      ctx.fillStyle = ig;
      ctx.beginPath(); ctx.ellipse(cx, 128, 18, 21, 0, 0, Math.PI * 2); ctx.fill();
      // Pupil
      ctx.fillStyle = pal.ink;
      ctx.beginPath(); ctx.ellipse(cx, 129, 9, 11, 0, 0, Math.PI * 2); ctx.fill();
      // Specular highlight
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(cx - 7, 118, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 8, 138, 3, 0, Math.PI * 2); ctx.fill();
      // Upper lash line
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(cx, 130, 27, Math.PI * 1.12, Math.PI * 1.88); ctx.stroke();
    };
    drawEye(82);
    drawEye(174);

    ctx.strokeStyle = pal.hairShadow;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    if (mood === 'fierce') {
      ctx.beginPath(); ctx.moveTo(56, 84); ctx.lineTo(106, 98); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(200, 84); ctx.lineTo(150, 98); ctx.stroke();
      ctx.fillStyle = '#c44f59';
      ctx.beginPath(); ctx.ellipse(128, 186, 20, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff2f0';
      ctx.fillRect(114, 176, 28, 6);
    } else {
      ctx.beginPath(); ctx.moveTo(58, 92); ctx.quadraticCurveTo(82, 82, 106, 92); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(150, 92); ctx.quadraticCurveTo(174, 82, 198, 92); ctx.stroke();
      ctx.strokeStyle = '#b85c66';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(128, 178, 14, 0.2, Math.PI - 0.2); ctx.stroke();
    }
  }

  // Smooth soft framing bangs
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(256, 0);
  ctx.lineTo(256, 92);
  ctx.quadraticCurveTo(220, 48, 190, 74);
  ctx.quadraticCurveTo(160, 26, 128, 68);
  ctx.quadraticCurveTo(96, 24, 66, 74);
  ctx.quadraticCurveTo(36, 48, 0, 92);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export class Fighter3DRig {
  public readonly root = new THREE.Group();
  public readonly slot: number;
  public readonly fighterId: FighterId;

  private readonly hips = new THREE.Group();
  private readonly torso = new THREE.Group();
  private readonly headPivot = new THREE.Group();
  private readonly leftArmPivot = new THREE.Group();
  private readonly rightArmPivot = new THREE.Group();
  private readonly leftLegPivot = new THREE.Group();
  private readonly rightLegPivot = new THREE.Group();
  private readonly sashPivot = new THREE.Group();
  private readonly weaponMount = new THREE.Group();
  private readonly leftWeaponMount = new THREE.Group();

  private readonly shadowMesh: THREE.Mesh;
  private readonly auraRing: THREE.Mesh;
  private readonly targetRing: THREE.Mesh;
  private readonly overheadBarGroup = new THREE.Group();
  private readonly hpFillMesh: THREE.Mesh;
  private readonly headFrontMat: THREE.MeshStandardMaterial;
  private readonly faceTextures: Record<'calm' | 'fierce' | 'hit', THREE.CanvasTexture>;
  private readonly bodyFlashMaterials: THREE.MeshStandardMaterial[] = [];
  private readonly baseEmissives: number[] = [];
  private readonly weaponGlowMat: THREE.MeshStandardMaterial;
  private orbitAccent: THREE.Group | null = null;
  private readonly disposables: Array<{ dispose: () => void }> = [];

  constructor(slot: number, fighterId: FighterId, isSoftwareGl: boolean) {
    this.slot = slot;
    this.fighterId = fighterId;
    const spec = FIGHTERS[fighterId];
    const pal = spec.palette;

    this.root.rotation.order = 'YXZ';
    const modelWrap = new THREE.Group();
    modelWrap.rotation.y = Math.PI / 2; // authored facing +Z, rotated so local +X is forward
    this.root.add(modelWrap);

    this.hips.position.set(0, 0.9, 0);
    modelWrap.add(this.hips);

    const outfitMat = makeMat(pal.outfitMain, 0.72, 0.06);
    const outfitShadowMat = makeMat(pal.outfitShadow, 0.8, 0.04);
    const accentMat = makeMat(pal.accent, 0.42, 0.22);
    const goldMat = makeMat('#e8bc58', 0.22, 0.92);
    const sashMat = makeMat(pal.sash, 0.72, 0.08);
    const pantsMat = makeMat(pal.pants, 0.8, 0.04);
    const bootMat = makeMat('#292026', 0.52, 0.16);
    const skinMat = makeMat(pal.skin, 0.62, 0.02);
    const hairMat = makeMat(pal.hair, 0.68, 0.08);
    const hairLightMat = makeMat(pal.hairLight, 0.54, 0.12);
    const weaponMat = makeMat(
      pal.weaponMain,
      0.18,
      ['katana', 'dualblade', 'greatsword', 'twinaxes'].includes(spec.weaponType) ? 0.92 : 0.48,
      pal.aura,
      0.14,
    );
    this.weaponGlowMat = weaponMat;

    [
      outfitMat, outfitShadowMat, accentMat, goldMat, sashMat,
      pantsMat, bootMat, skinMat, hairMat, hairLightMat, weaponMat,
    ].forEach((m) => {
      this.bodyFlashMaterials.push(m);
      this.baseEmissives.push(m.emissiveIntensity);
      this.disposables.push(m);
    });

    const addBox = (
      parent: THREE.Object3D,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const geo = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (!isSoftwareGl) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      parent.add(mesh);
      this.disposables.push(geo);
      return mesh;
    };

    const addCyl = (
      parent: THREE.Object3D,
      rt: number,
      rb: number,
      h: number,
      segs: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (!isSoftwareGl) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      parent.add(mesh);
      this.disposables.push(geo);
      return mesh;
    };

    const addSphere = (
      parent: THREE.Object3D,
      r: number,
      wSeg: number,
      hSeg: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      sx = 1,
      sy = 1,
      sz = 1,
    ) => {
      const geo = new THREE.SphereGeometry(r, wSeg, hSeg);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      if (!isSoftwareGl) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      parent.add(mesh);
      this.disposables.push(geo);
      return mesh;
    };

    const addCapsule = (
      parent: THREE.Object3D,
      r: number,
      len: number,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
    ) => {
      const geo = new THREE.CapsuleGeometry(r, len, 6, 12);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      if (!isSoftwareGl) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
      parent.add(mesh);
      this.disposables.push(geo);
      return mesh;
    };

    // === SMOOTH SCULPTED 3D TORSO & ARMOR ===
    this.torso.position.set(0, 0.08, 0);
    this.hips.add(this.torso);

    addCyl(this.torso, 0.30, 0.23, 0.62, 16, outfitMat, 0, 0.32, 0).scale.set(1.06, 1, 0.68);
    // Curved chest plate / diagonal wuxia lapel trim
    addBox(this.torso, 0.16, 0.44, 0.06, accentMat, 0.09, 0.35, 0.19).rotation.z = -0.34;
    addBox(this.torso, 0.15, 0.42, 0.05, outfitShadowMat, -0.09, 0.35, 0.18).rotation.z = 0.34;
    // Sculpted collar ring
    addCyl(this.torso, 0.23, 0.28, 0.12, 16, accentMat, 0, 0.63, 0);
    // Rounded sculpted shoulder pauldrons
    addSphere(this.torso, 0.17, 14, 12, accentMat, -0.34, 0.56, 0, 1.05, 0.78, 1.15);
    addSphere(this.torso, 0.17, 14, 12, accentMat, 0.34, 0.56, 0, 1.05, 0.78, 1.15);
    addCyl(this.torso, 0.18, 0.19, 0.05, 14, goldMat, -0.35, 0.52, 0).rotation.z = 0.25;
    addCyl(this.torso, 0.18, 0.19, 0.05, 14, goldMat, 0.35, 0.52, 0).rotation.z = -0.25;
    // Obi sash + gilded buckle
    addCyl(this.torso, 0.28, 0.30, 0.16, 16, sashMat, 0, 0.02, 0).scale.set(1.08, 1, 0.72);
    addSphere(this.torso, 0.085, 12, 10, goldMat, 0, 0.03, 0.21, 1.25, 0.9, 0.6);

    this.sashPivot.position.set(0, 0.02, -0.19);
    this.torso.add(this.sashPivot);
    addBox(this.sashPivot, 0.16, 0.56, 0.04, sashMat, -0.09, -0.24, -0.06).rotation.z = -0.14;
    addBox(this.sashPivot, 0.15, 0.50, 0.04, accentMat, 0.09, -0.21, -0.08).rotation.z = 0.16;

    // Smooth hakama skirt / hip guards
    addCyl(this.hips, 0.32, 0.38, 0.30, 16, pantsMat, 0, -0.06, 0).scale.set(1.08, 1, 0.74);
    addSphere(this.hips, 0.16, 12, 10, accentMat, -0.33, -0.08, 0, 0.65, 1.2, 1.05);
    addSphere(this.hips, 0.16, 12, 10, accentMat, 0.33, -0.08, 0, 0.65, 1.2, 1.05);

    // Orbiting energy beads / spirit orbs for mystic & heavyweight roles!
    if (['heugun', 'myeongwol', 'eunha', 'jinmu'].includes(fighterId)) {
      const grp = new THREE.Group();
      grp.position.set(0, 0.52, 0);
      const bGeo = new THREE.SphereGeometry(0.068, 12, 10);
      this.disposables.push(bGeo);
      const count = fighterId === 'eunha' ? 6 : 8;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const m = new THREE.Mesh(bGeo, i % 2 === 0 ? goldMat : weaponMat);
        m.position.set(Math.cos(a) * 0.52, Math.sin(a * 2) * 0.08, Math.sin(a) * 0.46);
        grp.add(m);
      }
      this.torso.add(grp);
      this.orbitAccent = grp;
    }

    // === SMOOTH 3D ANIME HEAD & ALL 15 HEADGEAR ===
    this.headPivot.position.set(0, 0.68, 0);
    this.torso.add(this.headPivot);

    this.faceTextures = {
      calm: createAnimeFaceTexture(pal, 'calm'),
      fierce: createAnimeFaceTexture(pal, 'fierce'),
      hit: createAnimeFaceTexture(pal, 'hit'),
    };
    this.headFrontMat = new THREE.MeshStandardMaterial({
      map: this.faceTextures.calm,
      roughness: 0.58,
      metalness: 0.02,
    });
    this.disposables.push(
      this.faceTextures.calm, this.faceTextures.fierce, this.faceTextures.hit, this.headFrontMat,
    );

    // Smooth sculpted spherical head + curved painted face front
    addSphere(this.headPivot, 0.30, 20, 16, skinMat, 0, 0.30, 0, 1.04, 0.96, 0.98);
    const faceGeo = new THREE.PlaneGeometry(0.46, 0.46);
    const faceMesh = new THREE.Mesh(faceGeo, this.headFrontMat);
    faceMesh.position.set(0, 0.29, 0.285);
    this.headPivot.add(faceMesh);
    this.disposables.push(faceGeo);

    // Smooth layered hair crown, sheen ring & side locks
    addSphere(this.headPivot, 0.325, 20, 14, hairMat, 0, 0.38, -0.04, 1.04, 0.88, 1.02);
    addSphere(this.headPivot, 0.28, 16, 12, hairLightMat, 0, 0.52, -0.02, 1.05, 0.36, 0.95);
    addCapsule(this.headPivot, 0.072, 0.30, hairMat, -0.29, 0.22, 0.14);
    addCapsule(this.headPivot, 0.072, 0.30, hairMat, 0.29, 0.22, 0.14);

    this.buildHeadgear(spec.headgear, pal, hairMat, hairLightMat, accentMat, goldMat, sashMat, addBox, addCyl);

    // === SMOOTH SCULPTED ARMS ===
    this.leftArmPivot.position.set(-0.39, 0.52, 0);
    this.torso.add(this.leftArmPivot);
    addCapsule(this.leftArmPivot, 0.10, 0.28, outfitMat, -0.03, -0.19, 0);
    addCyl(this.leftArmPivot, 0.115, 0.105, 0.09, 14, goldMat, -0.03, -0.34, 0);
    addSphere(this.leftArmPivot, 0.09, 12, 10, skinMat, -0.03, -0.44, 0.02);

    this.rightArmPivot.position.set(0.39, 0.52, 0);
    this.torso.add(this.rightArmPivot);
    addCapsule(this.rightArmPivot, 0.10, 0.28, outfitMat, 0.03, -0.19, 0);
    addCyl(this.rightArmPivot, 0.115, 0.105, 0.09, 14, goldMat, 0.03, -0.34, 0);
    addSphere(this.rightArmPivot, 0.09, 12, 10, skinMat, 0.03, -0.44, 0.02);

    // === WEAPON MOUNTS (Supports all 10 Weapon Types!) ===
    this.weaponMount.position.set(0.05, -0.45, 0.1);
    this.rightArmPivot.add(this.weaponMount);
    this.leftWeaponMount.position.set(-0.05, -0.45, 0.1);
    this.leftArmPivot.add(this.leftWeaponMount);

    this.buildWeapon(spec.weaponType, weaponMat, accentMat, goldMat, sashMat, addBox, addCyl);

    // === SMOOTH SCULPTED LEGS & BOOTS ===
    this.leftLegPivot.position.set(-0.17, -0.1, 0);
    this.hips.add(this.leftLegPivot);
    addCapsule(this.leftLegPivot, 0.115, 0.38, pantsMat, 0, -0.29, 0);
    addCyl(this.leftLegPivot, 0.125, 0.115, 0.14, 14, outfitMat, 0, -0.56, 0);
    addCapsule(this.leftLegPivot, 0.105, 0.16, bootMat, 0, -0.69, 0.06).rotation.x = Math.PI / 2;

    this.rightLegPivot.position.set(0.17, -0.1, 0);
    this.hips.add(this.rightLegPivot);
    addCapsule(this.rightLegPivot, 0.115, 0.38, pantsMat, 0, -0.29, 0);
    addCyl(this.rightLegPivot, 0.125, 0.115, 0.14, 14, outfitMat, 0, -0.56, 0);
    addCapsule(this.rightLegPivot, 0.105, 0.16, bootMat, 0, -0.69, 0.06).rotation.x = Math.PI / 2;

    // === SOFT GROUND CONTACT SHADOW ===
    const shadowTex = createContactShadowTexture();
    const sGeo = new THREE.PlaneGeometry(1.75, 1.75);
    sGeo.rotateX(-Math.PI / 2);
    const sMat = new THREE.MeshBasicMaterial({
      map: shadowTex, transparent: true, depthWrite: false, opacity: 0.62,
    });
    this.shadowMesh = new THREE.Mesh(sGeo, sMat);
    this.disposables.push(shadowTex, sGeo, sMat);

    // === CRISIS / ARMOR RING ===
    const auraGeo = new THREE.RingGeometry(0.75, 1.05, 24);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: pal.aura, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    this.auraRing = new THREE.Mesh(auraGeo, auraMat);
    this.disposables.push(auraGeo, auraMat);

    // === LOCK-ON TARGET DIAMOND RING ===
    const tGeo = new THREE.RingGeometry(1.05, 1.24, 4);
    tGeo.rotateX(-Math.PI / 2);
    const tMat = new THREE.MeshBasicMaterial({
      color: '#ffdf75', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide,
    });
    this.targetRing = new THREE.Mesh(tGeo, tMat);
    this.disposables.push(tGeo, tMat);

    // === OVERHEAD ENEMY HP BAR ===
    const bgGeo = new THREE.PlaneGeometry(1.4, 0.15);
    const bgMat = new THREE.MeshBasicMaterial({ color: '#18101c', side: THREE.DoubleSide });
    const bgMesh = new THREE.Mesh(bgGeo, bgMat);
    const fillGeo = new THREE.PlaneGeometry(1.32, 0.095);
    fillGeo.translate(0.66, 0, 0);
    const fillMat = new THREE.MeshBasicMaterial({ color: '#ff5268', side: THREE.DoubleSide });
    this.hpFillMesh = new THREE.Mesh(fillGeo, fillMat);
    this.hpFillMesh.position.set(-0.66, 0, 0.01);
    this.overheadBarGroup.add(bgMesh, this.hpFillMesh);
    this.overheadBarGroup.visible = false;
    this.disposables.push(bgGeo, bgMat, fillGeo, fillMat);
  }

  private buildHeadgear(
    style: HeadgearStyle,
    pal: FighterPalette,
    hairMat: THREE.Material,
    hairLightMat: THREE.Material,
    accentMat: THREE.Material,
    goldMat: THREE.Material,
    sashMat: THREE.Material,
    addBox: (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh,
    addCyl: (p: THREE.Object3D, rt: number, rb: number, h: number, segs: number, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh,
  ): void {
    switch (style) {
      case 'sakuraPin':
        addBox(this.headPivot, 0.28, 0.56, 0.22, hairMat, 0, 0.22, -0.4).rotation.x = 0.26;
        addBox(this.headPivot, 0.2, 0.2, 0.14, accentMat, -0.32, 0.5, 0.18);
        addBox(this.headPivot, 0.09, 0.09, 0.16, goldMat, -0.32, 0.5, 0.2);
        addBox(this.headPivot, 0.34, 0.12, 0.12, sashMat, 0, 0.48, -0.32);
        break;
      case 'headband':
        addBox(this.headPivot, 0.18, 0.28, 0.18, hairMat, -0.18, 0.68, -0.05).rotation.z = 0.38;
        addBox(this.headPivot, 0.18, 0.3, 0.18, hairMat, 0.15, 0.7, -0.02).rotation.z = -0.32;
        addBox(this.headPivot, 0.72, 0.11, 0.64, goldMat, 0, 0.44, 0.01);
        addBox(this.headPivot, 0.18, 0.14, 0.08, sashMat, 0, 0.44, 0.34);
        break;
      case 'twinBuns':
        addBox(this.headPivot, 0.24, 0.22, 0.24, hairMat, -0.28, 0.66, -0.04);
        addBox(this.headPivot, 0.24, 0.22, 0.24, hairMat, 0.28, 0.66, -0.04);
        addBox(this.headPivot, 0.86, 0.05, 0.05, goldMat, 0, 0.65, -0.04);
        addBox(this.headPivot, 0.09, 0.24, 0.09, accentMat, -0.42, 0.54, -0.04);
        addBox(this.headPivot, 0.09, 0.24, 0.09, accentMat, 0.42, 0.54, -0.04);
        break;
      case 'foxMask': {
        const mask = new THREE.Group();
        mask.position.set(0.2, 0.6, 0.22);
        mask.rotation.set(-0.38, 0.24, -0.22);
        const wMat = makeMat('#fff6ef', 0.45, 0.06);
        this.disposables.push(wMat);
        addBox(mask, 0.34, 0.24, 0.1, wMat, 0, 0, 0);
        addBox(mask, 0.1, 0.16, 0.08, wMat, -0.11, 0.18, 0);
        addBox(mask, 0.1, 0.16, 0.08, wMat, 0.11, 0.18, 0);
        addBox(mask, 0.1, 0.04, 0.04, accentMat, -0.09, 0.02, 0.06);
        addBox(mask, 0.1, 0.04, 0.04, accentMat, 0.09, 0.02, 0.06);
        this.headPivot.add(mask);
        addBox(this.headPivot, 0.26, 0.52, 0.22, hairMat, 0, 0.22, -0.4).rotation.x = 0.22;
        break;
      }
      case 'roninHat':
      case 'bambooHat': {
        const hatMat = makeMat(style === 'bambooHat' ? '#9e7d47' : '#261f33', 0.82, 0.06);
        this.disposables.push(hatMat);
        addCyl(this.headPivot, 0.12, 0.78, 0.3, 12, hatMat, 0, 0.66, 0);
        addCyl(this.headPivot, 0.46, 0.52, 0.06, 12, accentMat, 0, 0.58, 0);
        break;
      }
      case 'horns': {
        const hornMat = makeMat('#efe0c5', 0.4, 0.15);
        this.disposables.push(hornMat);
        addBox(this.headPivot, 0.11, 0.34, 0.11, hornMat, -0.26, 0.72, 0.08).rotation.z = 0.42;
        addBox(this.headPivot, 0.11, 0.34, 0.11, hornMat, 0.26, 0.72, 0.08).rotation.z = -0.42;
        addBox(this.headPivot, 0.72, 0.1, 0.64, accentMat, 0, 0.48, 0);
        break;
      }
      case 'sunCrown':
      case 'thunderCrown':
        addBox(this.headPivot, 0.72, 0.1, 0.64, style === 'sunCrown' ? goldMat : accentMat, 0, 0.5, 0);
        addBox(this.headPivot, 0.1, 0.32, 0.08, goldMat, 0, 0.7, 0.26);
        addBox(this.headPivot, 0.09, 0.24, 0.08, accentMat, -0.24, 0.66, 0.24).rotation.z = 0.3;
        addBox(this.headPivot, 0.09, 0.24, 0.08, accentMat, 0.24, 0.66, 0.24).rotation.z = -0.3;
        break;
      case 'featherClip':
        addBox(this.headPivot, 0.1, 0.42, 0.22, accentMat, -0.38, 0.56, -0.05).rotation.z = 0.45;
        addBox(this.headPivot, 0.08, 0.36, 0.18, hairLightMat, -0.46, 0.6, -0.05).rotation.z = 0.65;
        break;
      case 'moonVeil':
        addCyl(this.headPivot, 0.24, 0.24, 0.06, 12, goldMat, 0, 0.78, -0.1).rotation.x = Math.PI / 2;
        addBox(this.headPivot, 0.26, 0.58, 0.22, hairMat, 0, 0.2, -0.4);
        break;
      case 'talismanCap':
        addBox(this.headPivot, 0.58, 0.22, 0.54, sashMat, 0, 0.66, 0);
        addBox(this.headPivot, 0.16, 0.36, 0.04, goldMat, 0, 0.54, 0.31);
        break;
      case 'starHalo': {
        const haloGeo = new THREE.TorusGeometry(0.46, 0.035, 6, 18);
        const halo = new THREE.Mesh(haloGeo, goldMat);
        halo.position.set(0, 0.76, -0.12);
        halo.rotation.x = 0.2;
        this.headPivot.add(halo);
        this.disposables.push(haloGeo);
        break;
      }
      case 'tigerHelm':
        addBox(this.headPivot, 0.72, 0.22, 0.66, hairLightMat, 0, 0.56, 0);
        addBox(this.headPivot, 0.14, 0.18, 0.14, hairLightMat, -0.26, 0.72, 0.06);
        addBox(this.headPivot, 0.14, 0.18, 0.14, hairLightMat, 0.26, 0.72, 0.06);
        addBox(this.headPivot, 0.18, 0.12, 0.08, accentMat, 0, 0.56, 0.35);
        break;
      case 'ironBand':
        addBox(this.headPivot, 0.72, 0.11, 0.64, accentMat, 0, 0.45, 0.01);
        addBox(this.headPivot, 0.22, 0.18, 0.09, goldMat, 0, 0.45, 0.34);
        break;
    }
    void pal;
  }

  private buildWeapon(
    type: WeaponType,
    weaponMat: THREE.Material,
    accentMat: THREE.Material,
    goldMat: THREE.Material,
    sashMat: THREE.Material,
    addBox: (p: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh,
    addCyl: (p: THREE.Object3D, rt: number, rb: number, h: number, segs: number, m: THREE.Material, x: number, y: number, z: number) => THREE.Mesh,
  ): void {
    const shaftMat = makeMat('#5c3028', 0.72, 0.08);
    this.disposables.push(shaftMat);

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
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, rz);
      parent.add(m);
      this.disposables.push(geo);
      return m;
    };

    switch (type) {
      case 'katana': {
        addCyl(this.weaponMount, 0.036, 0.04, 0.34, 10, sashMat, 0, 0, -0.04).rotation.x = Math.PI / 2;
        addCyl(this.weaponMount, 0.11, 0.11, 0.04, 14, goldMat, 0, 0, 0.14).rotation.x = Math.PI / 2;
        const blade = addGeo(this.weaponMount, new THREE.BoxGeometry(0.032, 0.09, 1.38), weaponMat, 0, 0.03, 0.84, -0.03, 0, 0);
        blade.scale.set(1, 1, 1);
        addGeo(this.weaponMount, new THREE.ConeGeometry(0.048, 0.24, 4), weaponMat, 0, 0.055, 1.63, Math.PI / 2, Math.PI / 4, 0);
        break;
      }
      case 'dualblade': {
        [this.weaponMount, this.leftWeaponMount].forEach((m) => {
          addCyl(m, 0.032, 0.036, 0.26, 10, sashMat, 0, 0, -0.02).rotation.x = Math.PI / 2;
          addCyl(m, 0.08, 0.08, 0.03, 12, goldMat, 0, 0, 0.12).rotation.x = Math.PI / 2;
          addGeo(m, new THREE.BoxGeometry(0.028, 0.085, 0.96), weaponMat, 0, 0.02, 0.58);
          addGeo(m, new THREE.ConeGeometry(0.046, 0.22, 4), weaponMat, 0, 0.02, 1.15, Math.PI / 2, Math.PI / 4, 0);
        });
        break;
      }
      case 'greatsword': {
        addCyl(this.weaponMount, 0.045, 0.048, 0.44, 10, sashMat, 0, 0, -0.08).rotation.x = Math.PI / 2;
        addGeo(this.weaponMount, new THREE.TorusGeometry(0.16, 0.038, 8, 16, Math.PI), goldMat, 0, 0.02, 0.15, 0, Math.PI / 2, Math.PI / 2);
        addBox(this.weaponMount, 0.36, 0.12, 0.09, goldMat, 0, 0, 0.16);
        addGeo(this.weaponMount, new THREE.BoxGeometry(0.075, 0.26, 1.68), weaponMat, 0, 0.03, 1.0);
        addGeo(this.weaponMount, new THREE.ConeGeometry(0.135, 0.36, 4), weaponMat, 0, 0.03, 2.02, Math.PI / 2, Math.PI / 4, 0);
        break;
      }
      case 'spear': {
        addCyl(this.weaponMount, 0.038, 0.042, 2.25, 10, shaftMat, 0, 0, 0.56).rotation.x = Math.PI / 2;
        addCyl(this.weaponMount, 0.07, 0.07, 0.1, 12, goldMat, 0, 0, 1.56).rotation.x = Math.PI / 2;
        addGeo(this.weaponMount, new THREE.ConeGeometry(0.09, 0.24, 10), accentMat, 0, -0.11, 1.48, -0.25, 0, 0);
        addGeo(this.weaponMount, new THREE.ConeGeometry(0.085, 0.68, 6), weaponMat, 0, 0, 1.94, Math.PI / 2, 0, 0);
        break;
      }
      case 'gauntlets': {
        [this.leftWeaponMount, this.weaponMount].forEach((m) => {
          addGeo(m, new THREE.SphereGeometry(0.185, 14, 12), weaponMat, 0, 0, 0.04);
          addGeo(m, new THREE.TorusGeometry(0.155, 0.04, 8, 16), goldMat, 0, -0.09, 0.02, Math.PI / 2, 0, 0);
          addGeo(m, new THREE.ConeGeometry(0.045, 0.14, 6), goldMat, 0.09, 0.11, 0.14, Math.PI / 3, 0, -0.35);
          addGeo(m, new THREE.ConeGeometry(0.045, 0.14, 6), goldMat, -0.09, 0.11, 0.14, Math.PI / 3, 0, 0.35);
        });
        break;
      }
      case 'fan': {
        addCyl(this.weaponMount, 0.032, 0.038, 0.26, 8, goldMat, 0, -0.04, 0.04);
        const fanGeo = new THREE.CircleGeometry(0.56, 18, 0.18, Math.PI - 0.36);
        addGeo(this.weaponMount, fanGeo, weaponMat, 0, 0.06, 0.14, 0.08, 0, 0);
        const fanMatDouble = (weaponMat as THREE.MeshStandardMaterial);
        fanMatDouble.side = THREE.DoubleSide;
        addGeo(this.weaponMount, new THREE.TorusGeometry(0.56, 0.03, 8, 18, Math.PI - 0.36), goldMat, 0, 0.06, 0.14, 0.08, 0, 0.18);
        break;
      }
      case 'bow': {
        addGeo(this.weaponMount, new THREE.TorusGeometry(0.65, 0.052, 10, 22, Math.PI * 1.1), goldMat, 0, 0.15, 0.22, 0, Math.PI / 2, -Math.PI * 0.55);
        addCyl(this.weaponMount, 0.014, 0.014, 1.24, 6, weaponMat, 0, 0.15, 0.05);
        break;
      }
      case 'staff': {
        addCyl(this.weaponMount, 0.04, 0.044, 2.18, 12, shaftMat, 0, 0.25, 0.15).rotation.x = Math.PI / 2;
        addGeo(this.weaponMount, new THREE.TorusGeometry(0.18, 0.03, 8, 18), goldMat, 0, 0.25, 1.26, 0.35, 0.35, 0);
        addGeo(this.weaponMount, new THREE.OctahedronGeometry(0.15, 1), weaponMat, 0, 0.25, 1.26);
        break;
      }
      case 'whip': {
        addCyl(this.weaponMount, 0.036, 0.042, 0.28, 10, goldMat, 0, 0, 0.04).rotation.x = Math.PI / 2;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0.15),
          new THREE.Vector3(0.14, 0.06, 0.55),
          new THREE.Vector3(-0.08, -0.02, 0.96),
          new THREE.Vector3(0.22, -0.08, 1.38),
        ]);
        addGeo(this.weaponMount, new THREE.TubeGeometry(curve, 18, 0.026, 8, false), accentMat, 0, 0, 0);
        addGeo(this.weaponMount, new THREE.ConeGeometry(0.055, 0.22, 8), weaponMat, 0.22, -0.08, 1.44, Math.PI / 2, 0.3, 0);
        break;
      }
      case 'twinaxes': {
        [this.weaponMount, this.leftWeaponMount].forEach((m) => {
          addCyl(m, 0.032, 0.036, 0.88, 10, shaftMat, 0, 0, 0.35).rotation.x = Math.PI / 2;
          addGeo(m, new THREE.CylinderGeometry(0.26, 0.26, 0.045, 14, 1, false, -0.8, 1.6), weaponMat, 0, 0.12, 0.68, 0, Math.PI / 2, Math.PI / 2);
          addGeo(m, new THREE.SphereGeometry(0.065, 10, 8), goldMat, 0, 0.0, 0.78);
        });
        break;
      }
    }
  }

  public attachHelpers(scene: THREE.Scene): void {
    scene.add(this.root, this.shadowMesh, this.auraRing, this.targetRing, this.overheadBarGroup);
  }

  public detachHelpers(scene: THREE.Scene): void {
    scene.remove(this.root, this.shadowMesh, this.auraRing, this.targetRing, this.overheadBarGroup);
  }

  public sync(
    f: FighterState,
    camera: THREE.Camera,
    elapsed: number,
    isTarget: boolean,
    showOverheadHp: boolean,
    isRewinding: boolean,
    hideBody = false,
    isAlly = false,
  ): void {
    this.root.visible = !hideBody;
    this.shadowMesh.visible = !hideBody;
    this.auraRing.visible = !hideBody;
    this.targetRing.visible = !hideBody;

    this.root.position.set(f.x, f.y, f.z);
    this.root.rotation.y = f.yaw;

    this.shadowMesh.position.set(f.x, Math.max(0.03, f.y > 0.1 ? f.y * 0.04 + 0.03 : 0.03), f.z);
    const hScale = Math.max(0.45, 1 - Math.min(4, f.y) * 0.1);
    this.shadowMesh.scale.setScalar(hScale);
    (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = f.alive ? 0.62 * hScale : 0.28;

    const isCrisis = f.alive && f.hp <= f.maxHp * 0.4 && !f.superUsedThisRound;
    const auraMat = this.auraRing.material as THREE.MeshBasicMaterial;
    if (!hideBody && f.alive && (isCrisis || f.gauge >= f.maxGauge || f.state === 'super' || f.armorTimer > 0)) {
      this.auraRing.position.set(f.x, f.y + 0.045, f.z);
      auraMat.color.set(
        f.armorTimer > 0 ? '#f2b84b' : isCrisis ? '#ff4a6e' : FIGHTERS[f.fighterId].palette.aura,
      );
      auraMat.opacity = 0.42 + Math.sin(elapsed * 7 + f.slot) * 0.18;
      this.auraRing.scale.setScalar(1.0 + Math.sin(elapsed * 6) * 0.08);
    } else {
      auraMat.opacity = 0;
    }

    const tMat = this.targetRing.material as THREE.MeshBasicMaterial;
    if (!hideBody && isTarget && f.alive) {
      this.targetRing.position.set(f.x, f.y + 0.05, f.z);
      this.targetRing.rotation.y = elapsed * 1.4;
      tMat.opacity = 0.88;
    } else {
      tMat.opacity = 0;
    }

    this.overheadBarGroup.visible = !hideBody && showOverheadHp && f.alive;
    if (this.overheadBarGroup.visible) {
      this.overheadBarGroup.position.set(f.x, f.y + 2.55, f.z);
      this.overheadBarGroup.lookAt(camera.position);
      this.hpFillMesh.scale.x = Math.max(0.01, f.hp / f.maxHp);
      (this.hpFillMesh.material as THREE.MeshBasicMaterial).color.set(
        isAlly ? '#4ad6bd' : '#ff4d6d',
      );
    }

    if (hideBody) return;

    if (f.flashTimer > 0) {
      this.bodyFlashMaterials.forEach((m) => {
        m.emissive.set('#ffffff');
        m.emissiveIntensity = 0.9;
      });
    } else if (isRewinding) {
      this.bodyFlashMaterials.forEach((m) => {
        m.emissive.set('#5ec5d8');
        m.emissiveIntensity = 0.4;
      });
    } else {
      this.bodyFlashMaterials.forEach((m, idx) => {
        m.emissive.set(
          idx === this.bodyFlashMaterials.length - 1 ? FIGHTERS[f.fighterId].palette.aura : '#000000',
        );
        m.emissiveIntensity = this.baseEmissives[idx];
      });
    }

    const glowing =
      f.state === 'super' || f.state === 'skillQ' || f.state === 'skillF' ||
      f.state === 'skillC' || f.state === 'punch3' || f.state === 'kick3';
    this.weaponGlowMat.emissiveIntensity = glowing ? 0.82 : 0.14;

    if (this.orbitAccent) {
      this.orbitAccent.rotation.y = elapsed * 1.8;
    }

    const mood: 'calm' | 'fierce' | 'hit' =
      f.state === 'hit' || f.state === 'ko'
        ? 'hit'
        : f.state === 'idle' || f.state === 'walk' || f.state === 'victory'
          ? 'calm'
          : 'fierce';
    this.headFrontMat.map = this.faceTextures[mood];

    this.applyPose(f, elapsed);
  }

  private applyPose(f: FighterState, elapsed: number): void {
    const t = f.stateTime;
    const w = f.animTime;
    this.hips.position.set(0, 0.9, 0);
    this.hips.rotation.set(0, 0, 0);
    this.torso.rotation.set(0, 0, 0);
    this.headPivot.rotation.set(0, 0, 0);
    this.leftArmPivot.rotation.set(0, 0, 0);
    this.rightArmPivot.rotation.set(0, 0, 0);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);
    this.weaponMount.rotation.set(0, 0, 0);
    this.sashPivot.rotation.x = 0.25 + Math.sin(w * 6) * 0.14;

    switch (f.state) {
      case 'idle': {
        const b = Math.sin(w * 4.2);
        this.hips.position.y = 0.88 + b * 0.03;
        this.torso.rotation.x = 0.04;
        this.rightArmPivot.rotation.set(-0.65, -0.25, -0.18);
        this.leftArmPivot.rotation.set(-0.4, 0.25, 0.22);
        break;
      }
      case 'walk': {
        const s = Math.sin(w * 12);
        this.hips.position.y = 0.88 + Math.abs(Math.cos(w * 12)) * 0.065;
        this.torso.rotation.x = 0.18;
        this.leftLegPivot.rotation.x = s * 0.78;
        this.rightLegPivot.rotation.x = -s * 0.78;
        this.leftArmPivot.rotation.x = -s * 0.55;
        this.rightArmPivot.rotation.x = s * 0.45 - 0.45;
        this.sashPivot.rotation.x = 0.8 + s * 0.15;
        break;
      }
      case 'dash':
        this.hips.position.y = 0.78;
        this.torso.rotation.x = 0.62;
        this.leftArmPivot.rotation.x = 1.05;
        this.rightArmPivot.rotation.x = 0.92;
        this.leftLegPivot.rotation.x = -0.5;
        this.rightLegPivot.rotation.x = 0.52;
        this.sashPivot.rotation.x = 1.35;
        break;
      case 'jump':
        this.hips.position.y = 0.95;
        this.torso.rotation.x = 0.14;
        this.leftLegPivot.rotation.x = -0.55;
        this.rightLegPivot.rotation.x = 0.42;
        this.leftArmPivot.rotation.x = -0.8;
        this.rightArmPivot.rotation.x = -0.6;
        break;
      case 'block':
        this.hips.position.y = 0.8;
        this.torso.rotation.x = -0.14;
        this.leftArmPivot.rotation.set(-1.3, 0.6, 0.35);
        this.rightArmPivot.rotation.set(-1.35, -0.55, -0.3);
        break;
      case 'punch1': {
        const p = Math.min(1, t / 0.25);
        const s = Math.sin(p * Math.PI);
        const lunge = Math.sin(p * Math.PI * 0.9);
        this.hips.position.set(0, 0.86 - 0.06 * s, 0.22 * lunge);
        this.torso.rotation.set(0.28 * s, -0.82 * s, -0.1 * s);
        this.rightArmPivot.rotation.set(-1.95 * s - 0.3, -0.38 * s, -0.25 * s);
        this.leftArmPivot.rotation.set(-0.6 + 0.85 * s, 0.4, 0.35);
        this.weaponMount.rotation.x = -0.45 * s;
        this.rightLegPivot.rotation.x = 0.4 * s;
        this.leftLegPivot.rotation.x = -0.35 * s;
        break;
      }
      case 'punch2': {
        const p = Math.min(1, t / 0.29);
        const s = Math.sin(p * Math.PI);
        this.hips.position.set(0, 0.84, 0.26 * s);
        this.torso.rotation.set(0.26 * s, 0.95 * s, 0.12 * s);
        this.leftArmPivot.rotation.set(-2.0 * s - 0.25, 0.55 * s, 0.42 * s);
        this.rightArmPivot.rotation.set(-1.3, -1.05 * s, -0.35);
        this.leftLegPivot.rotation.x = 0.45 * s;
        this.rightLegPivot.rotation.x = -0.42 * s;
        break;
      }
      case 'punch3': {
        const p = Math.min(1, t / 0.4);
        const s = Math.sin(p * Math.PI);
        this.hips.position.set(0, 0.9 + s * 0.42, 0.32 * s);
        this.torso.rotation.set(-0.36 * s, -0.85 * s, 0.14 * s);
        this.rightArmPivot.rotation.set(-2.95 * s, 0.2 * s, -0.32);
        this.leftArmPivot.rotation.set(0.85 * s, 0.3, 0.45);
        this.weaponMount.rotation.x = -0.68 * s;
        this.rightLegPivot.rotation.x = -0.6 * s;
        this.leftLegPivot.rotation.x = 0.45 * s;
        break;
      }
      case 'kick1': {
        // Crisp left-hand strike / reverse slash with firm lunge
        const p = Math.min(1, t / 0.27);
        const s = Math.sin(p * Math.PI);
        this.hips.position.set(0, 0.86, 0.22 * s);
        this.torso.rotation.set(0.24 * s, 0.86 * s, 0.1 * s);
        this.leftArmPivot.rotation.set(-2.05 * s - 0.2, 0.45 * s, 0.36 * s);
        this.rightArmPivot.rotation.set(-0.55 + 0.65 * s, -0.35, -0.3);
        this.leftLegPivot.rotation.x = 0.35 * s;
        this.rightLegPivot.rotation.x = -0.32 * s;
        break;
      }
      case 'kick2': {
        // Sweeping right-hand diagonal slash / cross strike
        const p = Math.min(1, t / 0.34);
        const s = Math.sin(p * Math.PI);
        this.hips.position.set(0, 0.85, 0.26 * s);
        this.torso.rotation.set(0.22 * s, -0.95 * s, -0.14 * s);
        this.rightArmPivot.rotation.set(-2.1 * s - 0.2, -0.55 * s, -0.45 * s);
        this.leftArmPivot.rotation.set(-0.7, 0.4, 0.32);
        this.weaponMount.rotation.x = -0.52 * s;
        this.rightLegPivot.rotation.x = 0.4 * s;
        this.leftLegPivot.rotation.x = -0.38 * s;
        break;
      }
      case 'kick3': {
        // Heavy left-hand rising finisher with shoulder twist
        const p = Math.min(1, t / 0.42);
        const s = Math.sin(p * Math.PI);
        this.hips.position.set(0, 0.9 + s * 0.24, 0.28 * s);
        this.torso.rotation.set(-0.28 * s, 0.92 * s, 0.14 * s);
        this.leftArmPivot.rotation.set(-2.85 * s, 0.25 * s, 0.32);
        this.rightArmPivot.rotation.set(0.45 * s, -0.3, -0.4);
        this.leftLegPivot.rotation.x = -0.4 * s;
        this.rightLegPivot.rotation.x = 0.38 * s;
        break;
      }
      case 'airAttack': {
        // Crisp right-hand aerial downward chop
        const s = Math.sin(Math.min(1, t / 0.32) * Math.PI);
        this.torso.rotation.x = 0.48 * s;
        this.rightArmPivot.rotation.set(-2.15 * s, 0, -0.38);
        this.leftArmPivot.rotation.set(-0.35, 0.25, 0.45);
        this.weaponMount.rotation.x = -0.45 * s;
        this.rightLegPivot.rotation.x = -0.35 * s;
        this.leftLegPivot.rotation.x = 0.45 * s;
        break;
      }
      case 'skillQ': {
        const s = Math.sin(Math.min(1, t / 0.42) * Math.PI);
        this.hips.position.set(0, 0.78, 0.38 * s);
        this.torso.rotation.set(0.62 * s, -0.55 * s, 0);
        this.rightArmPivot.rotation.set(-1.95 * s, 0.1, -0.2);
        this.leftArmPivot.rotation.set(1.15 * s, 0, 0.45);
        this.weaponMount.rotation.x = -0.35 * s;
        this.sashPivot.rotation.x = 1.6;
        break;
      }
      case 'skillF': {
        const s = Math.sin(Math.min(1, t / 0.4) * Math.PI);
        this.hips.position.set(0, 0.85, 0.18 * s);
        this.torso.rotation.x = 0.32 * s;
        this.rightArmPivot.rotation.set(-1.82 * s - 0.25, -0.15, -0.2);
        this.leftArmPivot.rotation.set(-1.72 * s - 0.15, 0.15, 0.2);
        break;
      }
      case 'skillC':
        this.hips.position.y = 0.9 + Math.sin(t * 14) * 0.18;
        this.hips.rotation.y = t * 22;
        this.torso.rotation.x = 0.24;
        this.rightArmPivot.rotation.set(-1.6, -0.7, -1.25);
        this.leftArmPivot.rotation.set(-1.1, 0.7, 1.15);
        this.rightLegPivot.rotation.x = -1.05;
        break;
      case 'super': {
        const p = Math.min(1, t / 0.92);
        const burst = Math.sin(p * Math.PI);
        this.hips.position.y = 0.94 + burst * 0.45;
        this.hips.rotation.y = p * Math.PI * 4;
        this.torso.rotation.x = 0.35 * burst;
        this.rightArmPivot.rotation.set(-2.35 * burst, 0, -0.85 + Math.sin(t * 36) * 0.85);
        this.leftArmPivot.rotation.set(-2.15 * burst, 0, 0.85 - Math.sin(t * 36) * 0.85);
        this.weaponMount.rotation.x = -0.55 * burst;
        break;
      }
      case 'hit':
        this.torso.rotation.x = -0.62;
        this.headPivot.rotation.x = -0.35;
        this.rightArmPivot.rotation.set(-0.5, 0, -0.75);
        this.leftArmPivot.rotation.set(-0.5, 0, 0.75);
        this.hips.position.set(0, 0.82, -0.18);
        break;
      case 'ko':
        this.hips.position.y = 0.28;
        this.hips.rotation.x = -Math.PI / 2 + 0.1;
        this.leftArmPivot.rotation.z = 1.2;
        this.rightArmPivot.rotation.z = -1.2;
        break;
      case 'victory':
        this.hips.position.y = 0.9 + Math.abs(Math.sin(elapsed * 5)) * 0.08;
        this.rightArmPivot.rotation.set(-2.4, 0, -0.2);
        break;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
