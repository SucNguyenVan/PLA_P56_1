// assets/scripts/Waypoint.ts
import { _decorator, Component } from 'cc';
const { ccclass, property } = _decorator;

@ccclass('Waypoint')
export class Waypoint extends Component {
  @property({tooltip:'Thời gian dừng tại mốc (s)'}) wait = 0;
  @property({tooltip:'Nhân tốc độ tại đoạn tới mốc này'}) speedMul = 1;
}
