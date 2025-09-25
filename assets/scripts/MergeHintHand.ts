// assets/scripts/MergeHintHand.ts
import {
  _decorator, Component, Node, Vec3, UITransform, tween, Tween, math, UIOpacity
} from 'cc';
import { FlowerSpineMulti } from './FlowerSpineMulti';
const { ccclass, property } = _decorator;

type MergePayload = { slot: Node; occupant: Node; newcomer: Node; key?: string; levelAfter?: number; };

@ccclass('MergeHintHand')
export class MergeHintHand extends Component {
  @property({ type: Node, tooltip: 'Node phát event "flower-merge" (Grid/Board)' })
  eventBus: Node | null = null;

  // --- Pha 1: chỉ tay theo thiết lập ban đầu ---
  @property({ type: [Node], tooltip: 'Danh sách bông theo thứ tự gợi ý ban đầu (VD: Flower_X-001 .. -004)' })
  sourcesOrdered: Node[] = [];
  @property({ type: Node, tooltip: 'ĐÍCH cố định cho lần đầu (VD: Flower_X). Bỏ trống = i→i+1.' })
  fixedTarget: Node | null = null;

  // --- Pha 2: nếu sau 5s vẫn chưa merge lần 2 → tự tìm cặp hợp lệ ---
  @property({ type: Node, tooltip: 'Root để QUÉT các Flower (kéo Canvas hoặc parent chứa Flower)' })
  searchRoot: Node | null = null;

  // --- vẽ trên cùng & hiển thị ---
  @property({ type: Node, tooltip: 'Parent để vẽ TRÊN CÙNG (kéo Canvas/Effects)' })
  overlayParent: Node | null = null;

  @property({ tooltip: 'Giữ nguyên góc trong Editor. Tắt để xoay theo hướng chỉ.' })
  keepEditorRotation = true;
  @property({ tooltip: 'Bù góc nếu xoay theo hướng (deg)' })
  angleOffset = 0;

  @property({ tooltip: 'Thời gian di chuyển tay (s)' })  moveDuration = 0.9;
  @property({ tooltip: 'Dừng ở đầu/đích (s)' })         pauseAtEnds  = 0.2;
  @property({ tooltip: 'Sau bao lâu kể từ MERGE ĐẦU nếu chưa merge tiếp thì hiện tay (s)' })
  reappearDelay = 2.5;

  @property({ tooltip: 'Độ lệch từ nguồn (local)' }) startOffset: Vec3 = new Vec3(0, 30, 0);
  @property({ tooltip: 'Độ lệch tới đích (local)' })  endOffset:   Vec3 = new Vec3(0, 30, 0);
  @property autoStart = true;

  // ===== runtime state =====
  private _op!: UIOpacity;
  private _activeTween?: Tween<Node>;
  private _editorRot = new Vec3();
  private _tmpA = new Vec3();
  private _tmpB = new Vec3();

  private _phase: 'firstHint' | 'waitSecond' | 'secondHint' | 'done' = 'firstHint';
  private _idx = 0;              // iterator cho pha 1
  private _secondTimerScheduled = false;

  onLoad() {
    // ẩn/hiện bằng opacity để component vẫn chạy schedule
    this._op = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);
  }

  onEnable() {
    const e = this.node.eulerAngles; this._editorRot.set(e.x, e.y, e.z);

    // chuyển lên overlay để luôn trên cùng
    if (this.overlayParent && this.node.parent !== this.overlayParent) {
      this.node.setParent(this.overlayParent, true);
    }
    this._bringToFront();

    this.eventBus?.on('flower-merge', this._onMerged, this);

    this._phase = 'firstHint';
    if (this.autoStart) this._startFirstHint(true);
  }

  onDisable() {
    this.eventBus?.off('flower-merge', this._onMerged, this);
    this._stopTween();
    this.unscheduleAllCallbacks();
    this._secondTimerScheduled = false;
  }

  // ====== xử lý merge ======
  private _onMerged(_p: MergePayload) {
    if (this._phase === 'firstHint') {
      // Người chơi đã MERGE LẦN ĐẦU → ẩn tay, chờ 5s xem có merge tiếp không
      this._hide();
      this._stopTween();
      this._phase = 'waitSecond';
      this._scheduleSecondTimer();
      return;
    }

    if (this._phase === 'waitSecond') {
      // Merge LẦN 2 diễn ra trong 5s → kết thúc tutorial, KHÔNG hiện tay nữa
      this._cancelSecondTimer();
      this._phase = 'done';
      this._hide();
      this._stopTween();
      return;
    }

    if (this._phase === 'secondHint') {
      // Người chơi đã MERGE LẦN 2 sau khi tay hiện lại → kết thúc
      this._phase = 'done';
      this._hide();
      this._stopTween();
      return;
    }

    // phase 'done' → bỏ qua
  }

  // ====== timer 5s cho lần 2 ======
  private _scheduleSecondTimer() {
    if (this._secondTimerScheduled) return;
    this._secondTimerScheduled = true;
    this.scheduleOnce(this._showSecondHintOnce, this.reappearDelay);
  }
  private _cancelSecondTimer() {
    if (!this._secondTimerScheduled) return;
    this.unschedule(this._showSecondHintOnce);
    this._secondTimerScheduled = false;
  }

  private _showSecondHintOnce = () => {
    this._secondTimerScheduled = false;
    if (this._phase !== 'waitSecond') return; // đã bị huỷ do merge sớm
    // Hiện tay MỘT LẦN, chỉ giữa 2 bông có thể merge
    const pair = this._findAnyMergeablePair();
    if (!pair) { this._phase = 'done'; this._hide(); return; }

    this._phase = 'secondHint';
    const [src, dst] = pair;
    this._startHandBetween(src, dst, true);
  };

  // ====== Pha 1: chỉ theo danh sách ban đầu ======
  private _startFirstHint(resetIndex: boolean) {
    if (this._phase !== 'firstHint') return;

    // lọc node hợp lệ
    this.sourcesOrdered = this.sourcesOrdered.filter(n => n && n.isValid && n.activeInHierarchy);
    if (this.sourcesOrdered.length === 0) { this._hide(); return; }
    if (resetIndex || this._idx >= this.sourcesOrdered.length) this._idx = 0;

    const pair = this._pickPairFirstPhase();
    if (!pair) { this._hide(); return; }

    const [src, dst] = pair;
    this._startHandBetween(src, dst, true);
  }

  // core để dựng tay chỉ giữa hai node
  private _startHandBetween(src: Node, dst: Node, loopForever: boolean) {
    this._bringToFront();

    const start = this._getWorldPosWithOffset(src, this.startOffset, this._tmpA);
    const end   = this._getWorldPosWithOffset(dst, this.endOffset,   this._tmpB);

    this.node.setWorldPosition(start);

    if (this.keepEditorRotation) {
      this.node.setRotationFromEuler(this._editorRot.x, this._editorRot.y, this._editorRot.z);
    } else {
      const deg = math.toDegree(Math.atan2(end.y - start.y, end.x - start.x)) + this.angleOffset;
      this.node.setRotationFromEuler(0, 0, deg);
    }

    this._show();

    const seq = tween(this.node)
      .delay(this.pauseAtEnds)
      .to(this.moveDuration, { worldPosition: end })
      .delay(this.pauseAtEnds)
      .call(() => this.node.setWorldPosition(start));

    this._stopTween();
    const t = seq.union();
    this._activeTween = (loopForever ? t.repeatForever() : t).start() as Tween<Node>;
  }

  private _stopTween() { this._activeTween?.stop(); this._activeTween = undefined; }
  private _show() { this._op.opacity = 255; }
  private _hide() { this._op.opacity = 0; }

  /** Pha 1: chọn cặp theo fixedTarget hoặc i→i+1 rồi tăng _idx */
  private _pickPairFirstPhase(): [Node, Node] | null {
    if (this.fixedTarget && this.fixedTarget.isValid) {
      let tries = this.sourcesOrdered.length;
      while (tries-- > 0) {
        const s = this.sourcesOrdered[this._idx % this.sourcesOrdered.length];
        this._idx = (this._idx + 1) % this.sourcesOrdered.length;
        if (s && s !== this.fixedTarget) return [s, this.fixedTarget];
      }
      return null;
    }
    if (this.sourcesOrdered.length < 2) return null;
    const s = this.sourcesOrdered[this._idx % this.sourcesOrdered.length];
    const d = this.sourcesOrdered[(this._idx + 1) % this.sourcesOrdered.length];
    this._idx = (this._idx + 1) % this.sourcesOrdered.length;
    return (s && d) ? [s, d] : null;
  }

  /** Pha 2: tìm 2 bông BẤT KỲ có thể merge (cùng loại & cùng cấp, level < max) */
  private _findAnyMergeablePair(): [Node, Node] | null {
    const root = this.searchRoot ?? this.node.scene?.getChildByName('Canvas') ?? this.node.parent!;
    if (!root) return null;

    const flowers = root.getComponentsInChildren(FlowerSpineMulti)
      .filter(f => f && f.node.activeInHierarchy);

    // gom theo "loại" + level
    const groups = new Map<string, FlowerSpineMulti[]>();
    for (const f of flowers) {
      if (f.level >= f.maxLevel) continue;
      const base = this._getBaseMergeType(f);
      const key  = `${base}|L${f.level}`;
      (groups.get(key) ?? groups.set(key, []).get(key)!).push(f);
    }

    // chọn nhóm có >= 2 rồi lấy cặp gần nhau nhất
    let best: [FlowerSpineMulti, FlowerSpineMulti] | null = null;
    let bestD2 = Number.POSITIVE_INFINITY;
    for (const arr of groups.values()) {
      if (arr.length < 2) continue;
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i].node.worldPosition, b = arr[j].node.worldPosition;
          const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
          const d2 = dx*dx + dy*dy + dz*dz;
          if (d2 < bestD2) { bestD2 = d2; best = [arr[i], arr[j]]; }
        }
      }
    }
    return best ? [best[0].node, best[1].node] : null;
  }

  /** đọc "loại" dùng để merge: ưu tiên mergeKey của FlowerSnapToNearestSlot; fallback = prefix tên node */
  private _getBaseMergeType(f: FlowerSpineMulti): string {
    // cố lấy mergeKey nếu bạn có component FlowerSnapToNearestSlot
    const anyComp = (f.node as any).getComponent?.('FlowerSnapToNearestSlot') as any;
    const mk = anyComp?.mergeKey;
    if (mk && mk.length) return String(mk);

    // fallback: tên không kèm số hậu tố
    const m = f.node.name.match(/^(.+?)(-\d+)?$/);
    return m ? m[1] : f.node.name;
  }

  private _getWorldPosWithOffset(n: Node, localOffset: Vec3, out: Vec3): Vec3 {
    const ui = n.getComponent(UITransform);
    return ui ? (ui.convertToWorldSpaceAR(localOffset, out), out)
              : out.set(n.worldPosition).add(localOffset);
  }

  private _bringToFront() {
    const p = this.node.parent;
    if (!p) return;
    this.node.setSiblingIndex(p.children.length - 1); // child cuối ⇒ render trên cùng của overlay
  }
}
