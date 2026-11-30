// 本地模拟器专用：把某个账号当月的签到板设成「之前已签 N 天、今天还没签」，用来看第几天的样子。
// 用法：node api/scripts/seed-check-in-board.mjs <steamId> <N>
//   N=1 今天是第 2 次签到；N=3 今天是大奖日；N=28 签满；N=0 清空
// 只写 localhost:8080 的 Firestore 模拟器，不发积分。
const PRIZE_AT = {
  4: { type: 'memberDays', amount: 3 },
  12: { type: 'resetVoucher', amount: 1 },
  20: { type: 'memberDays', amount: 1 },
  28: { type: 'memberDays', amount: 3 },
};
const SEASON_AMOUNTS = [100, 200, 50, 300, 200];
const BASE =
  'http://localhost:8080/v1/projects/windy10v10ai/databases/(default)/documents/CheckInBoards';

const int = (value) => ({ integerValue: String(value) });
const str = (value) => ({ stringValue: value });

function flipValue(n, day) {
  const fields = { day: str(day) };
  const prize = PRIZE_AT[n];
  if (prize) {
    fields.prize = { mapValue: { fields: { type: str(prize.type), amount: int(prize.amount) } } };
  } else if (n % 7 === 0) {
    fields.type = str('member');
    fields.amount = int(100);
  } else {
    fields.type = str('season');
    fields.amount = int(SEASON_AMOUNTS[n % SEASON_AMOUNTS.length]);
  }
  return { mapValue: { fields } };
}

const [steamId, count] = process.argv.slice(2).map(Number);
if (!Number.isInteger(steamId) || !Number.isInteger(count) || count < 0 || count > 28) {
  console.error('用法：node api/scripts/seed-check-in-board.mjs <steamId> <0-28>');
  process.exit(1);
}

const now = Date.now();
const period = new Date(now).toISOString().slice(0, 7);
const docId = `${steamId}_${period}`;
// 已签的日子都排在今天之前，今天还能再签一次
const days = Array.from({ length: count }, (_, i) =>
  new Date(now - (count - i) * 86400000).toISOString().slice(0, 10),
);

const res = await fetch(`${BASE}/${docId}`, {
  method: 'PATCH',
  headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    fields: {
      id: str(docId),
      steamId: int(steamId),
      period: str(period),
      flips: { arrayValue: { values: days.map((day, i) => flipValue(i + 1, day)) } },
    },
  }),
});
if (!res.ok) {
  console.error(`写入失败：${res.status} ${await res.text()}`);
  process.exit(1);
}
console.log(`${docId}：已签 ${count} 天，今天可签第 ${count + 1} 次，刷新网页即可。`);
