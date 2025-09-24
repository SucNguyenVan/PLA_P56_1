// assets/scripts/IntroTipAutoHide.ts
import { _decorator, Component, UIOpacity, tween } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('IntroTipAutoHide')
export class IntroTipAutoHide extends Component {
  @property({ tooltip: 'Tự chạy khi node bật' })
  autoPlay = true;

  @property({ tooltip: 'Thời gian HIỆN chữ (giây)' })
  visibleSeconds = 1.5;

  @property({ tooltip: 'Thời gian fade-in (giây), 0 = không' })
  fadeIn = 0.0;

  @property({ tooltip: 'Thời gian fade-out (giây), 0 = không' })
  fadeOut = 0.25;

  private _op!: UIOpacity;
  private _tw?: any;

  onLoad() {
    this._op = this.getComponent(UIOpacity) || this.addComponent(UIOpacity);
  }

  onEnable() {
    if (this.autoPlay) this.play();
  }

  onDisable() {
    this._stop();
  }

  /** Gọi lại để hiện tip lần nữa (nếu cần) */
  public play() {
    this.node.active = true;
    this._stop();

    if (this.fadeIn > 0) {
      this._op.opacity = 0;
      tween(this._op).to(this.fadeIn, { opacity: 255 }).start();
    } else {
      this._op.opacity = 255;
    }

    this.scheduleOnce(() => {
      if (this.fadeOut > 0) {
        tween(this._op)
          .to(this.fadeOut, { opacity: 0 })
          .call(() => (this.node.active = false))
          .start();
      } else {
        this.node.active = false;
      }
    }, Math.max(0, this.visibleSeconds));
  }

  private _stop() {
    this.unscheduleAllCallbacks();
    this._tw?.stop?.();
    this._tw = undefined;
  }
}
