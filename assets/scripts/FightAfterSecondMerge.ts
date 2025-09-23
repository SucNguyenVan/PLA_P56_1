// assets/scripts/FightAfterSecondMerge.ts
import { _decorator, Component, Node, Button } from 'cc';
import { ZombieTypedSpawner, ZombieType } from './ZombieWaveSpawner';
import { NextLevelBanner } from './NextLevelBanner';
import { ZombieTarget } from './ZombieTarget';

const { ccclass, property } = _decorator;

@ccclass('FightAfterSecondMerge')
export class FightAfterSecondMerge extends Component {
  @property({ type: Node }) eventBus: Node | null = null;
  @property({ type: Node }) fightButton: Node | null = null;
  @property({ type: ZombieTypedSpawner }) spawner: ZombieTypedSpawner | null = null;

  @property({ type: NextLevelBanner, tooltip: 'Kéo component NextLevelBanner vào đây' })
  nextLevelBanner: NextLevelBanner | null = null;

  @property({ tooltip: 'Khoảng cách giữa 2 con (giây)' })
  spacingSeconds = 1.0;

  private _mergeCount = 0;
  private _btnHooked = false;

  // đếm kill của đợt này
  private _pendingKills = 0;

  onEnable() {
    if (this.fightButton) this.fightButton.active = false;
    this.eventBus?.on('flower-merge', this._onFlowerMerged, this);
  }
  onDisable() {
    this.eventBus?.off('flower-merge', this._onFlowerMerged, this);
    if (this.fightButton && this._btnHooked) {
      const btn = this.fightButton.getComponent(Button);
      if (btn) this.fightButton.off(Button.EventType.CLICK, this._onFightClick, this);
      else     this.fightButton.off(Node.EventType.TOUCH_END, this._onFightClick, this);
      this._btnHooked = false;
    }
  }

  private _onFlowerMerged() {
    this._mergeCount++;
    if (this._mergeCount === 2) this._showFightButton();
  }

  private _showFightButton() {
    const n = this.fightButton; if (!n) return;
    n.active = true;

    if (!this._btnHooked) {
      const btn = n.getComponent(Button);
      if (btn) n.on(Button.EventType.CLICK, this._onFightClick, this);
      else     n.on(Node.EventType.TOUCH_END, this._onFightClick, this);
      this._btnHooked = true;
    }
  }

  private _onFightClick() {
    if (!this.spawner) return;

    // ẩn nút (và tay hint nếu có nơi khác)
    if (this.fightButton) this.fightButton.active = false;

    // reset đếm kill cho đợt này
    this._pendingKills = 0;

    // spawn con 1
    const z1 = this.spawner.spawnType(ZombieType.Zombie1);
    if (z1) this._watchZombieDeath(z1);

    // spawn con 2 sau spacingSeconds
    this.scheduleOnce(() => {
      const z2 = this.spawner!.spawnType(ZombieType.Zombie1);
      if (z2) this._watchZombieDeath(z2);
    }, this.spacingSeconds);
  }

  private _watchZombieDeath(zNode: Node) {
    const zt = zNode.getComponent(ZombieTarget);
    if (!zt) return;

    // lần đầu gọi -> tăng tổng số zombie cần theo dõi
    this._pendingKills++;

    const onHp = (e: any) => {
      if (e?.dead) {
        // cleanup listener
        zNode.off('hp-changed', onHp, this);

        // giảm đếm và check hết
        this._pendingKills--;
        if (this._pendingKills <= 0) {
          // cả 2 đã chết → hiện banner
          this.nextLevelBanner?.show('Next Level', 1.5);
          // (tuỳ chọn) disable controller nếu chỉ dùng 1 lần
          // this.enabled = false;
        }
      }
    };

    // nghe sự kiện hp-changed ngay trên zombie
    zNode.on('hp-changed', onHp, this);
  }
}
