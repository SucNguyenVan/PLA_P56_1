// assets/scripts/Projectile.ts
// Cocos Creator 3.x — Đạn đuổi hitPoint + xoay theo hướng bay
import { _decorator, Component, Vec3 } from 'cc';
import { ZombieTarget } from './ZombieTarget';
const { ccclass, property } = _decorator;

@ccclass('Projectile')
export class Projectile extends Component {
  @property({ tooltip: 'Tốc độ (px/s)' }) speed = 600;
  @property({ tooltip: 'Sát thương' }) damage = 10;
  @property({ tooltip: 'Bán kính chạm (px)' }) hitRadius = 6;
  @property({ tooltip: 'Tự hủy sau (s)' }) maxLife = 5;

  // Xoay theo hướng bay
  @property({ tooltip: 'Xoay sprite theo hướng bay' }) faceTravelDirection = true;
  @property({ tooltip: 'Bù góc (độ). Sprite mặc định hướng +X = 0; nếu hướng lên = -90' })
  rotationOffsetDeg = 0;

  // Mất mục tiêu thì xoá ngay
  @property({ tooltip: 'Nếu mục tiêu chết/biến mất thì xoá đạn ngay' })
  despawnOnTargetLost = true;

  target: ZombieTarget | null = null;

  private _life = 0;
  private _q = new Vec3();   // vị trí hitPoint mỗi frame

  setTarget(t: ZombieTarget) { this.target = t; }

  update(dt: number) {
    this._life += dt;
    if (this._life > this.maxLife) { this._destroySelf(); return; }

    const t = this.target;

    // --- nếu mục tiêu mất/đã chết → huỷ ngay ---
    if (!t || !t.node?.isValid || t.isDead) {
      if (this.despawnOnTargetLost) { this._destroySelf(); return; }
      else return; // (tuỳ chọn) bạn có thể để nó tiếp tục bay thẳng nếu muốn
    }

    // vị trí "hitPoint" (cố định trên zombie) ở WORLD
    const q = t.getHitWorldPos(this._q);

    const p = this.node.worldPosition;
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
    const dist = Math.hypot(dx, dy, dz);
    const step = this.speed * dt;

    // xoay theo hướng bay (trên XY)
    if (this.faceTravelDirection && dist > 0.0001) {
      const deg = Math.atan2(dy, dx) * 180 / Math.PI + this.rotationOffsetDeg;
      this.node.setRotationFromEuler(0, 0, deg);
    }

    // chạm mục tiêu?
    if (dist <= step + this.hitRadius) {
      t.takeDamage(this.damage);
      this._destroySelf();
      return;
    }

    // tiến tới mục tiêu
    const inv = 1 / dist;
    this.node.setWorldPosition(
      p.x + dx * inv * step,
      p.y + dy * inv * step,
      p.z + dz * inv * step
    );
  }

  private _destroySelf() {
    if (this.node && this.node.isValid) this.node.destroy();
  }
}
