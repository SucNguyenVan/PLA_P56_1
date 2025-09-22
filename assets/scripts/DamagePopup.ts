// assets/scripts/DamagePopup.ts
import {
  _decorator, Component, Label, LabelOutline, LabelShadow, UIOpacity, UITransform,
  Vec3, Vec2, tween, Color
} from 'cc';
const { ccclass, property } = _decorator;

@ccclass('DamagePopup')
export class DamagePopup extends Component {
  // Hiệu ứng chuyển động
  @property({ tooltip: 'Thời gian hiệu ứng (s)' }) duration = 0.8;
  @property({ tooltip: 'Bay lên (px)' }) rise = 40;
  @property({ tooltip: 'Scale bắt đầu' }) startScale = 1.0;
  @property({ tooltip: 'Scale kết thúc' }) endScale = 1.15;
  @property({ tooltip: 'Rung ngang tối đa (px)' }) jitterX = 8;

  // Style chữ
  @property({ tooltip: 'Cỡ chữ' }) fontSize = 32;
  @property({ tooltip: 'Màu chữ mặc định (nếu không truyền vào play)' })
  baseColor: Color = new Color(255, 255, 255, 255); // trắng
  @property({ tooltip: 'Màu viền' })
  outlineColor: Color = new Color(0, 0, 0, 255);    // đen
  @property({ tooltip: 'Độ dày viền' }) outlineWidth = 4;
  @property({ tooltip: 'Dùng bóng (shadow)?' }) useShadow = false;

  private _label!: Label;
  private _op!: UIOpacity;
  private _done?: () => void;

  onLoad() {
    this._label = this.getComponent(Label) || this.addComponent(Label);
    this._op    = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);

    // Style trắng + viền đen
    this._label.useSystemFont = true;
    this._label.fontSize = this.fontSize;
    this._label.lineHeight = Math.max(this.fontSize, this._label.lineHeight);
    this._label.color = this.baseColor;
    this._label.horizontalAlign = Label.HorizontalAlign.CENTER;
    this._label.verticalAlign   = Label.VerticalAlign.CENTER;
    this._label.overflow = Label.Overflow.NONE;

    const ol = this.getComponent(LabelOutline) || this.addComponent(LabelOutline);
    ol.color = this.outlineColor;
    ol.width = this.outlineWidth;

    if (this.useShadow) {
      const sh = this.getComponent(LabelShadow) || this.addComponent(LabelShadow);
      sh.color = new Color(0, 0, 0, 180);
      sh.offset = new Vec2(2, -2); // <-- Vec2 đúng chuẩn 3.6
    }
  }

  /** Hiển thị popup tại worldPos (layer = UITransform của Canvas/Effects) */
  play(amount: number, layerUI: UITransform, worldPos: Vec3, color?: Color, done?: () => void) {
    this._done = done;
    this.node.active = true;

    this._label.string = String(amount);
    this._label.color = color ?? this.baseColor;

    // đặt local pos theo layer + jitter ngang
    const lp = new Vec3();
    layerUI.convertToNodeSpaceAR(worldPos, lp);
    lp.x += (Math.random() * 2 - 1) * this.jitterX;
    this.node.setPosition(lp);

    // reset trạng thái
    this.node.setScale(this.startScale, this.startScale, 1);
    this._op.opacity = 255;

    // 3 tween song song (node pos, opacity, scale)
    let finished = 0;
    const doneOne = () => { if (++finished >= 3) { this.node.active = false; this._done?.(); } };

    tween(this.node).by(this.duration, { position: new Vec3(0, this.rise, 0) }).call(doneOne).start();
    tween(this._op).to(this.duration, { opacity: 0 }).call(doneOne).start();
    tween(this.node).to(this.duration, { scale: new Vec3(this.endScale, this.endScale, 1) }).call(doneOne).start();
  }
}
