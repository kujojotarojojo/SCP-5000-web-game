import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';

/** 用视觉模型验证游戏截图 */
async function checkImage(path: string, prompt: string) {
  const zai = await ZAI.create();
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
  console.log(`\n===== ${path} =====`);
  console.log(res.choices[0]?.message?.content);
}

const target = process.argv[2];
const prompt = process.argv[3] ?? '请描述这张游戏截图的内容与视觉质量，是否有明显的渲染错误、空白区域或布局问题？';
async function main() { await checkImage(target, prompt); }
main().catch((e) => { console.error(e.message); process.exit(1); });
