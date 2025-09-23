// assets/scripts/HitPointCircleFx.ts
import { _decorator, Component, Node, Graphics, Color, UIOpacity } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('HitPointCircleFx')
export class HitFxSprite extends Component {
  @property({ tooltip: 'Bán kính bắt đầu (px)' }) startRadius = 6;
  @property({ tooltip: 'Bán kính kết thúc (px)' }) endRadius = 24;
  @property({ tooltip: 'Độ dày nét (px)' }) lineWidth = 4;
  @property({ tooltip: 'Màu vòng tròn' }) color: Color = new Color(255, 255, 0, 255);
  @property({ tooltip: 'Thời gian hiệu ứng (s)' }) duration = 0.25;
  @property({ tooltip: 'Đưa FX lên trên cùng trong HitPoint' }) alwaysOnTop = true;

  private _fxNode!: Node;       // node con nằm dưới HitPoint (bị Mask cắt)
  private _g!: Graphics;
  private _op!: UIOpacity;
  private _elapsed = 0;
  private _playing = false;

  onLoad() {
    // đảm bảo có 1 node con để vẽ (nằm trong Mask)
    const name = '__CircleFX__';
    this._fxNode = this.node.getChildByName(name) ?? new Node(name);
    if (!this._fxNode.parent) this.node.addChild(this._fxNode);

    this._g = this._fxNode.getComponent(Graphics) || this._fxNode.addComponent(Graphics);
    this._op = this._fxNode.getComponent(UIOpacity) || this._fxNode.addComponent(UIOpacity);
    this._op.opacity = 0;
    this._g.clear();
  }

  /** Gọi khi trúng đạn */
  public playOnce() {
    if (this.alwaysOnTop && this._fxNode.parent) {
      this._fxNode.setSiblingIndex(this._fxNode.parent.children.length - 1);
    }
    this._elapsed = 0;
    this._playing = true;
    this._op.opacity = 255;
    this._g.clear();
    this._drawCircle(this.startRadius);
  }

  update(dt: number) {
    if (!this._playing) return;
    this._elapsed += dt;
    const t = Math.min(1, this._elapsed / Math.max(0.0001, this.duration)); // 0..1
    const r = this.startRadius + (this.endRadius - this.startRadius) * t;

    this._op.opacity = 255 * (1 - t);
    this._g.clear();
    this._drawCircle(r);

    if (t >= 1) {
      this._playing = false;
      this._g.clear();
      this._op.opacity = 0;
    }
  }

  private _drawCircle(radius: number) {
    this._g.lineWidth = this.lineWidth;
    this._g.strokeColor = this.color;
    this._g.circle(0, 0, radius);
    this._g.stroke();
  }
}
