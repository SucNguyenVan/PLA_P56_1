// assets/scripts/FlowerShooter.ts
import { _decorator, Component, Node, instantiate, Vec3 } from 'cc';
import { FlowerSpineMulti } from './FlowerSpineMulti';
import { ZombieTarget } from './ZombieTarget';
import { Projectile } from './Projectile';
const { ccclass, property } = _decorator;

@ccclass('FlowerShooter')
export class FlowerShooter extends Component {
  @property(FlowerSpineMulti) flower!: FlowerSpineMulti;

  @property({ tooltip: 'Bán kính phát hiện (px)' }) radius = 220;
  @property({ tooltip: 'Mỗi bao lâu bắn 1 viên (giây)' }) fireInterval = 1.0;

  @property({ type: [Node], tooltip: 'Template đạn cho Level 1..5 (node inactive)' })
  projectileTemplates: Node[] = [];

  @property({ type: [Number], tooltip: 'ATK theo Level 1..5' })
  damageByLevel: number[] = [10, 15, 22, 30, 40];

  @property({ tooltip: 'Tốc độ đạn px/s' }) projectileSpeed = 600;

  @property({ type: Node, tooltip: 'Điểm xuất phát đạn (Muzzle). Trống = vị trí Flower' })
  muzzle: Node | null = null;

  @property({ type: Node, tooltip: 'Cha chứa các viên đạn (trống = cùng parent với Flower)' })
  projectileParent: Node | null = null;

  private _cd = 0;

  onLoad() { if (!this.flower) this.flower = this.getComponent(FlowerSpineMulti)!; }

  update(dt: number) {
    this._cd -= dt;
    if (this._cd > 0) return;

    const target = this._pickTarget();
    if (!target) return;

    this._cd = this.fireInterval;

    // chọn hướng + anim trái/phải
    const left = target.node.worldPosition.x < this.node.worldPosition.x;
    this.flower?.playAttackLR(left);

    // tạo đạn
    const tpl = this._getTplForLevel(this.flower.level);
    if (!tpl) return;

    const projNode = instantiate(tpl);
    const parent = this.projectileParent || this.node.parent || this.node;
    parent.addChild(projNode);
    projNode.active = true;

    const start = this.muzzle ? this.muzzle.worldPosition : this.node.worldPosition;
    projNode.setWorldPosition(start);

    const proj = projNode.getComponent(Projectile) ?? projNode.addComponent(Projectile);
    proj.damage = this.damageByLevel[this.flower.level - 1] ?? this.damageByLevel[0] ?? 10;
    proj.speed = this.projectileSpeed;
    proj.setTarget(target);
  }

  private _pickTarget(): ZombieTarget | null {
    const r2 = this.radius * this.radius;
    let best: ZombieTarget | null = null;
    let bestSpawn = Number.POSITIVE_INFINITY;
    const me = this.node.worldPosition;

    for (const z of ZombieTarget.getAll()) {
      if (!z.node.activeInHierarchy || z.isDead) continue;
      const p = z.node.worldPosition;
      const dx = p.x - me.x, dy = p.y - me.y, dz = p.z - me.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 <= r2 && z.spawnId < bestSpawn) { best = z; bestSpawn = z.spawnId; }
    }
    return best;
  }

  private _getTplForLevel(level: number): Node | null {
    const i = Math.min(this.projectileTemplates.length - 1, Math.max(0, level - 1));
    return this.projectileTemplates[i] || null;
  }
}
