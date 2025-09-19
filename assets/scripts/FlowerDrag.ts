// assets/scripts/FlowerDrag.ts
import { _decorator, Component, Node, EventTouch, UITransform, Vec3 } from "cc";
import { Board } from "./Board";
import { GridSlot } from "./GridSlot";
import { FlowerSpineMulti } from "./FlowerSpineMulti";
const { ccclass, property } = _decorator;

@ccclass("FlowerDrag")
export class FlowerDrag extends Component {
  @property({ type: FlowerSpineMulti }) flower!: FlowerSpineMulti;
  @property({ type: Board }) board!: Board;

  @property liftScale = 1.05;
  @property liftYOffset = 0;
  @property highlightWhileDragging = true;

  private _dragging = false;
  private _origScale = new Vec3(1, 1, 1);
  private _origSibling = 0;
  private _hoverSlot: GridSlot | null = null;

  onLoad() {
    // Nếu chưa kéo tham chiếu, tự lấy component FlowerSpineMulti trên chính node
    if (!this.flower) this.flower = this.getComponent(FlowerSpineMulti)!;
  }

  onEnable() {
    this.node.on(Node.EventType.TOUCH_START, this._onStart, this);
    this.node.on(Node.EventType.TOUCH_MOVE, this._onMove, this);
    this.node.on(Node.EventType.TOUCH_END, this._onEnd, this);
    this.node.on(Node.EventType.TOUCH_CANCEL, this._onEnd, this);
  }
  onDisable() {
    this.node.off(Node.EventType.TOUCH_START, this._onStart, this);
    this.node.off(Node.EventType.TOUCH_MOVE, this._onMove, this);
    this.node.off(Node.EventType.TOUCH_END, this._onEnd, this);
    this.node.off(Node.EventType.TOUCH_CANCEL, this._onEnd, this);
  }

  private _onStart(ev: EventTouch) {
    if (!this.flower || !this.board) return;

    this._dragging = true;
    this._origScale.set(this.node.scale);
    this._origSibling = this.node.getSiblingIndex();
    this.node.setSiblingIndex(this.node.parent!.children.length - 1);

    if (this.liftScale !== 1)
      this.node.setScale(
        this._origScale.x * this.liftScale,
        this._origScale.y * this.liftScale,
        this._origScale.z
      );
    if (this.liftYOffset !== 0) {
      const p = this.node.position;
      this.node.setPosition(p.x, p.y + this.liftYOffset, p.z);
    }

    this._moveToTouch(ev);
    this._updateHoverSlot();
  }

  private _onMove(ev: EventTouch) {
    if (!this._dragging) return;
    this._moveToTouch(ev);
    this._updateHoverSlot();
  }

  private _onEnd(_: EventTouch) {
    if (!this._dragging) return;
    this._dragging = false;

    this.node.setScale(this._origScale);
    this.node.setSiblingIndex(this._origSibling);

    if (this._hoverSlot) {
      this._hoverSlot.setHighlight(false);
      this._hoverSlot = null;
    }
    console.log("on end")
    this.board.tryPlaceOrMerge(this.flower, this.node.worldPosition);
  }

  // ---------- helpers ----------
  private _moveToTouch(ev: EventTouch) {
    // getUILocation() -> Vec2  ; convertToNodeSpaceAR() cần Vec3
    const ui = this.node.parent!.getComponent(UITransform)!;
    const p2 = ev.getUILocation(); // Vec2
    const p3 = new Vec3(p2.x, p2.y, 0); // nâng lên Vec3
    const lp = ui.convertToNodeSpaceAR(p3); // Vec3
    this.node.setPosition(lp.x, lp.y, 0);
  }

  private _updateHoverSlot() {
    if (!this.highlightWhileDragging) return;
    const slot = this.board.findNearestSlot(this.node.worldPosition);
    if (slot !== this._hoverSlot) {
      if (this._hoverSlot) this._hoverSlot.setHighlight(false);
      if (slot) slot.setHighlight(true);
      this._hoverSlot = slot;
    }
  }
}
