// assets/scripts/ZombieTarget.ts
import { _decorator, Component, Node, Vec3, Color, UITransform } from 'cc';
import { DamagePopupManager } from './DamagePopupManager';
const { ccclass, property } = _decorator;

@ccclass('ZombieTarget')
export class ZombieTarget extends Component {
  static registry = new Set<ZombieTarget>();
  static nextSpawnId = 1;

  @property({ tooltip: 'HP hiện tại' }) hp = 50;
  @property({ tooltip: 'HP tối đa' }) maxHp = 50;

  @property({ type: Node, tooltip: 'Điểm trúng đạn cố định (child). Trống = tâm' })
  hitPoint: Node | null = null;

  // === Anchor để hiện số sát thương từ mép TRÊN thanh HP ===
  @property({ type: Node, tooltip: 'Kéo node HpBar vào đây. Nếu trống sẽ dùng hitPoint/tâm zombie.' })
  damagePopupAnchor: Node | null = null;

  @property({ tooltip: 'Đẩy popup lên thêm (px) so với mép trên HpBar' })
  popupOffsetY = 6;

  // Hiệu ứng số sát thương (tuỳ chọn)
  @property({ tooltip: 'Hiện popup sát thương khi mất máu' })
  showDamagePopup = true;

  @property({ tooltip: 'Màu chữ sát thương (ruột). Viền đen do template quyết định.' })
  damagePopupColor: Color = new Color(255, 255, 255, 255);

  isDead = false;
  spawnId = 0;

  onEnable() {
    ZombieTarget.registry.add(this);
    if (this.spawnId === 0) this.spawnId = ZombieTarget.nextSpawnId++;
    this._emitHpChanged();
  }
  onDisable() { ZombieTarget.registry.delete(this); }

  /** Gây sát thương (âm = hồi máu) */
  takeDamage(dmg: number) {
    if (this.isDead) return;

    if (dmg >= 0) {
      this.hp = Math.max(0, this.hp - dmg);
      if (this.showDamagePopup) {
        const pos = this.getPopupWorldPos(ZombieTarget._tmp);
        DamagePopupManager.spawn(pos, Math.floor(dmg), this.damagePopupColor);
      }
    } else {
      // hồi máu
      this.hp = Math.min(this.maxHp, this.hp - dmg);
    }

    if (this.hp <= 0) {
      this.hp = 0;
      this.isDead = true;
      this._emitHpChanged(true);
      this.node.destroy();
      return;
    }
    this._emitHpChanged();
  }

  /** WorldPos cho đạn ngắm (hit point) */
  getHitWorldPos(out: Vec3): Vec3 {
    const n = this.hitPoint ?? this.node;
    out.set(n.worldPosition);
    return out;
  }

  /** WorldPos để popup sát thương bật ra: mép TRÊN của HpBar (nếu có), else HitPoint/tâm */
  getPopupWorldPos(out: Vec3): Vec3 {
    const n = this.damagePopupAnchor;
    if (n) {
      const ui = n.getComponent(UITransform);
      if (ui) {
        const r = ui.getBoundingBoxToWorld(); // Rect in world
        out.set(r.x + r.width / 2, r.y + r.height + this.popupOffsetY, this.node.worldPosition.z);
        return out;
      }
    }
    // fallback
    return this.getHitWorldPos(out);
  }

  private _emitHpChanged(dead = false) {
    this.node.emit('hp-changed', { hp: this.hp, maxHp: this.maxHp, dead });
  }

  static getAll(): ZombieTarget[] { return Array.from(ZombieTarget.registry); }
  private static _tmp = new Vec3();
}
