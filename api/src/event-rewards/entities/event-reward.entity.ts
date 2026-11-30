import { Collection } from 'fireorm';

@Collection()
export class EventReward {
  id!: string;
  steamId!: number;
  thridAnniversary?: boolean;
  newYear2024?: boolean;
  subscription50000?: boolean;
  mayDay2024?: boolean;
  member20240716?: boolean;
  point20240927?: boolean;
  fourthAnniversary?: boolean;
  newYear2025?: boolean;
  lunarNewYear2025?: boolean;
  online800?: boolean;
  online900?: boolean;
  online1000?: boolean;
  mayDay2025?: boolean;
  online1200?: boolean;
  subscription100k?: boolean;
  point20250928?: boolean;
  point20251118?: boolean; // 网络故障补偿积分
  fiveYearAnniversary?: boolean; // 5周年庆典
  newYear2026?: boolean;
  lunarNewYear2026?: boolean;
  compensation20260301?: boolean; // 补偿活动：1000会员积分+5000赛季积分
  mayDay2026?: boolean; // 51活动：5100会员积分
  dragonBoat2026?: boolean;
  aoeBonusProperty2026?: boolean; // 新属性 AOE Bonus 上线奖励：5000勇士积分
  awaken20260802?: boolean; // 觉醒活动奖励（8/2-8/9，登录发放）：2000会员积分
  compensation20260912?: boolean; // 服务器故障补偿（9/12-9/19，登录发放）：5000勇士积分
  // FIXME 活动每次需要更新（共 5 处，搜索「FIXME 活动」逐一改全，漏一处会重复发放或发不出）：新增领取字段
  midAutumn2026?: boolean; // 中秋国庆活动（9/24-10/9，登录发放）：5000勇士积分
  compensation20261024?: boolean; // 服务器波动补偿（10/24-10/25，登录发放）：1000勇士积分
  compensation20261119?: boolean; // 联网受限补偿（11/19-11/30，网站领取）：5000勇士积分
  anniversary6?: boolean; // 6 周年庆（12/1-12/31，网站领取）：7 天会员
}
