// assets/scripts/HandTapDownOnly.ts
import { _decorator, Component, Node, Vec3, tween, Tween } from 'cc';
const { ccclass, property } = _decorator;

/** Hiệu ứng tay trượt xuống rồi reset về vị trí ban đầu (không scale, không set parent/position ngoài). */
@ccclass('HandTapDownOnly')
export class HandTapDownOnly extends Component {
  @property({ tooltip: 'Khoảng dịch xuống (px, local Y-)' })
  distance = 12;

  @property({ tooltip: 'Thời gian trượt xuống (s)' })
  duration = 0.12;

  @property({ tooltip: 'Dừng giữa các lần (s)' })
  pause = 0.35;

  @property({ tooltip: 'Tự chạy khi bật node' })
  autoStart = true;

  private _origin = new Vec3();
  private _loop?: Tween<Node>;

  onEnable() {
    this.node.getPosition(this._origin);      // nhớ vị trí gốc do bạn đặt
    if (this.autoStart) this.play();
  }

  onDisable() { this.stop(); }

  /** Bắt đầu hiệu ứng: trượt xuống -> pause -> reset về gốc -> lặp */
  public play() {
    this.stop();

    const target = new Vec3(this._origin.x, this._origin.y - this.distance, this._origin.z);

    this._loop = tween(this.node)
      .to(this.duration, { position: target }, { easing: 'quadOut' }) // chỉ đi xuống
      .delay(this.pause)                                             // dừng
      .call(() => this.node.setPosition(this._origin))              // reset về đúng chỗ cũ (không tween ngược)
      .delay(0.02)                                                  // khoảng trống nhỏ cho cảm giác “nhảy”
      .union()
      .repeatForever()
      .start() as Tween<Node>;
  }

  /** Dừng hiệu ứng & trả tay về vị trí gốc */
  public stop() {
    this._loop?.stop();
    this._loop = undefined;
    this.node.setPosition(this._origin);
  }
}
