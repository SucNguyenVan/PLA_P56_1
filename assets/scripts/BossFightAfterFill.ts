// assets/scripts/BossFightAfterFill.ts
import { _decorator, Component, Node, Button } from 'cc';
import { ZombieTypedSpawner, ZombieType } from './ZombieWaveSpawner'; // đổi path nếu khác
import { HandTapButtonHint } from './HandTapButtonHint';
import { ZombieTarget } from './ZombieTarget';

const { ccclass, property } = _decorator;

@ccclass('BossFightAfterFill')
export class BossFightAfterFill extends Component {
  @property({ type: Node, tooltip: 'Node phát "batch-placed" từ SimpleFlowerBatchPlacer' })
  placerEventNode: Node | null = null;

  @property({ type: Node, tooltip: 'Nút Fight with boss (để INACTIVE sẵn)' })
  bossButton: Node | null = null;

  @property({ type: ZombieTypedSpawner, tooltip: 'Spawner đang dùng' })
  spawner: ZombieTypedSpawner | null = null;

  @property({ type: HandTapButtonHint, tooltip: 'Bàn tay chỉ vào nút (tuỳ chọn)' })
  handOnBoss: HandTapButtonHint | null = null;

  @property({ type: Node, tooltip: 'Nút Download (để INACTIVE sẵn), sẽ bật sau khi giết xong 3 zombie' })
  downloadButton: Node | null = null;

  @property({ tooltip: 'Đợi sau khi fill xong rồi mới hiện nút (giây)' })
  showDelay = 2.5;

  @property({ tooltip: 'Khoảng cách giữa các lần spawn (giây)' })
  spacingSeconds = 1.0;

  private _btnHooked = false;
  private _armedOnce = false;
  private _pendingKills = 0;

  onEnable() {
    if (this.bossButton) this.bossButton.active = false;
    if (this.downloadButton) this.downloadButton.active = false;
    this._armedOnce = false;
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
  }

  /** Gọi khi placer emit 'batch-placed' */
  private _onBatchPlaced() {
    if (this._armedOnce) return;      // chỉ hiện một lần sau fill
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

    // reset đếm kill cho đợt boss này
    this._pendingKills = 0;

    // Kịch bản: Z1 → (1s) → Z1 → (1s) → Z3
    this._spawnAndWatch(ZombieType.Zombie1, 0);
    this._spawnAndWatch(ZombieType.Zombie1, this.spacingSeconds);
    this._spawnAndWatch(ZombieType.Zombie3, this.spacingSeconds * 5.5);
  }

  private _spawnAndWatch(kind: ZombieType, delay: number) {
    this.scheduleOnce(() => {
      const z = this.spawner!.spawnType(kind); // NÊN trả về Node zombie
      if (z) this._watchZombieDeath(z);
    }, delay);
  }

  private _watchZombieDeath(zNode: Node) {
    const zt = zNode.getComponent(ZombieTarget);
    if (!zt) return;

    this._pendingKills++;

    const onHp = (e: any) => {
      if (e?.dead) {
        zNode.off('hp-changed', onHp, this);
        this._pendingKills--;
        if (this._pendingKills <= 0) {
          // Cả 3 đã chết → hiện nút Download
          if (this.downloadButton) this.downloadButton.active = true;
          // (tuỳ chọn) emit cho hệ thống khác bắt
          this.node.emit('boss-wave-cleared');
        }
      }
    };
    // Nghe trực tiếp ở node zombie (ZombieTarget.trigger hp-changed)
    zNode.on('hp-changed', onHp, this);
  }
}
