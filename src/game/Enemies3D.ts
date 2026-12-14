import * as THREE from 'three';
import { Enemy } from '../types/game';

export interface EnemyMeshWrapper {
  data: Enemy;
  group: THREE.Group;
  eyeLight?: THREE.PointLight;
  headMesh?: THREE.Mesh;
  shieldMesh?: THREE.Mesh;
  healthBarObj?: THREE.Object3D;
  healthBarFill?: THREE.Mesh;
  hitFlashTimer: number;
  deathAnimTimer: number;
  // Specific component references for new enemy types
  sniperLaserLine?: THREE.Line;
  kamikazeCore?: THREE.Mesh;
  kamikazePulseTimer?: number;
  medicRotor?: THREE.Group;
  healingBeamMesh?: THREE.Mesh;
  stealthMaterials?: THREE.Material[];
}

const sharedArmorMats: Record<string, THREE.MeshStandardMaterial> = {};
function getSharedArmorMat(key: string, color: number): THREE.MeshStandardMaterial {
  if (!sharedArmorMats[key]) {
    sharedArmorMats[key] = new THREE.MeshStandardMaterial({
      color,
      metalness: 0.85,
      roughness: 0.3,
    });
  }
  return sharedArmorMats[key];
}

const sharedJointMat = new THREE.MeshStandardMaterial({
  color: 0x2e3846,
  metalness: 0.6,
  roughness: 0.5,
});

const sharedVisorMats: Record<number, THREE.MeshBasicMaterial> = {};
function getSharedVisorMat(color: number): THREE.MeshBasicMaterial {
  if (!sharedVisorMats[color]) {
    sharedVisorMats[color] = new THREE.MeshBasicMaterial({ color });
  }
  return sharedVisorMats[color];
}

const sharedShieldEnergyMat = new THREE.MeshStandardMaterial({
  color: 0x00f0ff,
  emissive: 0x00a8cc,
  emissiveIntensity: 0.65,
  metalness: 0.2,
  roughness: 0.15,
  transparent: true,
  opacity: 0.45,
  depthWrite: false,
});

const sharedStealthBladeMat = new THREE.MeshBasicMaterial({ color: 0xaa22ff });
const sharedKamikazeCoreMat = new THREE.MeshBasicMaterial({ color: 0xff4400, wireframe: true });
const sharedMedicRingMat = new THREE.MeshStandardMaterial({
  color: 0x00ff88,
  metalness: 0.8,
  emissive: 0x005522,
});

const sharedBgBarMat = new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide });
const sharedFillBarMats: Record<number, THREE.MeshBasicMaterial> = {};
function getSharedFillBarMat(color: number): THREE.MeshBasicMaterial {
  if (!sharedFillBarMats[color]) {
    sharedFillBarMats[color] = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  }
  return sharedFillBarMats[color];
}

const sharedBgBarGeomNormal = new THREE.PlaneGeometry(1.2, 0.12);
const sharedBgBarGeomBoss = new THREE.PlaneGeometry(1.2 * 1.8, 0.12 * 1.5);
const sharedFillBarGeomNormal = new THREE.PlaneGeometry(1.16, 0.09);
sharedFillBarGeomNormal.translate(0.58, 0, 0);
const sharedFillBarGeomBoss = new THREE.PlaneGeometry(1.16 * 1.8, 0.09 * 1.5);
sharedFillBarGeomBoss.translate(0.58 * 1.8, 0, 0);

const _bulletForward = new THREE.Vector3(0, 0, -1);

export function createEnemyModel(enemy: Enemy): EnemyMeshWrapper {
  const group = new THREE.Group();
  group.position.set(enemy.x, enemy.y, enemy.z);
  group.name = `enemy_${enemy.id}`;

  let eyeLight: THREE.PointLight | undefined;
  let headMesh: THREE.Mesh | undefined;
  let shieldMesh: THREE.Mesh | undefined;
  let sniperLaserLine: THREE.Line | undefined;
  let kamikazeCore: THREE.Mesh | undefined;
  let medicRotor: THREE.Group | undefined;
  let healingBeamMesh: THREE.Mesh | undefined;
  const stealthMaterials: THREE.Material[] = [];

  const isBoss = enemy.type === 'titan_boss';
  const scale = isBoss ? 2.8 : enemy.type === 'heavy' ? 1.6 : enemy.type === 'kamikaze' ? 0.75 : 1.1;

  // Shared materials eliminate redundant GPU shader program compilations & allow batching
  const armorColor = enemy.type === 'kamikaze' ? 0x2a1515 : enemy.type === 'support_medic' ? 0x112824 : 0x181c24;
  const armorMat = getSharedArmorMat(enemy.type, armorColor);
  const jointMat = sharedJointMat;

  const visorColor =
    enemy.type === 'titan_boss'
      ? 0xff0044
      : enemy.type === 'kamikaze'
      ? 0xff5500
      : enemy.type === 'support_medic'
      ? 0x00ff88
      : enemy.type === 'stealth'
      ? 0x9933ff
      : enemy.type === 'sniper'
      ? 0xff0033
      : 0xff1e00;

  const visorMat = getSharedVisorMat(visorColor);

  // -------------------------------------------------------------
  // BRANCH BY ENEMY ARCHETYPE
  // -------------------------------------------------------------

  if (enemy.type === 'kamikaze') {
    // =========================================================
    // KAMIKAZE (自爆爬行蛛機) - Spherical arachnid explosive drone
    // =========================================================
    // Central bomb sphere
    const bombGeom = new THREE.SphereGeometry(0.55 * scale, 16, 16);
    const bombMat = new THREE.MeshStandardMaterial({
      color: 0x331008,
      metalness: 0.9,
      roughness: 0.2,
    });
    const bombMesh = new THREE.Mesh(bombGeom, bombMat);
    bombMesh.position.y = 0.6 * scale;
    bombMesh.castShadow = true;
    group.add(bombMesh);
    headMesh = bombMesh; // Treat bomb center as weak point

    // Pulsing glowing explosive core
    const coreGeom = new THREE.IcosahedronGeometry(0.35 * scale, 1);
    kamikazeCore = new THREE.Mesh(coreGeom, sharedKamikazeCoreMat);
    kamikazeCore.position.set(0, 0.6 * scale, 0);
    group.add(kamikazeCore);

    // 4 Quadruped Arachnid articulated legs
    for (let legIdx = 0; legIdx < 4; legIdx++) {
      const legAngle = (legIdx * Math.PI) / 2 + Math.PI / 4;
      const legGroup = new THREE.Group();
      legGroup.position.set(0, 0.5 * scale, 0);
      legGroup.rotation.y = legAngle;

      // Upper leg
      const upperLegGeom = new THREE.CylinderGeometry(0.06 * scale, 0.05 * scale, 0.7 * scale, 8);
      upperLegGeom.rotateZ(Math.PI / 3);
      const upperLeg = new THREE.Mesh(upperLegGeom, jointMat);
      upperLeg.position.set(0.35 * scale, 0.15 * scale, 0);
      legGroup.add(upperLeg);

      // Lower leg digging claw
      const clawGeom = new THREE.ConeGeometry(0.06 * scale, 0.7 * scale, 8);
      clawGeom.rotateZ(-Math.PI / 6);
      const claw = new THREE.Mesh(clawGeom, armorMat);
      claw.position.set(0.65 * scale, -0.3 * scale, 0);
      legGroup.add(claw);

      group.add(legGroup);
    }
  } else if (enemy.type === 'support_medic') {
    // =========================================================
    // SUPPORT MEDIC (奈米維修信標機) - Aerial hovering repair drone
    // =========================================================
    const hoverGroup = new THREE.Group();
    hoverGroup.position.y = 1.6 * scale; // Hovers at eye level

    // Main central chassis
    const bodyGeom = new THREE.OctahedronGeometry(0.48 * scale, 1);
    const body = new THREE.Mesh(bodyGeom, armorMat);
    body.castShadow = true;
    hoverGroup.add(body);
    headMesh = body;

    // Glowing medical green reactor
    const medCoreGeom = new THREE.SphereGeometry(0.24 * scale, 12, 12);
    const medCore = new THREE.Mesh(medCoreGeom, visorMat);
    hoverGroup.add(medCore);

    // Twin horizontal rotating anti-grav rings
    medicRotor = new THREE.Group();
    const ringGeom = new THREE.TorusGeometry(0.65 * scale, 0.04 * scale, 8, 24);
    const ring1 = new THREE.Mesh(ringGeom, sharedMedicRingMat);
    ring1.rotation.x = Math.PI / 2;
    medicRotor.add(ring1);
    hoverGroup.add(medicRotor);

    // Healing nanite emitter dish below
    const dishGeom = new THREE.ConeGeometry(0.25 * scale, 0.3 * scale, 12);
    dishGeom.rotateX(Math.PI);
    const dish = new THREE.Mesh(dishGeom, jointMat);
    dish.position.set(0, -0.4 * scale, 0);
    hoverGroup.add(dish);

    group.add(hoverGroup);
  } else if (enemy.type === 'stealth') {
    // =========================================================
    // STEALTH (光學迷彩幽靈機) - Shimmering semi-transparent infiltrator
    // =========================================================
    const cloakMat = new THREE.MeshStandardMaterial({
      color: 0x3b1f6e,
      emissive: 0x4c1d95,
      emissiveIntensity: 0.45,
      metalness: 0.35,
      roughness: 0.2,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });
    stealthMaterials.push(cloakMat);

    // Slender Torso
    const torsoGeom = new THREE.BoxGeometry(0.6 * scale, 0.85 * scale, 0.35 * scale);
    const torso = new THREE.Mesh(torsoGeom, cloakMat);
    torso.position.y = 1.2 * scale;
    group.add(torso);

    // Sleek faceted head
    const stealthHeadGeom = new THREE.ConeGeometry(0.25 * scale, 0.45 * scale, 6);
    stealthHeadGeom.rotateX(-Math.PI / 4);
    headMesh = new THREE.Mesh(stealthHeadGeom, cloakMat);
    headMesh.position.set(0, 1.8 * scale, 0.05 * scale);
    group.add(headMesh);

    // Shimmering Violet Eye Visor
    const stealthVisorGeom = new THREE.BoxGeometry(0.3 * scale, 0.04 * scale, 0.05 * scale);
    const stealthVisor = new THREE.Mesh(stealthVisorGeom, visorMat);
    stealthVisor.position.set(0, 1.75 * scale, 0.2 * scale);
    group.add(stealthVisor);

    // Dual Glowing Plasma Blades
    [-0.45 * scale, 0.45 * scale].forEach((sideX) => {
      const bladeGeom = new THREE.BoxGeometry(0.04 * scale, 0.7 * scale, 0.08 * scale);
      bladeGeom.rotateX(Math.PI / 3);
      const blade = new THREE.Mesh(bladeGeom, sharedStealthBladeMat);
      blade.position.set(sideX, 1.0 * scale, 0.4 * scale);
      group.add(blade);
    });

    // Legs
    [-0.2 * scale, 0.2 * scale].forEach((legX) => {
      const legGeom = new THREE.CylinderGeometry(0.06 * scale, 0.04 * scale, 0.8 * scale, 8);
      const leg = new THREE.Mesh(legGeom, cloakMat);
      leg.position.set(legX, 0.5 * scale, 0);
      group.add(leg);
    });
  } else if (enemy.type === 'sniper') {
    // =========================================================
    // SNIPER (暗影狙擊機) - High-vantage tall chassis with long sniper cannon
    // =========================================================
    // Tall Slender Torso
    const torsoGeom = new THREE.BoxGeometry(0.55 * scale, 1.0 * scale, 0.4 * scale);
    const torso = new THREE.Mesh(torsoGeom, armorMat);
    torso.position.y = 1.35 * scale;
    torso.castShadow = true;
    group.add(torso);

    // Sensor Head with Target Scanner Antennas
    const headGeom = new THREE.BoxGeometry(0.35 * scale, 0.3 * scale, 0.5 * scale);
    headMesh = new THREE.Mesh(headGeom, armorMat);
    headMesh.position.set(0, 1.95 * scale, 0);
    headMesh.castShadow = true;
    group.add(headMesh);

    // Monocular sniper scope lens
    const lensGeom = new THREE.CylinderGeometry(0.1 * scale, 0.1 * scale, 0.15 * scale, 12);
    lensGeom.rotateX(Math.PI / 2);
    const lens = new THREE.Mesh(lensGeom, visorMat);
    lens.position.set(0, 1.95 * scale, 0.3 * scale);
    group.add(lens);

    // Sensor antenna
    const antGeom = new THREE.CylinderGeometry(0.02 * scale, 0.02 * scale, 0.5 * scale, 6);
    const ant = new THREE.Mesh(antGeom, jointMat);
    ant.position.set(0.15 * scale, 2.25 * scale, -0.1 * scale);
    group.add(ant);

    // Heavy High-Velocity Anti-Materiel Rail Sniper Rifle on right arm
    const rifleBarrelGeom = new THREE.CylinderGeometry(0.06 * scale, 0.06 * scale, 1.5 * scale, 10);
    rifleBarrelGeom.rotateX(Math.PI / 2);
    const rifleBarrel = new THREE.Mesh(rifleBarrelGeom, jointMat);
    rifleBarrel.position.set(0.42 * scale, 1.45 * scale, 0.8 * scale);
    group.add(rifleBarrel);

    const rifleMuzzleGeom = new THREE.BoxGeometry(0.12 * scale, 0.12 * scale, 0.25 * scale);
    const rifleMuzzle = new THREE.Mesh(rifleMuzzleGeom, armorMat);
    rifleMuzzle.position.set(0.42 * scale, 1.45 * scale, 1.55 * scale);
    group.add(rifleMuzzle);

    // Visible red targeting guide laser line (aims towards player)
    const lineGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.42 * scale, 1.45 * scale, 1.6 * scale),
      new THREE.Vector3(0.42 * scale, 1.45 * scale, 35 * scale),
    ]);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xff0033,
      transparent: true,
      opacity: 0.65,
    });
    sniperLaserLine = new THREE.Line(lineGeom, lineMat);
    group.add(sniperLaserLine);

    // Slender Tripod / Biped legs
    [-0.22 * scale, 0.22 * scale].forEach((legX) => {
      const legGeom = new THREE.CylinderGeometry(0.07 * scale, 0.06 * scale, 0.9 * scale, 8);
      const leg = new THREE.Mesh(legGeom, jointMat);
      leg.position.set(legX, 0.55 * scale, 0);
      group.add(leg);
    });
  } else {
    // =========================================================
    // STANDARD / ASSAULT / SHIELD / HEAVY / TITAN BOSS
    // =========================================================
    // 1. Torso / Chassis
    const torsoGeom = new THREE.BoxGeometry(0.7 * scale, 0.9 * scale, 0.5 * scale);
    const torso = new THREE.Mesh(torsoGeom, armorMat);
    torso.position.y = 1.2 * scale;
    torso.castShadow = true;
    group.add(torso);

    // Core energy reactor in chest
    const coreGeom = new THREE.SphereGeometry(0.18 * scale, 12, 12);
    const coreMesh = new THREE.Mesh(coreGeom, visorMat);
    coreMesh.position.set(0, 1.2 * scale, 0.26 * scale);
    group.add(coreMesh);

    // 2. Head / Sensor Turret
    const headGeom = new THREE.BoxGeometry(0.45 * scale, 0.35 * scale, 0.45 * scale);
    headMesh = new THREE.Mesh(headGeom, armorMat);
    headMesh.position.set(0, 1.8 * scale, 0);
    headMesh.castShadow = true;
    group.add(headMesh);

    // Visor Eye
    const visorGeom = new THREE.BoxGeometry(0.35 * scale, 0.08 * scale, 0.05 * scale);
    const visor = new THREE.Mesh(visorGeom, visorMat);
    visor.position.set(0, 1.8 * scale, 0.23 * scale);
    group.add(visor);

    // 3. Arms / Weapons
    [-0.55 * scale, 0.55 * scale].forEach((sideX) => {
      const shoulderGeom = new THREE.BoxGeometry(0.28 * scale, 0.25 * scale, 0.35 * scale);
      const shoulder = new THREE.Mesh(shoulderGeom, armorMat);
      shoulder.position.set(sideX, 1.5 * scale, 0);
      group.add(shoulder);

      const armGeom = new THREE.CylinderGeometry(0.08 * scale, 0.08 * scale, 0.7 * scale, 12);
      armGeom.rotateX(Math.PI / 2);
      const arm = new THREE.Mesh(armGeom, jointMat);
      arm.position.set(sideX, 1.2 * scale, 0.35 * scale);
      group.add(arm);

      const tipGeom = new THREE.CylinderGeometry(0.09 * scale, 0.09 * scale, 0.15 * scale, 12);
      tipGeom.rotateX(Math.PI / 2);
      const tip = new THREE.Mesh(tipGeom, armorMat);
      tip.position.set(sideX, 1.2 * scale, 0.7 * scale);
      group.add(tip);
    });

    // 4. Force Shield for Shield Bot & Boss
    if (enemy.type === 'shield' || isBoss) {
      const sGeom = new THREE.BoxGeometry(1.6 * scale, 1.6 * scale, 0.06);
      shieldMesh = new THREE.Mesh(sGeom, sharedShieldEnergyMat);
      shieldMesh.position.set(0, 1.3 * scale, 0.7 * scale);
      group.add(shieldMesh);
    }

    // 5. Legs
    [-0.25 * scale, 0.25 * scale].forEach((legX) => {
      const legUpperGeom = new THREE.CylinderGeometry(0.09 * scale, 0.09 * scale, 0.6 * scale, 10);
      const legUpper = new THREE.Mesh(legUpperGeom, jointMat);
      legUpper.position.set(legX, 0.6 * scale, 0);
      group.add(legUpper);

      const footGeom = new THREE.BoxGeometry(0.2 * scale, 0.12 * scale, 0.35 * scale);
      const foot = new THREE.Mesh(footGeom, armorMat);
      foot.position.set(legX, 0.06 * scale, 0.06 * scale);
      group.add(foot);
    });
  }

  // -------------------------------------------------------------
  // Floating 3D Health Bar Billboard
  // -------------------------------------------------------------
  const barY =
    isBoss ? 3.4 * scale : enemy.type === 'kamikaze' ? 1.4 : enemy.type === 'support_medic' ? 2.4 : 2.3 * scale;
  const healthBarGroup = new THREE.Group();
  healthBarGroup.position.set(0, barY, 0);

  const bgBar = new THREE.Mesh(isBoss ? sharedBgBarGeomBoss : sharedBgBarGeomNormal, sharedBgBarMat);
  healthBarGroup.add(bgBar);

  const fillBarColor =
    isBoss
      ? 0xff0055
      : enemy.type === 'kamikaze'
      ? 0xff6600
      : enemy.type === 'support_medic'
      ? 0x00ff88
      : enemy.type === 'stealth'
      ? 0xbf55ec
      : 0x00f0ff;

  const healthBarFill = new THREE.Mesh(
    isBoss ? sharedFillBarGeomBoss : sharedFillBarGeomNormal,
    getSharedFillBarMat(fillBarColor)
  );
  healthBarFill.position.set(-0.58 * (isBoss ? 1.8 : 1), 0, 0.002);
  healthBarGroup.add(healthBarFill);

  group.add(healthBarGroup);

  return {
    data: enemy,
    group,
    eyeLight,
    headMesh,
    shieldMesh,
    healthBarObj: healthBarGroup,
    healthBarFill,
    hitFlashTimer: 0,
    deathAnimTimer: 0,
    sniperLaserLine,
    kamikazeCore,
    medicRotor,
    healingBeamMesh,
    stealthMaterials,
  };
}

// Shared geometry & materials for enemy laser bolts to prevent runtime WebGL reallocations
const sharedLaserGeom = new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6);
sharedLaserGeom.rotateX(Math.PI / 2);

const laserMaterials: Record<number, THREE.MeshBasicMaterial> = {
  0xff1e00: new THREE.MeshBasicMaterial({ color: 0xff1e00 }),
  0xaa22ff: new THREE.MeshBasicMaterial({ color: 0xaa22ff }),
  0xff0044: new THREE.MeshBasicMaterial({ color: 0xff0044 }),
  0xff1144: new THREE.MeshBasicMaterial({ color: 0xff1144 }),
};

function getLaserMaterial(color: number): THREE.MeshBasicMaterial {
  if (!laserMaterials[color]) {
    laserMaterials[color] = new THREE.MeshBasicMaterial({ color });
  }
  return laserMaterials[color];
}

// Laser Projectile Mesh for Enemy Attacks
export interface EnemyLaserBullet {
  mesh: THREE.Mesh;
  direction: THREE.Vector3;
  speed: number;
  damage: number;
  distanceTraveled: number;
  maxDistance: number;
  active: boolean;
}

export class LaserBulletPool {
  public bullets: EnemyLaserBullet[] = [];
  private scene: THREE.Scene;

  constructor(scene: THREE.Scene, size: number = 45) {
    this.scene = scene;
    for (let i = 0; i < size; i++) {
      const mesh = new THREE.Mesh(sharedLaserGeom, laserMaterials[0xff1e00]);
      mesh.visible = false;
      this.scene.add(mesh);
      this.bullets.push({
        mesh,
        direction: new THREE.Vector3(),
        speed: 38,
        damage: 15,
        distanceTraveled: 0,
        maxDistance: 75,
        active: false,
      });
    }
  }

  public fire(
    startPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    damage: number = 15,
    color: number = 0xff1144,
    speed: number = 38
  ): EnemyLaserBullet | null {
    const b = this.bullets.find((bullet) => !bullet.active);
    if (!b) return null;

    b.active = true;
    b.damage = damage;
    b.speed = speed;
    b.distanceTraveled = 0;
    b.maxDistance = 75;
    b.mesh.material = getLaserMaterial(color);
    b.mesh.position.copy(startPos);
    b.direction.subVectors(targetPos, startPos).normalize();
    b.mesh.quaternion.setFromUnitVectors(_bulletForward, b.direction);
    b.mesh.visible = true;
    return b;
  }

  public dispose() {
    this.bullets.forEach((b) => {
      this.scene.remove(b.mesh);
    });
    this.bullets = [];
  }
}

export function createLaserBullet(
  startPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  damage: number = 15,
  color: number = 0xff1144,
  speed: number = 38
): EnemyLaserBullet {
  const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
  const mat = getLaserMaterial(color);
  const mesh = new THREE.Mesh(sharedLaserGeom, mat);
  mesh.position.copy(startPos);
  mesh.quaternion.setFromUnitVectors(_bulletForward, dir);

  return {
    mesh,
    direction: dir,
    speed,
    damage,
    distanceTraveled: 0,
    maxDistance: 75,
    active: true,
  };
}
