// assets/scripts/FlowerShooter.ts
// Cocos Creator 3.x
import {
  _decorator,
  Component,
  Node,
  Vec3,
  instantiate,
} from 'cc';
import { FlowerSpineMulti } from './FlowerSpineMulti';
import { ZombieTarget } from './ZombieTarget';
import { Projectile } from './Projectile';

const { ccclass, property } = _decorator;

@ccclass('FlowerShooter')
export class FlowerShooter extends Component {
  // --- Tham chiếu tới FlowerSpineMulti (để biết level & play anim) ---
  @property(FlowerSpineMulti)
  flower: FlowerSpineMulti | null = null;

  // --- Thiết lập bắn ---
  @property({ tooltip: 'Bán kính phát hiện zombie (px)' })
  radius = 220;

  @property({ tooltip: 'Khoảng cách giữa 2 phát bắn (giây)' })
  fireInterval = 1.0;

  @property({ tooltip: 'Tốc độ đạn (px/s)' })
  projectileSpeed = 600;

  // --- Đạn theo cấp ---
  @property({ type: [Node], tooltip: 'Template đạn cho Level 1..5 (node inactive)' })
  projectileTemplates: Node[] = [];

  @property({ type: [Number], tooltip: 'Sát thương theo Level 1..5' })
  damageByLevel: number[] = [10, 15, 22, 30, 40];

  // --- Điểm xuất phát đạn & nơi gắn đạn đang bay ---
  @property({ type: Node, tooltip: 'Điểm xuất phát đạn (child của Flower). Trống = vị trí Flower' })
  muzzle: Node | null = null;

  @property({ type: Node, tooltip: 'Node cha chứa các viên đạn đang bay (vd: Canvas/Projectiles)' })
  projectileParent: Node | null = null;

  // --- Debug ---
  @property({ tooltip: 'In log debug' })
  debugLog = false;

  // --- runtime ---
  private _cd = 0;                    // cooldown
  private _tmp = new Vec3();          // dùng lại để tránh GC

  onLoad() {
    if (!this.flower) this.flower = this.getComponent(FlowerSpineMulti);
  }

  update(dt: number) {
    this._cd -= dt;
    if (this._cd > 0) return;

    const target = this._pickTarget();
    if (!target) return;

    // reset CD
    this._cd = this.fireInterval;

    // trái/phải dựa vào vị trí hitPoint của zombie
    const hitPos = target.getHitWorldPos(this._tmp);
    const left = hitPos.x < this.node.worldPosition.x;
    this.flower?.playAttackLR(left);

    // spawn đạn
    this._spawnProjectile(target);
  }

  // ====== chọn mục tiêu: zombie trong bán kính có spawnId nhỏ nhất ======
  private _pickTarget(): ZombieTarget | null {
    const all = ZombieTarget.getAll();
    if (all.length === 0) return null;

    const me = this.node.worldPosition;
    const r2 = this.radius * this.radius;

    let best: ZombieTarget | null = null;
    let bestSpawn = Number.POSITIVE_INFINITY;

    for (const z of all) {
      if (!z.node.activeInHierarchy || z.isDead) continue;
      const hp = z.getHitWorldPos(this._tmp);
      const dx = hp.x - me.x, dy = hp.y - me.y, dz = hp.z - me.z;
      const d2 = dx*dx + dy*dy + dz*dz;
      if (d2 <= r2 && z.spawnId < bestSpawn) {
        best = z; bestSpawn = z.spawnId;
      }
    }
    return best;
  }

  // ====== tạo & cấu hình viên đạn ======
  private _spawnProjectile(target: ZombieTarget) {
    const level = Math.max(1, Math.min((this.flower?.level ?? 1), this.damageByLevel.length));
    const tpl = this._getTplForLevel(level);
    if (!tpl) {
      if (this.debugLog) console.warn('[FlowerShooter] Missing projectile template for level', level);
      return;
    }

    const projNode = instantiate(tpl);
    projNode.active = true;

    // đặt vị trí xuất phát theo muzzle (world)
    const start = this.muzzle ? this.muzzle.worldPosition : this.node.worldPosition;
    projNode.setWorldPosition(start);

    // gắn vào parent chứa đạn, giữ nguyên world transform để khỏi nhận flip/scale của Flower
    const parent = this._getProjectileParent();
    projNode.setParent(parent, true);

    // cấu hình logic bay/đụng
    const proj = projNode.getComponent(Projectile) ?? projNode.addComponent(Projectile);
    proj.damage = this.damageByLevel[level - 1] ?? this.damageByLevel[0] ?? 10;
    proj.speed  = this.projectileSpeed;
    proj.setTarget(target);

    if (this.debugLog) {
      console.log(`[FlowerShooter] fire L${level} dmg=${proj.damage} from`, start, '→', target.node.name);
    }
  }

  private _getTplForLevel(level: number): Node | null {
    const i = Math.min(this.projectileTemplates.length - 1, Math.max(0, level - 1));
    return this.projectileTemplates[i] || null;
  }

  private _getProjectileParent(): Node {
    if (this.projectileParent && this.projectileParent.isValid) return this.projectileParent;
    // fallback: tìm Canvas/Projectiles nếu có
    const scene = this.node.scene;
    const canvas = scene?.getChildByName('Canvas');
    const projGroup = canvas?.getChildByName('Projectiles');
    return projGroup || this.node.parent || this.node;
  }
}
