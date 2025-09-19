// assets/scripts/Board.ts
import { _decorator, Component, Node, Vec3 } from 'cc';
import { GridSlot } from './GridSlot';
import { FlowerSpineMulti } from './FlowerSpineMulti';

const { ccclass, property } = _decorator;

type MergeEventPayload = {
  slot: Node;
  occupant: Node;     // flower đã ở sẵn slot
  newcomer: Node;     // flower vừa thả vào
  key: string;        // khóa hợp nhất (gồm loại + cấp)
  levelAfter: number; // cấp mới của occupant sau khi upgrade()
};

@ccclass('Board')
export class Board extends Component {
  @property({ type: Node, tooltip: 'Node Grid (cha các Slot)' })
  grid: Node | null = null;

  @property({ tooltip: 'Giữ nguyên Z khi snap (2D-giả-3D)' })
  keepOriginalZ = true;

  @property({ tooltip: 'Bù lệch nếu pivot flower lệch tâm' })
  snapOffset: Vec3 = new Vec3(0, 0, 0);

  @property({
    tooltip: 'Bán kính (world units) để dò người đang đứng đúng tâm slot (fallback lần đầu)',
  })
  detectRadius = 32;

  @property({ tooltip: 'Bật log debug' })
  debugLog = false;

  // Occupancy (nguồn sự thật duy nhất)
  private _slotToFlower = new Map<Node, FlowerSpineMulti>();
  private _flowerToSlot = new Map<FlowerSpineMulti, Node>();

  // ===== lifecycle =====
  start() {
    if (!this.grid) {
      console.warn('[Board] Chưa gán grid!');
      return;
    }
    // Đợi 1 frame cho transform ổn định rồi xếp & SNAP tất cả vào slot
    this.scheduleOnce(() => {
      this._layoutAllFlowersOnce();
      if (this.debugLog) this._dump('boot layout');
    }, 0);
  }

  // ===== API cho FlowerDrag =====
  public tryPlaceOrMerge(flower: FlowerSpineMulti, worldPos: Vec3): void {
    if (!this.grid) return;

    const target = this.findNearestSlot(worldPos);
    if (!target) return;

    // 1) Occupant theo map
    let occ = this._slotToFlower.get(target.node);
    // 2) Fallback: nếu map trống/đang là chính mình -> dò người đứng ngay tâm slot
    if (!occ || occ === flower) {
      const occ2 = this._detectOccupantByProximity(target.node, flower);
      if (occ2) occ = occ2;
    }

    if (occ && occ !== flower) {
      // CHỈ merge khi cùng loại + cùng cấp hiện tại
      const keyOcc = this._getMergeKey(occ);
      const keyNew = this._getMergeKey(flower);

      if (keyOcc === keyNew) {
        // === UPGRADE TẠI ĐÂY ===
        occ.upgrade(); // dùng đúng FlowerSpineMulti.upgrade()

        // Emit event kèm cấp mới
        const payload: MergeEventPayload = {
          slot: target.node,
          occupant: occ.node,
          newcomer: flower.node,
          key: keyOcc,
          levelAfter: occ.level,
        };
        if (this.debugLog) console.log('[merge emit]', payload);
        this.grid!.emit('flower-merge', payload);

        // Gỡ & xóa newcomer
        this._unclaimFlower(flower);
        if (flower.node.isValid) flower.node.destroy();

        // Đặt lại occupant về đúng tâm (phòng khi xô lệch)
        this._placeFlowerAtSlot(occ, target.node);
        return;
      }

      // Không cùng loại/cấp -> tìm slot TRỐNG gần nhất và đặt vào
      const free = this._findNearestFreeSlot(worldPos);
      if (free) this._placeFlowerAtSlot(flower, free.node);
      else if (this.debugLog) console.log('[no free slot]', flower.node.name);
      return;
    }

    // Slot trống (hoặc coi là chính mình) -> đặt vào
    this._placeFlowerAtSlot(flower, target.node);
  }

  /** Dùng cho highlight khi đang kéo */
  public findNearestSlot(worldPos: Vec3): GridSlot | null {
    const slots = this._getSlots();
    let best: GridSlot | null = null, bestD2 = Number.POSITIVE_INFINITY;
    for (const s of slots) {
      const sp = s.node.worldPosition;
      const dx = worldPos.x - sp.x, dy = worldPos.y - sp.y, dz = worldPos.z - sp.z;
      const d2 = dx*dx + dy*dy + dz*dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }

  // ===== helpers =====
  private _placeFlowerAtSlot(f: FlowerSpineMulti, slotNode: Node) {
    // Không đè người khác
    const occ = this._slotToFlower.get(slotNode);
    if (occ && occ !== f) {
      if (this.debugLog) console.log('[place blocked]', f.node.name, 'slot owned by', occ.node.name);
      return;
    }

    // Gỡ slot cũ
    const old = this._flowerToSlot.get(f);
    if (old && old !== slotNode) this._slotToFlower.delete(old);

    // Claim
    this._slotToFlower.set(slotNode, f);
    this._flowerToSlot.set(f, slotNode);

    // SNAP
    const sp = slotNode.worldPosition;
    const final = new Vec3(sp.x + this.snapOffset.x, sp.y + this.snapOffset.y, sp.z + this.snapOffset.z);
    if (this.keepOriginalZ) final.z = f.node.worldPosition.z;
    f.node.setWorldPosition(final);

    if (this.debugLog) console.log('[place]', f.node.name, '→', slotNode.name, 'pos=', final);
  }

  private _unclaimFlower(flower: FlowerSpineMulti) {
    const old = this._flowerToSlot.get(flower);
    if (old) this._slotToFlower.delete(old);
    this._flowerToSlot.delete(flower);
  }

  private _detectOccupantByProximity(slotNode: Node, exclude?: FlowerSpineMulti): FlowerSpineMulti | null {
    const center = slotNode.worldPosition;
    const r2 = this.detectRadius * this.detectRadius;

    for (const f of this._getAllFlowers()) {
      if (!f.node.activeInHierarchy) continue;
      if (exclude && f === exclude) continue;

      const claimed = this._flowerToSlot.get(f);
      if (claimed === slotNode) return f;

      const p = f.node.worldPosition;
      const dx = p.x - center.x, dy = p.y - center.y, dz = p.z - center.z;
      const d2 = dx*dx + dy*dy + dz*dz;
      if (d2 <= r2) return f;
    }
    return null;
  }

  private _findNearestFreeSlot(worldPos: Vec3): GridSlot | null {
    const slots = this._getSlots();
    let best: GridSlot | null = null, bestD2 = Number.POSITIVE_INFINITY;
    for (const s of slots) {
      if (this._slotToFlower.has(s.node)) continue;
      const sp = s.node.worldPosition;
      const dx = worldPos.x - sp.x, dy = worldPos.y - sp.y, dz = worldPos.z - sp.z;
      const d2 = dx*dx + dy*dy + dz*dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }

  private _getSlots(): GridSlot[] {
    if (!this.grid) return [];
    const res: GridSlot[] = [];
    for (const child of this.grid.children) {
      const s = child.getComponent(GridSlot);
      if (s && child.activeInHierarchy) res.push(s);
    }
    return res;
  }

  private _getAllFlowers(): FlowerSpineMulti[] {
    // Canvas là cha chung của Grid và Flowers (như hierarchy bạn gửi)
    const root = this.grid ? this.grid.parent : this.node;
    const list = (root ?? this.node).getComponentsInChildren(FlowerSpineMulti);
    return list.filter(c => c.node.activeInHierarchy);
  }

  /**
   * Khóa merge = "loại|L<level>".
   * - Loại: lấy từ FlowerSpineMulti.mergeKey (nếu bạn thêm property này), hoặc fallback = ''
   * - Level: lấy trực tiếp từ FlowerSpineMulti.level
   * => Chỉ những bông CÙNG LOẠI + CÙNG LEVEL mới merge.
   */
  private _getMergeKey(f: FlowerSpineMulti): string {
    const anyF = f as any;
    const base = String(anyF.mergeKey ?? anyF.type ?? anyF.kind ?? '');
    const lvl = typeof f.level === 'number' ? f.level : 1;
    return `${base}|L${lvl}`;
  }

  /** Bố trí & SNAP tất cả flower vào slot gần nhất còn trống khi bắt đầu */
  private _layoutAllFlowersOnce() {
    const slots = this._getSlots().map(s => s.node);
    const taken = new Set<Node>();

    const flowers = this._getAllFlowers().sort((a, b) => {
      const aw = a.node.worldPosition, bw = b.node.worldPosition;
      if (aw.x !== bw.x) return aw.x - bw.x;
      return aw.y - bw.y;
    });

    for (const f of flowers) {
      let best: Node | null = null, bestD2 = Number.POSITIVE_INFINITY;
      const p = f.node.worldPosition;

      for (const s of slots) {
        if (taken.has(s)) continue;
        const sp = s.worldPosition;
        const dx = p.x - sp.x, dy = p.y - sp.y, dz = p.z - sp.z;
        const d2 = dx*dx + dy*dy + dz*dz;
        if (d2 < bestD2) { bestD2 = d2; best = s; }
      }
      if (!best) continue;

      this._slotToFlower.set(best, f);
      this._flowerToSlot.set(f, best);
      taken.add(best);

      // SNAP
      const sp = best.worldPosition;
      const final = new Vec3(sp.x + this.snapOffset.x, sp.y + this.snapOffset.y, sp.z + this.snapOffset.z);
      if (this.keepOriginalZ) final.z = f.node.worldPosition.z;
      f.node.setWorldPosition(final);

      if (this.debugLog) console.log('[boot place]', f.node.name, '→', best.name);
    }
  }

  private _dump(tag: string) {
    console.log(`--- ${tag} ---`);
    for (const [slot, fl] of this._slotToFlower.entries()) {
      console.log(`slot ${slot.name} <- ${fl.node.name} (L${fl.level})`);
    }
  }
}
