// assets/scripts/BossFightAfterFill.ts
import { _decorator, Component, Node, Button } from 'cc';
import { ZombieTypedSpawner, ZombieType } from './ZombieWaveSpawner'; // đổi path nếu file bạn tên khác
import { HandTapButtonHint } from './HandTapButtonHint';
import { ZombieTarget } from './ZombieTarget';

const { ccclass, property } = _decorator;

@ccclass('BossFightAfterFill')
export class BossFightAfterFill extends Component {
  @property({ type: Node, tooltip: 'Node phát "batch-placed" từ SimpleFlowerBatchPlacer' })
  placerEventNode: Node | null = null;

  @property({ type: Node, tooltip: 'Nút Fight with boss (đặt INACTIVE sẵn)' })
  bossButton: Node | null = null;

  @property({ type: ZombieTypedSpawner, tooltip: 'Spawner đang dùng' })
  spawner: ZombieTypedSpawner | null = null;

  @property({ type: HandTapButtonHint, tooltip: 'Bàn tay chỉ vào nút (tùy chọn)' })
  handOnBoss: HandTapButtonHint | null = null;

  @property({ type: Node, tooltip: 'Nút Download (đặt INACTIVE sẵn)' })
  downloadButton: Node | null = null;

  @property({ tooltip: 'Trễ sau khi fill xong mới hiện nút (giây)' })
  showDelay = 2.5;

  @property({ tooltip: 'Khoảng cách giữa các lần spawn (giây)' })
  spacingSeconds = 1.0;

  private _btnHooked = false;
  private _armedOnce = false;
  private _z3Node: Node | null = null;
  private _downloadShown = false;

  onEnable() {
    if (this.bossButton) this.bossButton.active = false;
    if (this.downloadButton) this.downloadButton.active = false;
    this._armedOnce = false;
    this._z3Node = null;
    this._downloadShown = false;
    this.placerEventNode?.on('batch-placed', this._onBatchPlaced, this);
  }

  onDisable() {
    this.placerEventNode?.off('batch-placed', this._onBatchPlaced, this);
    if (this.bossButton && this._btnHooked) {
      const btn = this.bossButton.getComponent(Button);
      if (btn) this.bossButton.off(Button.EventType.CLICK, this._onBossClick, this);
      else     this.bossButton.off(Node.EventType.TOUCH_END, this._onBossClick, this);
      this._btnHooked = false;
    }
    this._z3Node?.off('hp-changed', this._onZ3HpChanged, this);
  }

  /** Khi placer emit 'batch-placed' → đợi showDelay rồi hiện nút + tay */
  private _onBatchPlaced() {
    if (this._armedOnce) return;
    this._armedOnce = true;

    this.scheduleOnce(() => {
      const n = this.bossButton; if (!n) return;
      n.active = true;
      this.handOnBoss?.showOn(n);

      if (!this._btnHooked) {
        const btn = n.getComponent(Button);
        if (btn) n.on(Button.EventType.CLICK, this._onBossClick, this);
        else     n.on(Node.EventType.TOUCH_END, this._onBossClick, this);
        this._btnHooked = true;
      }
    }, Math.max(0, this.showDelay));
  }

  private _onBossClick() {
    // ẩn tay + nút
    this.handOnBoss?.hide();
    if (this.bossButton) this.bossButton.active = false;

    if (!this.spawner) return;

    // Kịch bản: Z1 → (1s) → Z1 → (1s) → Z3
    this._spawnZ1(0);
    this._spawnZ1(this.spacingSeconds);
    this._spawnZ3(this.spacingSeconds * 5.5); // sẽ theo dõi riêng Z3
  }

  private _spawnZ1(delay: number) {
    this.scheduleOnce(() => {
      this.spawner!.spawnType(ZombieType.Zombie1); // không cần theo dõi
    }, delay);
  }

  private _spawnZ3(delay: number) {
    this.scheduleOnce(() => {
      const z3 = this.spawner!.spawnType(ZombieType.Zombie3) as unknown as Node | null;
      if (!z3) return;

      // Theo dõi chỉ riêng Z3: khi Z3 chết → hiện Download
      this._z3Node = z3;
      z3.on('hp-changed', this._onZ3HpChanged, this);
    }, delay);
  }

  private _onZ3HpChanged(e: any) {
    if (!e?.dead || this._downloadShown) return;
    this._downloadShown = true;
    this._z3Node?.off('hp-changed', this._onZ3HpChanged, this);
    if (this.downloadButton) this.downloadButton.active = true;
    // (tuỳ chọn) emit sự kiện nếu cần: this.node.emit('boss-dead');
  }
}
