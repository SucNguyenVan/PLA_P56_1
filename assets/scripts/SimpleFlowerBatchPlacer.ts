// Cocos Creator 3.x — Đổ đúng 4 cây, MỖI CÂY được claim vào Board để snap-back hoạt động
import { _decorator, Component, Node, instantiate, UITransform, Vec3 } from 'cc';
import { FlowerSpineMulti } from './FlowerSpineMulti';
import { GridSlot } from './GridSlot';
import { Board } from './Board';
import { FlowerDrag } from './FlowerDrag';
const { ccclass, property } = _decorator;

@ccclass('SimpleFlowerBatchPlacer')
export class SimpleFlowerBatchPlacer extends Component {
  @property({ type: Node }) grid: Node | null = null;
  @property({ type: Node }) flowersParent: Node | null = null;

  @property({ type: Board, tooltip: 'Kéo Board vào đây để claim cây mới' })
  board: Board | null = null;

  @property({ type: [Node], tooltip: '4 template (inactive) – level set sẵn' })
  flowerTemplates: Node[] = [];

  @property({ tooltip: 'Bán kính xét ô đã có người (px)' })
  occupyRadius = 24;

  private _filled = false;

  onLoad() {
    // luôn ẩn template để không bị render ngay khi vào game
    for (const t of this.flowerTemplates) if (t) t.active = false;
  }

  /** Gọi MỘT LẦN sau khi hiện "Next Level" xong */
  public fillOnce() {
    if (this._filled) return;
    this._filled = true;

    this._fillInternal();

    // thông báo cho các hệ thống khác (Hand hint / BossAfterFill…)
    this.scheduleOnce(() => {
      this.node.emit('batch-placed', { count: 4 });
    }, 0);
  }

  private _fillInternal() {
    if (!this.grid || !this.flowersParent) {
      console.warn('[Placer] thiếu grid/flowersParent');
      return;
    }

    const slots = this._collectSlots();
    const empty = this._findEmptySlots(slots);

    const count = Math.min(this.flowerTemplates.length, empty.length, 4);
    const ut = this.flowersParent.getComponent(UITransform);
    const lp = new Vec3();

    for (let i = 0; i < count; i++) {
      const tpl = this.flowerTemplates[i]; if (!tpl) continue;

      const node = instantiate(tpl);
      node.active = true;
      this.flowersParent.addChild(node);

      const slotNode = empty[i];

      // đặt gần vị trí slot (chỉ để nhìn cho đúng 1 frame, claim sẽ snap lại)
      if (ut) { ut.convertToNodeSpaceAR(slotNode.worldPosition, lp); node.setPosition(lp); }
      else    { node.setWorldPosition(slotNode.worldPosition); }

      // LẤY component & GÁN BOARD CHO DRAG
      const fs = node.getComponent(FlowerSpineMulti) || node.addComponent(FlowerSpineMulti);
      const drag = node.getComponent(FlowerDrag);
      if (drag) drag.board = this.board!;

      // *** ĐĂNG KÝ VỚI BOARD: SNAPS + set “home slot” ***
      if (this.board) this.board.claimFlowerAtSlot(fs, slotNode, true);
    }
  }

  private _collectSlots(): Node[] {
    const g = this.grid!; const res: Node[] = [];
    for (const c of g.children) if (c.activeInHierarchy && c.getComponent(GridSlot)) res.push(c);
    return res.length ? res
      : g.children.filter(c => c.activeInHierarchy)
          .sort((a,b)=>a.name.localeCompare(b.name, undefined, { numeric:true }));
  }

  private _findEmptySlots(slots: Node[]): Node[] {
    const flowers = this._getAllFlowers();
    const r2 = this.occupyRadius * this.occupyRadius;
    const empty: Node[] = [];
    for (const s of slots) {
      const c = s.worldPosition;
      let occ = false;
      for (const f of flowers) {
        const p = f.node.worldPosition;
        const dx = p.x-c.x, dy = p.y-c.y, dz = p.z-c.z;
        if (dx*dx + dy*dy + dz*dz <= r2) { occ = true; break; }
      }
      if (!occ) empty.push(s);
    }
    empty.sort((a,b)=>a.name.localeCompare(b.name, undefined, { numeric:true }));
    return empty;
  }

  private _getAllFlowers(): FlowerSpineMulti[] {
    const root = this.flowersParent?.parent ?? this.node.scene ?? this.node;
    return root.getComponentsInChildren(FlowerSpineMulti).filter(c => c.node.activeInHierarchy);
  }
}
