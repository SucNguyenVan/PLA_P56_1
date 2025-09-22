// assets/scripts/ZombieHealthBar.ts
// Thanh máu: Fill co từ TRÁI về phải theo tỉ lệ hp/maxHp

import { _decorator, Component, Node, UITransform } from 'cc';
import { ZombieTarget } from './ZombieTarget';
const { ccclass, property } = _decorator;

@ccclass('ZombieHealthBar')
export class ZombieHealthBar extends Component {
  @property({ type: ZombieTarget, tooltip: 'Zombie mục tiêu (để trống: tự tìm ở ancestor)' })
  target: ZombieTarget | null = null;

  @property({ type: Node, tooltip: 'Node phần xanh (Fill) – anchor phải để (0, 0.5)' })
  fill!: Node;

  @property({ type: Node, tooltip: 'Nền (optional, không bị thay đổi)' })
  background: Node | null = null;

  @property({ tooltip: 'Ẩn thanh máu khi đầy 100%' })
  hideWhenFull = false;

  @property({ tooltip: 'Ẩn thanh máu khi zombie chết' })
  hideOnDead = true;

  @property({ tooltip: 'Lerp mượt (0 = cập nhật ngay)' })
  lerpSpeed = 10; // /s

  private _uiFill!: UITransform;
  private _uiBar!: UITransform;     // UITransform của HpBar (node hiện đang gắn script)
  private _fullW = 0;               // chiều rộng FULL (theo HpBar)
  private _fillH = 0;
  private _leftX = 0;               // toạ độ local x tại mép trái HpBar
  private _ratioTarget = 1;
  private _ratioCurr = 1;

  onLoad() {
    if (!this.target) this.target = this._findTargetOnAncestors();

    this._uiBar = this.node.getComponent(UITransform)!;         // HpBar
    this._uiFill = this.fill.getComponent(UITransform)!;        // Fill

    // ép anchor của Fill về bên trái để co đúng hướng
    this._uiFill.setAnchorPoint(0, 0.5);

    // Dùng chiều rộng của HpBar làm “full width”
    this._fullW = this._uiBar.contentSize.width;
    this._fillH = this._uiFill.contentSize.height;

    // Tính toạ độ local của MÉP TRÁI HpBar để ghim Fill ở đó
    this._leftX = -this._fullW * this._uiBar.anchorX; // nếu anchor HpBar = 0.5 thì = -W/2

    // Đặt Fill về mép trái và set width = full
    this.fill.setPosition(this._leftX, 0, 0);
    this._uiFill.setContentSize(this._fullW, this._fillH);

    // Lắng nghe sự kiện thay đổi HP
    this.target?.node.on('hp-changed', this._onHpChanged, this);

    // Đồng bộ lần đầu
    if (this.target) {
      const r = this.target.hp / Math.max(1, this.target.maxHp);
      this._applyRatio(r, true);
    }
  }

  onDisable() {
    this.target?.node.off('hp-changed', this._onHpChanged, this);
  }

  update(dt: number) {
    if (this.lerpSpeed <= 0) return;
    const k = Math.min(1, dt * this.lerpSpeed);
    this._ratioCurr += (this._ratioTarget - this._ratioCurr) * k;
    this._applyWidth(this._ratioCurr);
  }

  // ===== helpers =====
  private _findTargetOnAncestors(): ZombieTarget | null {
    let n: Node | null = this.node;
    while (n) {
      const z = n.getComponent(ZombieTarget);
      if (z) return z;
      n = n.parent;
    }
    return null;
  }

  private _onHpChanged = (payload: { hp: number; maxHp: number; dead?: boolean }) => {
    const r = Math.max(0, Math.min(1, payload.hp / Math.max(1, payload.maxHp)));
    this._applyRatio(r, false, !!payload.dead);
  };

  private _applyRatio(r: number, immediate = false, dead = false) {
    this._ratioTarget = r;
    if (immediate || this.lerpSpeed <= 0) {
      this._ratioCurr = r;
      this._applyWidth(r);
    }
    const full = r >= 0.999;
    this.node.active = !((this.hideWhenFull && full) || (this.hideOnDead && dead));
  }

  private _applyWidth(r: number) {
    const w = Math.max(0, Math.min(this._fullW, this._fullW * r));
    // Ghim Fill ở mép trái, chỉ đổi width
    this.fill.setPosition(this._leftX, 0, 0);
    this._uiFill.setContentSize(w, this._fillH);
  }
}
