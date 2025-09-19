// assets/scripts/FlowerSnapToNearestSlot.ts
import { _decorator, Component, Node, Vec3, EventTouch } from 'cc';
const { ccclass, property, executionOrder } = _decorator;

type MergeEventPayload = {
  slot: Node;
  occupant: Node;   // flower đã ở sẵn slot
  newcomer: Node;   // flower vừa thả vào
  key: string;      // mergeKey
};

/**
 * Gắn component này lên TỪNG Flower.
 * - grid: node Grid (cha trực tiếp của các Slot).
 * - Mỗi Flower tự seed slot của chính nó nếu đang đứng gần tâm slot (không di chuyển).
 * - Khi thả tay hoặc gọi assignNearestSlot():
 *    + Nếu slot có occupant (dò bằng map hoặc khoảng cách) và key trùng -> emit 'flower-merge'
 *    + Nếu không -> tìm slot TRỐNG gần nhất và snap vào đó.
 */
@ccclass('FlowerSnapToNearestSlot')
@executionOrder(9999) // chạy muộn để vị trí đã ổn định
export class FlowerSnapToNearestSlot extends Component {
  @property({ type: Node, tooltip: 'Node Grid (cha của các Slot)' })
  grid: Node | null = null;

  @property({ tooltip: 'Giữ nguyên Z khi snap (2D-giả-3D nên bật)' })
  keepOriginalZ = true;

  @property({ tooltip: 'Khoảng cách dùng 2D (bỏ Z) khi chọn slot gần nhất' })
  use2DDistance = true;

  @property({ tooltip: 'Tự lắng nghe TOUCH_END/TOUCH_CANCEL để snap/merge' })
  autoHookTouchEnd = true;

  @property({ tooltip: 'Cho phép merge khi 2 flower cùng key ở cùng slot' })
  allowMergeSameSlot = true;

  @property({
    tooltip: 'Khóa/loại để xét merge (vd "rose-lv1"). Bỏ trống: coi như cùng loại.'
  })
  mergeKey: string = '';

  @property({
    type: Node,
    tooltip: 'Node nhận event "flower-merge". Trống -> emit lên grid.'
  })
  mergeEventTarget: Node | null = null;

  @property({
    tooltip:
      'Ngưỡng (world units) để coi Flower đang đứng đúng tâm slot (dùng khi seed & dò occupant).'
  })
  slotCenterTolerance = 24;

  @property({ tooltip: 'Bật log debug' })
  debugLog = false;

  // Slot mà flower này đang chiếm (nếu có)
  private _claimedSlot: Node | null = null;

  // ==== Registry / Occupancy (toàn cục) ====
  private static _allFlowers = new Set<FlowerSnapToNearestSlot>();
  private static _slotToFlower = new Map<Node, FlowerSnapToNearestSlot>();
  private static _flowerToSlot = new Map<FlowerSnapToNearestSlot, Node>();

  // ===== lifecycle =====
  onEnable() {
    FlowerSnapToNearestSlot._allFlowers.add(this);

    if (this.autoHookTouchEnd) {
      this.node.on(Node.EventType.TOUCH_END, this._onTouchEnd, this);
      this.node.on(Node.EventType.TOUCH_CANCEL, this._onTouchEnd, this);
    }

    // Seed occupancy RIÊNG CHO CHÍNH FLOWER NÀY, không di chuyển node
    // (chờ 1 frame để vị trí ổn định xong mới seed)
    this.scheduleOnce(() => this._seedAtCurrentPosition(), 0);
  }

  onDisable() {
    this.node.off(Node.EventType.TOUCH_END, this._onTouchEnd, this);
    this.node.off(Node.EventType.TOUCH_CANCEL, this._onTouchEnd, this);
    FlowerSnapToNearestSlot._allFlowers.delete(this);
    this.releaseSlot();
  }

  onDestroy() {
    FlowerSnapToNearestSlot._allFlowers.delete(this);
    this.releaseSlot();
  }

  // ===== Public API =====
  public assignNearestSlot(snap = true): boolean {
    if (!this.grid) {
      if (this.debugLog) console.warn('[FlowerSnap] Missing grid on', this.node.name);
      return false;
    }

    const nearest = this._findNearestSlot();
    if (!nearest) return false;

    const occupant = this._getSlotOccupant(nearest);

    if (occupant && occupant !== this) {
      // Có người ở sẵn slot
      if (this.allowMergeSameSlot && this._sameMergeKey(occupant)) {
        const target = this.mergeEventTarget || this.grid!;
        const payload: MergeEventPayload = {
          slot: nearest,
          occupant: occupant.node,
          newcomer: this.node,
          key: this.mergeKey,
        };
        if (this.debugLog) console.log('[merge emit]', payload);
        target.emit('flower-merge', payload);
        return false; // để game logic xử lý hợp nhất
      }

      // Không merge -> tìm slot TRỐNG gần nhất khác
      const free = this._findNearestFreeSlot();
      if (!free) {
        if (this.debugLog) console.log('[no free slot]', this.node.name);
        return false;
      }
      this._claimSlot(free);
      if (snap) this._snapTo(free);
      return true;
    }

    // Slot gần nhất trống (hoặc là chính slot của mình)
    this._claimSlot(nearest);
    if (snap) this._snapTo(nearest);
    return true;
  }

  public releaseSlot() {
    const slot = this._claimedSlot;
    if (slot) {
      FlowerSnapToNearestSlot._slotToFlower.delete(slot);
      FlowerSnapToNearestSlot._flowerToSlot.delete(this);
      if (this.debugLog) console.log('[release]', this.node.name, 'from', slot.name);
      this._claimedSlot = null;
    }
  }

  public getCurrentSlot(): Node | null {
    return this._claimedSlot;
  }

  // ===== Internal =====
  private _onTouchEnd(_e: EventTouch) {
    this.assignNearestSlot(true);
  }

  private _sameMergeKey(other: FlowerSnapToNearestSlot) {
    if (!this.mergeKey && !other.mergeKey) return true;
    return this.mergeKey === other.mergeKey;
  }

  private _getSlots(): Node[] {
    if (!this.grid) return [];
    return this.grid.children.filter((c) => c.activeInHierarchy);
  }

  private _findNearestSlot(): Node | null {
    const slots = this._getSlots();
    let best: Node | null = null;
    let bestD2 = Number.POSITIVE_INFINITY;

    const p = this.node.worldPosition;
    for (const s of slots) {
      const sp = s.worldPosition;
      const dx = p.x - sp.x, dy = p.y - sp.y, dz = p.z - sp.z;
      const d2 = this.use2DDistance ? dx * dx + dy * dy : dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }

  private _findNearestFreeSlot(): Node | null {
    const slots = this._getSlots();
    let best: Node | null = null;
    let bestD2 = Number.POSITIVE_INFINITY;

    const p = this.node.worldPosition;
    for (const s of slots) {
      if (FlowerSnapToNearestSlot._slotToFlower.has(s)) continue;
      const sp = s.worldPosition;
      const dx = p.x - sp.x, dy = p.y - sp.y, dz = p.z - sp.z;
      const d2 = this.use2DDistance ? dx * dx + dy * dy : dx * dx + dy * dy + dz * dz;
      if (d2 < bestD2) { bestD2 = d2; best = s; }
    }
    return best;
  }

  /** Tìm occupant của một slot: ưu tiên map, nếu chưa có thì dò theo khoảng cách. */
  private _getSlotOccupant(slot: Node): FlowerSnapToNearestSlot | null {
    const fromMap = FlowerSnapToNearestSlot._slotToFlower.get(slot);
    if (fromMap) return fromMap;

    const center = slot.worldPosition;
    const tol2 = this.slotCenterTolerance * this.slotCenterTolerance;

    for (const f of FlowerSnapToNearestSlot._allFlowers) {
      if (!f.node.activeInHierarchy || f === this) continue;

      // Nếu flower đã claim slot này → occupant chắc chắn
      if (FlowerSnapToNearestSlot._flowerToSlot.get(f) === slot) return f;

      // Nếu chưa claim, kiểm tra xem nó đang ĐỨNG SÁT tâm slot này không
      const p = f.node.worldPosition;
      const dx = p.x - center.x, dy = p.y - center.y, dz = p.z - center.z;
      const d2 = this.use2DDistance ? dx * dx + dy * dy : dx * dx + dy * dy + dz * dz;
      if (d2 <= tol2) return f;
    }
    return null;
  }

  private _claimSlot(slot: Node) {
    // Nếu slot đã bị ai claim (do race condition), giữ nguyên occupant cũ
    const current = FlowerSnapToNearestSlot._slotToFlower.get(slot);
    if (current && current !== this) {
      if (this.debugLog) console.log('[claim aborted]', this.node.name, 'slot owned by', current.node.name);
      return;
    }

    if (this._claimedSlot && this._claimedSlot !== slot) {
      FlowerSnapToNearestSlot._slotToFlower.delete(this._claimedSlot);
    }
    this._claimedSlot = slot;
    FlowerSnapToNearestSlot._slotToFlower.set(slot, this);
    FlowerSnapToNearestSlot._flowerToSlot.set(this, slot);
    if (this.debugLog) console.log('[claim]', this.node.name, '→', slot.name);
  }

  private _snapTo(slot: Node) {
    const sp = slot.worldPosition;
    if (this.keepOriginalZ) {
      const z = this.node.worldPosition.z;
      this.node.setWorldPosition(new Vec3(sp.x, sp.y, z));
    } else {
      this.node.setWorldPosition(sp);
    }
  }

  /** Seed occupancy cho CHÍNH FLOWER này, nếu nó đang đứng gần tâm 1 slot. */
  private _seedAtCurrentPosition() {
    if (!this.grid) return;

    const slot = this._findNearestSlot();
    if (!slot) return;

    // Nếu slot đã có occupant khác -> không seed (để tránh cướp)
    const occ = this._getSlotOccupant(slot);
    if (occ && occ !== this) {
      if (this.debugLog) console.log('[seed skip]', this.node.name, 'slot', slot.name, 'occupied by', occ.node.name);
      return;
    }

    // Chỉ seed nếu đang đứng GẦN tâm slot (không kéo hoa)
    const p = this.node.worldPosition;
    const c = slot.worldPosition;
    const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z;
    const d2 = this.use2DDistance ? dx * dx + dy * dy : dx * dx + dy * dy + dz * dz;
    if (d2 <= this.slotCenterTolerance * this.slotCenterTolerance) {
      this._claimSlot(slot); // seed map, không di chuyển
      if (this.debugLog) console.log('[seed ok]', this.node.name, 'at', slot.name);
    } else {
      if (this.debugLog) console.log('[seed no]', this.node.name, 'too far from', slot.name);
    }
  }
}
