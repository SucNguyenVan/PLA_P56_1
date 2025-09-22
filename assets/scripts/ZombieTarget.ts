// assets/scripts/ZombieTarget.ts
import { _decorator, Component, Node, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('ZombieTarget')
export class ZombieTarget extends Component {
  static registry = new Set<ZombieTarget>();
  static nextSpawnId = 1;

  @property hp = 50;
  @property maxHp = 50;

  @property({ type: Node, tooltip: 'Điểm trúng đạn cố định (child). Trống = tâm' })
  hitPoint: Node | null = null;

  isDead = false;
  spawnId = 0;

  onEnable() {
    ZombieTarget.registry.add(this);
    if (this.spawnId === 0) this.spawnId = ZombieTarget.nextSpawnId++;
    // emit lần đầu để HealthBar sync
    this._emitHpChanged();
  }

  onDisable() {
    ZombieTarget.registry.delete(this);
  }

  takeDamage(dmg: number) {
    if (this.isDead) return;
    this.hp = Math.max(0, this.hp - Math.max(0, dmg));
    if (this.hp <= 0) {
      this.isDead = true;
      this._emitHpChanged(true);
      this.node.destroy(); // HealthBar là con sẽ tự bị huỷ theo
      return;
    }
    this._emitHpChanged();
  }

  getHitWorldPos(out: Vec3): Vec3 {
    const n = this.hitPoint ?? this.node;
    out.set(n.worldPosition);
    return out;
  }

  private _emitHpChanged(dead = false) {
    this.node.emit('hp-changed', { hp: this.hp, maxHp: this.maxHp, dead });
  }

  static getAll(): ZombieTarget[] { return Array.from(ZombieTarget.registry); }
}
