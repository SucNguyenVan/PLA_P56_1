// assets/scripts/ZombieTarget.ts
import { _decorator, Component, Node, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('ZombieTarget')
export class ZombieTarget extends Component {
  static registry = new Set<ZombieTarget>();
  static nextSpawnId = 1;

  @property({ tooltip: 'Máu hiện tại' }) hp = 50;
  @property({ tooltip: 'Máu tối đa' }) maxHp = 50;

  @property({ type: Node, tooltip: 'Điểm bị bắn cố định (child). Trống = tâm zombie' })
  hitPoint: Node | null = null;

  isDead = false;
  spawnId = 0;

  onEnable() {
    ZombieTarget.registry.add(this);
    if (this.spawnId === 0) this.spawnId = ZombieTarget.nextSpawnId++;
  }
  onDisable() { ZombieTarget.registry.delete(this); }

  takeDamage(dmg: number) {
    if (this.isDead) return;
    this.hp -= Math.max(0, dmg);
    if (this.hp <= 0) { this.isDead = true; this.node.destroy(); }
  }

  /** Lấy worldPos của hitPoint (nếu có) hoặc của chính zombie */
  getHitWorldPos(out = new Vec3()): Vec3 {
    const n = this.hitPoint ?? this.node;
    out.set(n.worldPosition);
    return out;
  }

  static getAll(): ZombieTarget[] { return Array.from(ZombieTarget.registry); }
}
