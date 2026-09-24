import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';

async function check(zai: any, path: string, prompt: string) {
  const b64 = fs.readFileSync(path).toString('base64');
  const res = await zai.chat.completions.createVision({
    model: 'glm-4.6v',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: `data:image/png;base64,${b64}` } },
          { type: 'text', text: prompt },
        ],
      },
    ],
    thinking: { type: 'disabled' },
  });
  console.log(`\n===== ${path.split('/').pop()} =====`);
  console.log(res.choices[0]?.message?.content);
}

async function main() {
  const zai = await ZAI.create();
  const SS = '/home/z/my-project/scripts/finalfix';
  await check(zai, `${SS}/01_battle_menu.png`,
    '这是Undertale式战斗画面。请回答：1)敌人是谁？2)画面底部是否有【战斗/行动/物品/仁慈】四个按钮？3)对话框里显示什么文字？简短回答。');
  await check(zai, `${SS}/turn2_act.png`,
    '这是Undertale式战斗中执行ACT行动后的画面。请完整读出对话框中的所有文字，特别注意是否出现括号提示「影子的低语钝了」或「弹幕伤害-1」之类的削弱提示。');
  await check(zai, `${SS}/02_survive_result.png`,
    '这是Undertale式战斗的结果画面。请完整读出对话框中的文字，是否出现「它退开了。你活了下来——这就是胜利。」？');
  await check(zai, `${SS}/03_after_battle.png`,
    '请描述这张游戏截图：1)是在战斗中还是大地图探索中？2)如果有对话框，写了什么？3)画面上是否有一个发光的坑洞或祭台？');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
