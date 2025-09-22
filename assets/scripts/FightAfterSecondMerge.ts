// assets/scripts/FightAfterSecondMerge.ts
import { _decorator, Component, Node, Button } from "cc";
import { ZombieTypedSpawner, ZombieType } from "./ZombieWaveSpawner";
import { HandTapButtonHint } from "./HandTapButtonHint";
import { HandTapFight } from "./HandTapFight";
// import { HandTapOnButton } from "./HandTapOnButton";
const { ccclass, property } = _decorator;

@ccclass("FightAfterSecondMerge")
export class FightAfterSecondMerge extends Component {
  @property({ type: Node }) eventBus: Node | null = null;
  @property({ type: Node }) fightButton: Node | null = null;
  @property({ type: ZombieTypedSpawner }) spawner: ZombieTypedSpawner | null =
    null;

  //   @property({ type: HandTapButtonHint, tooltip: 'Gắn component này lên node Hand' })
  //   handTapHint: HandTapButtonHint | null = null;
  // FightAfterSecondMerge.ts
//   @property(HandTapOnButton) fightHand!: HandTapOnButton;

  @property spacingSeconds = 1.0;

  private _mergeCount = 0;
  private _btnHooked = false;

  onEnable() {
    if (this.fightButton) this.fightButton.active = false;
    this.eventBus?.on("flower-merge", this._onFlowerMerged, this);
  }
  onDisable() {
    this.eventBus?.off("flower-merge", this._onFlowerMerged, this);
    if (this.fightButton && this._btnHooked) {
      const btn = this.fightButton.getComponent(Button);
      if (btn)
        this.fightButton.off(Button.EventType.CLICK, this._onFightClick, this);
      else
        this.fightButton.off(
          Node.EventType.TOUCH_END,
          this._onFightClick,
          this
        );
      this._btnHooked = false;
    }
  }

  private _onFlowerMerged() {
    this._mergeCount++;
    if (this._mergeCount === 2) this._showFightButton();
  }

  private _showFightButton() {
    const n = this.fightButton;
    if (!n) return;
    n.active = true;

    // hook click
    if (!this._btnHooked) {
      const btn = n.getComponent(Button);
      if (btn) n.on(Button.EventType.CLICK, this._onFightClick, this);
      else n.on(Node.EventType.TOUCH_END, this._onFightClick, this);
      this._btnHooked = true;
    }

    // gọi tay tap vào nút
    this.fightButton.active = true
  }

  private _onFightClick() {
    // ẩn tay nếu đang hiện
    // this.handTapHint?.hide();
    // this.handTapFight?.hide();
    // this.fightButton.destroy()
    if (this.fightButton) this.fightButton.active = false;

    if (!this.spawner) return;
    this.spawner.spawnType(ZombieType.Zombie1);
    this.scheduleOnce(
      () => this.spawner!.spawnType(ZombieType.Zombie1),
      this.spacingSeconds
    );

    // chỉ dùng 1 lần
    this.enabled = false;
  }
}
