// TrailTest.ts
import { _decorator, Component, Node, tween, Vec3 } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('TrailTest')
export class TrailTest extends Component {
  start() {
    const p1 = new Vec3(-150, 200, 0);
    const p2 = new Vec3(150, 200, 0);
    this.node.setPosition(p1);
    tween(this.node)
      .repeatForever(
        tween().to(0.4, { position: p2 }).to(0.4, { position: p1 })
      )
      .start();
  }
}
