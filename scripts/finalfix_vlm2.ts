import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';

async function check(zai: any, path: string, prompt: string) {
  const b64 = fs.readFileSync(path).toString('base64');
  const res = await zai.chat.completions.createVision({
    model: 'glm-4.6v',
    messages: [
      { role: 'user', content: [ { type: 'image_url', image_url: { url: `data:image/png;base64,${b64}` } }, { type: 'text', text: prompt } ] },
    ],
    thinking: { type: 'disabled' },
  });
  console.log(`\n===== ${path.split('/').pop()} =====`);
  console.log(res.choices[0]?.message?.content);
}

async function main() {
  const zai = await ZAI.create();
  const SS = '/home/z/my-project/scripts/finalfix';
  await check(zai, `${SS}/10_final_choice.png`,
    '忽略页面最底部两行灰色帮助文字（那是页脚）。只看游戏画布内部：这是最终抉择画面吗？选项列表写了什么？是否有「迈出第一步」和「在坑边坐下」两个选项？');
  await check(zai, `${SS}/11_ending_a.png`,
    '忽略页面底部的灰色页脚文字。只看游戏画布：画面上发生了什么？是否有白光闪光效果或结局文字（例如 结局A / 为什么）？描述游戏画布中央区域的内容。');
  await check(zai, `${SS}/12_ending_page.png`,
    '忽略页面底部的灰色页脚文字。只看游戏画布：这是结局结算页吗？上面有哪些文字和数字（天数/档案数/人性评估之类）？');
}
main().catch((e) => { console.error(e.message); process.exit(1); });
