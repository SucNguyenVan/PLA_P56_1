// assets/scripts/HandTapButtonHint.ts
import {
  _decorator, Component, Node, UIOpacity, UITransform,
  Vec3, tween, Tween, Button, UIRenderer
} from 'cc';
const { ccclass, property } = _decorator;

@ccclass('HandTapButtonHint')
export class HandTapButtonHint extends Component {
  @property({ type: Node, tooltip: 'Parent overlay để vẽ trên cùng (Canvas/Effects)' })
  overlayParent: Node | null = null;

  @property({ tooltip: 'Độ lệch so với tâm nút (đơn vị world, tính từ tâm nút)' })
  offsetFromButton: Vec3 = new Vec3(0, -20, 0);

  @property({ tooltip: 'Độ lệch khi ấn xuống (px)' })
  pressOffset: Vec3 = new Vec3(0, -10, 0);

  @property({ tooltip: 'Scale khi ấn' })
  pressScale = 0.9;

  @property({ tooltip: 'Thời gian 1 nhịp ấn (s)' })
  pressDuration = 0.12;

  @property({ tooltip: 'Dừng giữa các nhịp (s)' })
  pauseDuration = 0.35;

  @property({ tooltip: 'Debug log' }) debugLog = false;

  private _op!: UIOpacity;
  private _loop?: Tween<Node>;
  private _targetBtn: Node | null = null;
  private _unsubbed = true;

  onLoad() {
    this._op = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);
    this._op.opacity = 0;
  }
  onDisable() { this.hide(); }

  public showOn(button: Node) {
    if (!button?.isValid) return;
    this.node.active = true;
    this._targetBtn = button;

    // 1) Đẩy vào overlay & lên trên cùng
    const overlay = this.overlayParent ?? this.node.parent;
    if (overlay && this.node.parent !== overlay) this.node.setParent(overlay, true);
    const p = this.node.parent;
    if (p) this.node.setSiblingIndex(p.children.length - 1);
    const canvas = this.node.scene?.getChildByName('Canvas');
    if (canvas && overlay && overlay.parent === canvas) overlay.setSiblingIndex(canvas.children.length - 1);

    // 2) Đồng bộ LAYER theo button (rất quan trọng với Camera UI)
    this._setLayerRecursive(this.node, button.layer);

    // 3) Đặt vị trí: tâm nút + offset (world space)
    const worldCenter = new Vec3();
    const uiBtn = button.getComponent(UITransform);
    if (uiBtn) uiBtn.convertToWorldSpaceAR(Vec3.ZERO, worldCenter);
    else worldCenter.set(button.worldPosition);

    const world = new Vec3(
      worldCenter.x + this.offsetFromButton.x,
      worldCenter.y + this.offsetFromButton.y,
      worldCenter.z + this.offsetFromButton.z
    );
    this.node.setWorldPosition(world);

    // 4) Hiệu ứng tap
    this._op.opacity = 255;
    this._stopLoop();

    const pressDown = new Vec3(this.pressOffset.x, this.pressOffset.y, 0);
    const pressUp   = new Vec3(-pressDown.x, -pressDown.y, 0);

    this._loop = tween(this.node)
      .delay(this.pauseDuration)
      .by(this.pressDuration, { position: pressDown, scale: new Vec3(this.pressScale, this.pressScale, 1) })
      .by(this.pressDuration, { position: pressUp,   scale: new Vec3(1, 1, 1) })
      .union()
      .repeatForever()
      .start() as Tween<Node>;

    // 5) Ẩn khi bấm nút
    const btn = button.getComponent(Button);
    if (btn) button.on(Button.EventType.CLICK, this._onButtonPressed, this);
    else button.on(Node.EventType.TOUCH_END, this._onButtonPressed, this);
    this._unsubbed = false;

    if (this.debugLog) {
      const sr = this.node.getComponent(UIRenderer);
      console.log('[HandTap] show on', button.name,
        'layer=', this.node.layer,
        'opacity=', this._op.opacity,
        'hasSprite=', !!sr,
        'world=', world);
    }
  }

  public hide() {
    this._op.opacity = 0;
    this._stopLoop();
    if (this._targetBtn && !this._unsubbed) {
      const btn = this._targetBtn.getComponent(Button);
      if (btn) this._targetBtn.off(Button.EventType.CLICK, this._onButtonPressed, this);
      else     this._targetBtn.off(Node.EventType.TOUCH_END, this._onButtonPressed, this);
      this._unsubbed = true;
    }
    this._targetBtn = null;
  }

  private _onButtonPressed() { this.hide(); }
  private _stopLoop() { this._loop?.stop(); this._loop = undefined; }

  private _setLayerRecursive(n: Node, layer: number) {
    n.layer = layer;
    for (const c of n.children) this._setLayerRecursive(c, layer);
  }
}
