// assets/scripts/BossFightAfterFill.ts
import { _decorator, Component, Node, Button } from "cc";
import { FlowerSpineMulti } from "./FlowerSpineMulti";
import { HandMergeHint } from "./HandMergeHint";
import { ZombieTypedSpawner, ZombieType } from "./ZombieWaveSpawner";
import { ZombieTarget } from "./ZombieTarget";

const { ccclass, property } = _decorator;

@ccclass("BossFightAfterFill")
export class BossFightAfterFill extends Component {
  @property(Node) eventBus: Node | null = null;              // nơi phát 'flower-merge'
  @property(Node) placerEventNode: Node | null = null;        // node emit 'batch-placed'
  @property(Node) flowersParent: Node | null = null;          // Canvas/Flowers
  @property(Node) bossButton: Node | null = null;             // UI/FightWithBossBtn (inactive mặc định)
  @property(HandMergeHint) handMergeHint: HandMergeHint | null = null;
  @property(ZombieTypedSpawner) spawner: ZombieTypedSpawner | null = null;

  @property({ type: Node, tooltip: "Nút/overlay Download (ẩn ban đầu)" })
  downloadButton: Node | null = null;

  @property({ tooltip: "Ưu tiên gợi ý cặp cùng level này (vd 2)" }) hintLevel = 2;
  @property debugLog = false;

  private _armed = false;        // chỉ true sau 'batch-placed'
  private _resolved = false;     // đã hiện nút sau khi merge?
  private _btnHooked = false;

  onEnable() {
    if (this.bossButton) this.bossButton.active = false;
    if (this.downloadButton) this.downloadButton.active = false;

    this._armed = false;
    this._resolved = false;
    this.handMergeHint?.hide();

    this.placerEventNode?.on("batch-placed", this._onBatchPlaced, this);
    this.eventBus?.on("flower-merge", this._onAnyMerge, this);

    if (this.debugLog) console.log("[BossAfterFill] onEnable, wait batch-placed…");
  }

  onDisable() {
    this.placerEventNode?.off("batch-placed", this._onBatchPlaced, this);
    this.eventBus?.off("flower-merge", this._onAnyMerge, this);
    this.handMergeHint?.hide();

    if (this.bossButton && this._btnHooked) {
      const btn = this.bossButton.getComponent(Button);
      if (btn) this.bossButton.off(Button.EventType.CLICK, this._onBossClick, this);
      else     this.bossButton.off(Node.EventType.TOUCH_END, this._onBossClick, this);
      this._btnHooked = false;
    }
  }

  /** Đã fill xong 4 flower -> bật ARMED + hiện tay gợi ý */
  private _onBatchPlaced() {
    if (this._armed) return;
    this._armed = true;

    const pair = this._findTwoFlowersForHint();
    if (!pair || !this.handMergeHint) return;

    // gọi trễ 1 frame để world transform ổn định
    this.scheduleOnce(() => {
      this.handMergeHint!.showBetween(pair.a.node, pair.b.node);
    }, 0);
  }

  /** Chỉ xử lý merge khi đã ARMED (tức sau khi fill) */
  private _onAnyMerge() {
    if (!this._armed || this._resolved) {
      if (this.debugLog) {
        console.log(
          "[BossAfterFill] merge ignored. armed=",
          this._armed,
          "resolved=",
          this._resolved
        );
      }
      return;
    }
    this._resolved = true;

    this.handMergeHint?.hide();
    this._showBossButton();
    if (this.debugLog) console.log("[BossAfterFill] merge after fill -> show boss button");
  }

  private _showBossButton() {
    const n = this.bossButton;
    if (!n) return;
    n.active = true;

    if (!this._btnHooked) {
      const btn = n.getComponent(Button);
      if (btn) n.on(Button.EventType.CLICK, this._onBossClick, this);
      else     n.on(Node.EventType.TOUCH_END, this._onBossClick, this);
      this._btnHooked = true;
    }
  }

  /** Bấm Fight with boss -> spawn 2x Z1 (cách 1s) + 1x Z3 (theo code gốc của bạn: sau 5s) */
  private _onBossClick() {
    if (this.debugLog) console.log("[BossAfterFill] Fight with boss click");
    if (this.bossButton) this.bossButton.active = false;
    if (!this.spawner) { console.warn("[BossAfterFill] missing spawner"); return; }

    // Z1 ngay
    this.spawner.spawnType(ZombieType.Zombie1);

    // Z1 sau 1s
    this.scheduleOnce(() => this.spawner!.spawnType(ZombieType.Zombie1), 1.0);

    // Z3 sau 5s (đúng theo file bạn đang dùng)
    this.scheduleOnce(() => {
      const z3 = this.spawner!.spawnType(ZombieType.Zombie3) as unknown as Node | null;
      if (z3) this._watchZombie3(z3);
      else if (this.debugLog) console.warn("[BossAfterFill] spawn Z3 không trả về node -> không theo dõi được để hiện Download");
    }, 4.0);
  }

  /** Theo dõi con Z3; khi nó chết -> hiện nút Download */
  private _watchZombie3(zNode: Node) {
    const zt = zNode.getComponent(ZombieTarget);
    if (!zt) { if (this.debugLog) console.warn("[BossAfterFill] Z3 không có ZombieTarget"); return; }

    const onHp = (e: any) => {
      if (e?.dead) {
        zNode.off('hp-changed', onHp, this);
        if (this.debugLog) console.log("[BossAfterFill] Z3 dead -> show Download");
        if (this.downloadButton) this.downloadButton.active = true;
        // Optionally emit một sự kiện tổng
        this.node.emit('boss-cleared');
      }
    };

    zNode.on('hp-changed', onHp, this);
  }

  // ===== helpers =====
  private _findTwoFlowersForHint(): { a: FlowerSpineMulti; b: FlowerSpineMulti } | null {
    if (!this.flowersParent) return null;
    const list = this.flowersParent
      .getComponentsInChildren(FlowerSpineMulti)
      .filter((f) => f.node.activeInHierarchy);

    // ưu tiên cặp cùng hintLevel
    const same = list.filter((f) => f.level === this.hintLevel);
    if (same.length >= 2) return { a: same[0], b: same[1] };

    // fallback: bất kỳ cặp nào cùng level
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        if (list[i].level === list[j].level) return { a: list[i], b: list[j] };
      }
    }
    return null;
  }
}
