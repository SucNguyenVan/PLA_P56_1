// assets/scripts/FlowerSpineMulti.ts
import { _decorator, Component, Node, Label, Vec3 } from 'cc';
import { sp } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('FlowerSpineMulti')
export class FlowerSpineMulti extends Component {
  @property({ type: [Node], tooltip: '5 node Lv1..Lv5 (mỗi node có sp.Skeleton)' })
  levelNodes: Node[] = [];

  @property({ type: [String], tooltip: 'Idle anim từng level (rỗng = "idle")' })
  idleAnimByLevel: string[] = [];

  @property({ type: [String], tooltip: 'Attack-Left anim từng level (rỗng = "atkL")' })
  attackLeftByLevel: string[] = [];

  @property({ type: [String], tooltip: 'Attack-Right anim từng level (rỗng = "atkR")' })
  attackRightByLevel: string[] = [];

  @property(Label) levelLabel: Label | null = null;

  @property({ tooltip: 'Level hiện tại (1..maxLevel)' }) level = 1;
  @property({ tooltip: 'Cấp tối đa' }) maxLevel = 5;

  private _baseScale = new Vec3(1, 1, 1);

  onLoad() {
    this._baseScale.set(this.node.scale);
    this.setLevel(this.level);
  }

  public setLevel(lv: number) {
    this.level = Math.min(this.maxLevel, Math.max(1, lv));
    for (let i = 0; i < this.levelNodes.length; i++) {
      const n = this.levelNodes[i];
      if (!n) continue;
      const on = i === this.level - 1;
      n.active = on;
      if (on) {
        const sk = n.getComponent(sp.Skeleton);
        if (sk) sk.setAnimation(0, this.idleAnimByLevel[i] || 'idle', true);
      }
    }
    if (this.levelLabel) this.levelLabel.string = `Level ${this.level}`;
  }

  public upgrade() { if (this.level < this.maxLevel) this.setLevel(this.level + 1); }

  /** bắn 1 lần theo hướng trái/phải rồi quay lại idle */
  public playAttackLR(left: boolean) {
    const idx = this.level - 1;
    const n = this.levelNodes[idx];
    if (!n) return;
    const sk = n.getComponent(sp.Skeleton);
    if (!sk) return;

    const idle = this.idleAnimByLevel[idx] || 'idle';
    const anim = left ? (this.attackLeftByLevel[idx] || 'atkL')
                      : (this.attackRightByLevel[idx] || 'atkR');
    sk.setAnimation(0, anim, false);
    sk.addAnimation(0, idle, true, 0);
  }

  /** flip hướng mà không méo */
  public setFacingLeft(left: boolean) {
    const sx = Math.abs(this._baseScale.x) * (left ? -1 : 1);
    this.node.setScale(sx, this._baseScale.y, this._baseScale.z);
  }
}
