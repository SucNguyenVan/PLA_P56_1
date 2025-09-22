// Cocos Creator 3.x — Vệt đuôi cho đạn vẽ bằng Graphics (UI)
// Gắn trực tiếp lên NODE ĐẠN (template). Không phụ thuộc MotionStreak.

import { _decorator, Component, Node, Vec3, UITransform, Color, Graphics } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('BulletTrailGraphics')
export class BulletTrailGraphics extends Component {
  @property({ type: Node, tooltip: 'Node cha để vẽ trail (trống = cùng parent của đạn)' })
  trailParent: Node | null = null;

  @property({ tooltip: 'Số điểm tối đa lưu lại' })
  maxPoints = 16;

  @property({ tooltip: 'Khoảng cách tối thiểu mới ghi thêm một điểm (px)' })
  minStep = 8;

  @property({ tooltip: 'Độ rộng lớn nhất ở đầu vệt (px)' })
  maxWidth = 14;

  @property({ tooltip: 'Màu vệt' })
  color: Color = new Color(120, 255, 60, 220);

  @property({ tooltip: 'Độ dài “ảo” của vệt (tăng để vệt dài hơn)' })
  lengthFactor = 1; // 1..2..3

  private _gNode: Node | null = null;
  private _g!: Graphics;
  private _ut!: UITransform;
  private _points: Vec3[] = [];
  private _lastWorld = new Vec3();

  onEnable() {
    const parent = this.trailParent || this.node.parent!;
    this._gNode = new Node('Trail');
    parent.addChild(this._gNode);
    this._g = this._gNode.addComponent(Graphics);
    this._ut = this._gNode.addComponent(UITransform);
    this._ut.setAnchorPoint(0.5, 0.5);

    this._lastWorld.set(this.node.worldPosition);
    this._points.length = 0;
  }

  onDisable() {
    if (this._gNode && this._gNode.isValid) this._gNode.destroy();
    this._gNode = null;
    this._points.length = 0;
  }

  update(_dt: number) {
    const wp = this.node.worldPosition;
    if (Vec3.distance(wp, this._lastWorld) >= this.minStep) {
      this._points.push(wp.clone());
      this._lastWorld.set(wp);
      const maxN = Math.max(2, Math.floor(this.maxPoints * this.lengthFactor));
      while (this._points.length > maxN) this._points.shift();
    }
    if (!this._gNode) return;

    this._g.clear();

    // vẽ từ đuôi -> đầu, nhỏ dần & mờ dần
    for (let i = 1; i < this._points.length; i++) {
      const t = i / (this._points.length - 1);     // 0..1
      const w = this.maxWidth * (1 - t);
      const a = Math.floor(this.color.a * (1 - t));
      this._g.lineWidth = Math.max(1, w);
      this._g.strokeColor = new Color(this.color.r, this.color.g, this.color.b, a);

      const p0 = new Vec3(); const p1 = new Vec3();
      this._ut.convertToNodeSpaceAR(this._points[i - 1], p0);
      this._ut.convertToNodeSpaceAR(this._points[i],     p1);

      this._g.moveTo(p0.x, p0.y);
      this._g.lineTo(p1.x, p1.y);
      this._g.stroke();
    }
  }
}
