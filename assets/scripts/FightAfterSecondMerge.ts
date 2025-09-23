// assets/scripts/FightAfterSecondMerge.ts
import { _decorator, Component, Node, Button } from 'cc';
import { ZombieTypedSpawner, ZombieType } from './ZombieWaveSpawner'; // << sửa import
import { NextLevelBanner } from './NextLevelBanner';
import { ZombieTarget } from './ZombieTarget';
import { SimpleFlowerBatchPlacer } from './SimpleFlowerBatchPlacer';   // << thêm

const { ccclass, property } = _decorator;

@ccclass('FightAfterSecondMerge')
export class FightAfterSecondMerge extends Component {
  @property({ type: Node, tooltip: 'Node phát event "flower-merge" (thường là Canvas/Grid)' })
  eventBus: Node | null = null;

  @property({ type: Node, tooltip: 'Nút Fight (node có Button)' })
  fightButton: Node | null = null;

  @property({ type: ZombieTypedSpawner })
  spawner: ZombieTypedSpawner | null = null;

  @property({ type: NextLevelBanner, tooltip: 'Banner "Next Level"' })
  nextLevelBanner: NextLevelBanner | null = null;

  // << mới: component điền 4 bông sau Next Level
  @property({ type: SimpleFlowerBatchPlacer, tooltip: 'Kéo SimpleFlowerBatchPlacer vào đây' })
  simplePlacer: SimpleFlowerBatchPlacer | null = null;

  @property({ tooltip: 'Khoảng cách giữa 2 zombie (giây)' })
  spacingSeconds = 1.0;

  @property({ tooltip: 'Thời gian hiển thị banner (giây)' })
  bannerSeconds = 1.5;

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
    this.unscheduleAllCallbacks();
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

    // ẩn nút
    if (this.fightButton) this.fightButton.active = false;

    // reset đếm kill cho đợt này
    this._pendingKills = 0;

    // spawn #1
    const z1 = this.spawner.spawnType(ZombieType.Zombie1) as unknown as Node | null;
    if (z1) this._watchZombieDeath(z1);

    // spawn #2 sau spacingSeconds
    this.scheduleOnce(() => {
      const z2 = this.spawner!.spawnType(ZombieType.Zombie1) as unknown as Node | null;
      if (z2) this._watchZombieDeath(z2);
    }, this.spacingSeconds);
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
          this._onWaveCleared();
        }
      }
    };

    zNode.on('hp-changed', onHp, this);
  }

  private _onWaveCleared() {
    // 1) hiện banner
    this.nextLevelBanner?.show('Next Level', this.bannerSeconds);

    // 2) hết banner → điền 4 hoa
    // this.scheduleOnce(() => {
    //   this.simplePlacer?.fillOnce();   // << chỉ chạy 1 lần, không auto-run
    // }, this.bannerSeconds);
    setTimeout(()=>{
      this.simplePlacer?.fillOnce();   
    }, 1000)
  }
}
