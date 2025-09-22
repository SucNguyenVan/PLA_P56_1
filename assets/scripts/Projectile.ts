// assets/scripts/Projectile.ts
import { _decorator, Component, Node, Vec3 } from 'cc';
import { ZombieTarget } from './ZombieTarget';
const { ccclass, property } = _decorator;

@ccclass('Projectile')
export class Projectile extends Component {
  @property({ tooltip: 'px/s' }) speed = 600;
  @property({ tooltip: 'sát thương' }) damage = 10;
  @property({ tooltip: 'Bán kính chạm mục tiêu (px)' }) hitRadius = 6;
  @property({ tooltip: 'Tự hủy sau (s)' }) maxLife = 5;

  target: ZombieTarget | null = null;

  private _life = 0;
  private _tmpQ = new Vec3(); // vị trí mục tiêu mỗi frame

  setTarget(t: ZombieTarget) { this.target = t; }

  update(dt: number) {
    this._life += dt;
    if (this._life > this.maxLife) { this.node.destroy(); return; }

    const t = this.target;
    if (!t || !t.node.isValid || t.isDead) { this.node.destroy(); return; }

    // LẤY VỊ TRÍ "CỐ ĐỊNH" TRÊN ZOMBIE mỗi frame
    const q = t.getHitWorldPos(this._tmpQ);

    const p = this.node.worldPosition;
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
    const dist = Math.hypot(dx, dy, dz);
    const step = this.speed * dt;

    if (dist <= step + this.hitRadius) {
      t.takeDamage(this.damage);
      this.node.destroy();
      return;
    }

    const inv = 1 / dist;
    this.node.setWorldPosition(
      p.x + dx * inv * step,
      p.y + dy * inv * step,
      p.z + dz * inv * step
    );
  }
}
