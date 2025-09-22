// assets/scripts/Projectile.ts
import { _decorator, Component, Node, Vec3 } from 'cc';
import { ZombieTarget } from './ZombieTarget';
const { ccclass, property } = _decorator;

@ccclass('Projectile')
export class Projectile extends Component {
  @property({ tooltip: 'px/s' }) speed = 600;
  @property({ tooltip: 'sát thương' }) damage = 10;

  target: ZombieTarget | null = null;
  maxLife = 5;              // tự hủy sau 5s phòng kẹt
  private _life = 0;

  setTarget(t: ZombieTarget) { this.target = t; }

  update(dt: number) {
    this._life += dt;
    if (this._life > this.maxLife) { this.node.destroy(); return; }

    const t = this.target;
    if (!t || !t.node.isValid || t.isDead) { this.node.destroy(); return; }

    const p = this.node.worldPosition;
    const q = t.node.worldPosition;
    const dir = new Vec3(q.x - p.x, q.y - p.y, q.z - p.z);
    const dist = Math.hypot(dir.x, dir.y, dir.z);
    const step = this.speed * dt;

    if (dist <= step + 4) {     // va chạm
      t.takeDamage(this.damage);
      this.node.destroy();
      return;
    }

    dir.x /= dist; dir.y /= dist; dir.z /= dist;
    this.node.setWorldPosition(p.x + dir.x * step, p.y + dir.y * step, p.z + dir.z * step);
  }
}
