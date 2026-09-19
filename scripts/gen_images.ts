/**
 * SCP-5000《绝对排斥》游戏美术生成脚本（串行版，防 429 限流，支持断点续传）
 */
import ZAI from 'z-ai-web-dev-sdk';
import fs from 'fs';
import path from 'path';

const OUT_DIR = '/home/z/my-project/public/images/scenes';
const SUMMARY_PATH = '/home/z/my-project/scripts/gen_images_summary.json';

const STYLE =
  'dark cinematic digital painting, muted desaturated cold color palette, teal and slate gray tones, volumetric lighting, film grain, dystopian post-apocalyptic atmosphere, SCP Foundation aesthetic, wide cinematic composition, highly detailed, no text, no watermark, no letters';

interface ImgSpec {
  name: string;
  size: string;
  prompt: string;
}

const IMAGES: ImgSpec[] = [
  { name: 'title', size: '1344x768', prompt: `A lone figure wearing a bulky riveted mechanical exosuit with a round glass visor walking away through a vast desert wasteland at dusk, abandoned rusted cars scattered on a cracked endless highway, distant dead city silhouette on horizon, cold overcast sky, oppressive silence, ${STYLE}` },
  { name: 'site06', size: '1344x768', prompt: `Dark industrial underground research facility corridor in the aftermath of a massacre, red emergency strobe lights, flickering damaged ceiling lights, bullet-riddled concrete walls, scattered papers and debris, dark stains on floor, heavy blast door ajar at the end of corridor, ${STYLE}` },
  { name: 'suit', size: '1344x768', prompt: `A massive bulky mechanical exosuit armor with riveted scorched metal plates and a round glass helmet visor standing upright on a maintenance rig in a dim abandoned laboratory, thick cables and diagnostic instruments attached to it, single overhead hanging lamp, faint teal glow from cracked monitors, ${STYLE}` },
  { name: 'wasteland', size: '1344x768', prompt: `Vast post-apocalyptic high desert landscape, endless cracked asphalt highway stretching to the horizon, rusted burned-out vehicles, dust devils, collapsed power lines, distant columns of black smoke, cold gray-blue overcast sky, tiny lone walker silhouette, ${STYLE}` },
  { name: 'safehouse', size: '1344x768', prompt: `Dimly lit underground bunker safe house interior, battery lantern on a metal desk with an old opened laptop, shelves stocked with canned food and water bottles, rolled sleeping bag, concrete walls with exposed pipes and rust, maps pinned on wall, moody chiaroscuro lighting, ${STYLE}` },
  { name: 'mtf', size: '1344x768', prompt: `Squad of soldiers in black heavy tactical armor and full-face gas masks patrolling a ruined night highway, armored personnel carrier with blazing headlights behind them, floodlights cutting through dust fog, long ominous shadows, seen from a hidden low angle in a roadside ditch, ${STYLE}` },
  { name: 'radio', size: '1152x864', prompt: `Close-up of an old military tube radio transceiver on a dirty workbench, glowing amber dial scale and analog VU meter needles, tangled wires, headphones hanging beside, dark room illuminated only by the warm radio glow against cold blue darkness, electromagnetic static atmosphere, ${STYLE}` },
  { name: 'site19', size: '1344x768', prompt: `Colossal brutalist concrete research facility complex embedded into a mountainside at dusk, enormous blast doors, radio towers and satellite dishes, perimeter fences with warning lights, floodlights sweeping, abandoned checkpoint, ominous secret government black site architecture, ${STYLE}` },
  { name: 'database', size: '1344x768', prompt: `Dark abandoned server room with rows of tall black server racks fading into deep perspective, single terminal workstation glowing pale teal on a desk, thick cable bundles on floor, one flickering fluorescent tube, dust motes in the terminal light, ${STYLE}` },
  { name: 'bright', size: '1344x768', prompt: `A pale young woman with short dark hair in a worn coat standing calmly amid a ruined looted jewelry store at night, she holds a small glowing amber amulet pendant on a chain, broken glass display cases and scattered diamonds on the floor, soft warm amulet light against cold blue ruins, dust in the air, ${STYLE}` },
  { name: 'flickerer', size: '864x1152', prompt: `Terrifying humanoid entity made of cracked pale ceramic statue material caught mid-lunge motion, severe motion blur and digital glitch distortion tearing across its form, flickering duplicate afterimages, standing in a dark corridor lit by a failing red light, extreme horror atmosphere, ${STYLE}` },
  { name: 'briefcase', size: '1152x864', prompt: `A featureless matte gray metal briefcase with yellow-black hazard warning straps lying at the center of an empty containment cell floor, its edges subtly blurred and smeared as if the image itself cannot remember its exact shape, containment chamber with thick observation window, clinical and unsettling, ${STYLE}` },
  { name: 'slender', size: '1344x768', prompt: `A colossal towering impossibly thin faceless humanoid entity shrouded in storm fog striding across a night desert, military attack helicopters and jets swarming around it firing bright tracer rounds, explosions blooming on its body, desperate apocalyptic scale battle, ${STYLE}` },
  { name: 'pit', size: '1344x768', prompt: `Interior of a vast dark industrial containment chamber with a gigantic bottomless square pit in the center, narrow catwalks and thick black cables converging toward the pit edge, faint ominous deep red glow rising from the abyss below, cathedral scale, a tiny lone figure standing at the pit edge, ${STYLE}` },
  { name: 'ending_a', size: '1344x768', prompt: `Blinding white-gold light erupting upward from a deep pit engulfing a dark industrial chamber, reality shattering like breaking glass around the light, a tiny silhouetted figure falling into the radiance, cosmic rebirth, overwhelming hope and sacrifice, ${STYLE}` },
  { name: 'ending_b', size: '1344x768', prompt: `A tiny lone figure standing on an endless dark cracked salt flat under a starless void black sky, one faint dying red glow on the far horizon, absolute stillness and emptiness, the quiet end of all things, melancholic, ${STYLE}` },
];

async function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateOne(zai: Awaited<ReturnType<typeof ZAI.create>>, spec: ImgSpec): Promise<{ name: string; success: boolean; error?: string }> {
  const outPath = path.join(OUT_DIR, `${spec.name}.png`);
  // 断点续传：跳过已生成的大于 10KB 的文件
  try {
    const st = fs.statSync(outPath);
    if (st.size > 10000) {
      console.log(`[SKIP] ${spec.name} already exists (${(st.size / 1024).toFixed(0)} KB)`);
      return { name: spec.name, success: true };
    }
  } catch {
    /* 不存在则继续 */
  }

  const delays = [4000, 10000, 25000, 40000]; // 重试退避
  for (let attempt = 0; attempt <= 3; attempt++) {
    try {
      const res = await zai.images.generations.create({ prompt: spec.prompt, size: spec.size });
      const b64 = res?.data?.[0]?.base64;
      if (!b64) throw new Error('empty base64 response');
      const buf = Buffer.from(b64, 'base64');
      if (buf.length < 10000) throw new Error('suspiciously small image');
      fs.writeFileSync(outPath, buf);
      console.log(`[OK] ${spec.name} (${(buf.length / 1024).toFixed(0)} KB)`);
      return { name: spec.name, success: true };
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[RETRY ${attempt + 1}/4] ${spec.name}: ${msg.slice(0, 160)}`);
      if (attempt < 3) await sleep(delays[attempt]);
    }
  }
  return { name: spec.name, success: false, error: 'exhausted retries' };
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const zai = await ZAI.create();
  const results: { name: string; success: boolean; error?: string }[] = [];
  for (const spec of IMAGES) {
    results.push(await generateOne(zai, spec));
    await sleep(3500); // 请求间隔，避免限流
  }
  fs.writeFileSync(SUMMARY_PATH, JSON.stringify(results, null, 2));
  const ok = results.filter((r) => r.success).length;
  console.log(`\nDONE: ${ok}/${IMAGES.length} images generated.`);
  if (ok < IMAGES.length) {
    console.log('FAILED:', results.filter((r) => !r.success).map((r) => r.name).join(', '));
  }
}

main().catch((e) => {
  console.error('FATAL', e);
  process.exit(1);
});
