// assets/scripts/FlowerSpineMulti.ts
// Cocos Creator 3.x

import { _decorator, Component, Node, Label, Vec3 } from 'cc';
import { sp } from 'cc';  // <-- đúng: dùng namespace sp từ 'cc'
const { ccclass, property } = _decorator;

@ccclass('FlowerSpineMulti')
export class FlowerSpineMulti extends Component {
  @property({ type: [Node], tooltip: 'Kéo 5 node Lv1..Lv5 (mỗi node có sp.Skeleton)' })
  levelNodes: Node[] = [];

  @property({ type: [String], tooltip: 'Tên anim idle từng level (để trống = "idle")' })
  idleAnimByLevel: string[] = [];

  @property({ type: [String], tooltip: 'Tên anim bắn 1 lần (optional) từng level' })
  shootAnimByLevel: string[] = [];

  @property(Label) levelLabel: Label | null = null;

  @property({ tooltip: 'Level hiện tại (1..maxLevel)' }) level = 1;
  @property({ tooltip: 'Cấp tối đa' }) maxLevel = 5;

  private _baseScale = new Vec3(1, 1, 1);

  onLoad() {
    this._baseScale.set(this.node.scale);
    this.setLevel(this.level);
  }

  /** Bật đúng skeleton theo cấp & play idle */
  public setLevel(lv: number) {
    this.level = Math.min(this.maxLevel, Math.max(1, lv));

    for (let i = 0; i < this.levelNodes.length; i++) {
      const n = this.levelNodes[i];
      if (!n) continue;
      const on = i === this.level - 1;
      n.active = on;
      if (on) {
        const sk = n.getComponent(sp.Skeleton);
        if (sk) {
          const idle = this.idleAnimByLevel[i] || 'idle';
          sk.setAnimation(0, idle, true);
        }
      }
    }
    if (this.levelLabel) this.levelLabel.string = `Level ${this.level}`;
  }

  /** Nâng cấp khi merge */
  public upgrade() {
    if (this.level < this.maxLevel) this.setLevel(this.level + 1);
  }

  /** Bắn 1 lần rồi về idle */
  public playShootOnce() {
    const idx = this.level - 1;
    const n = this.levelNodes[idx];
    if (!n) return;
    const sk = n.getComponent(sp.Skeleton);
    if (!sk) return;

    const idle = this.idleAnimByLevel[idx] || 'idle';
    const shoot = this.shootAnimByLevel[idx];

    if (shoot && shoot.length > 0) {
      sk.setAnimation(0, shoot, false);
      sk.addAnimation(0, idle, true, 0);
    } else {
      sk.setAnimation(0, idle, true);
    }
  }

  /** Lật trái/phải bằng scaleX của node cha (không méo) */
  public setFacingLeft(left: boolean) {
    const sx = Math.abs(this._baseScale.x) * (left ? -1 : 1);
    this.node.setScale(sx, this._baseScale.y, this._baseScale.z);
  }
}
