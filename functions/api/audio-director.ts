interface Env { AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> } }
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
function json(data: unknown, status=200): Response { return new Response(JSON.stringify(data), {status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}}); }
function clean(v: unknown, n:number): string { return typeof v==="string" ? v.trim().slice(0,n) : ""; }

// Deterministic sentence boundary detection. Never split a sentence at commas or clause boundaries.
function splitSentences(source:string): string[] {
 const out:string[]=[]; let start=0;
 const isDigit=(ch:string|undefined)=>!!ch && ch>="0" && ch<="9";
 const isSpace=(ch:string|undefined)=>ch===" " || ch==="\n" || ch==="\r" || ch==="\t";
 const isClosing=(ch:string|undefined)=>!!ch && "”’\"')]}»".includes(ch);
 for(let i=0;i<source.length;i++){
  const ch=source[i];
  if(ch!=="." && ch!=="?") continue;
  if(ch==="." && isDigit(source[i-1]) && isDigit(source[i+1])) continue;
  let end=i+1;
  while(end<source.length && isClosing(source[end])) end++;
  if(end<source.length && !isSpace(source[end])) continue;
  while(end<source.length && isSpace(source[end])) end++;
  const part=source.slice(start,end);
  if(part.trim()) out.push(part);
  start=end;
  i=end-1;
 }
 const tail=source.slice(start);
 if(tail.trim()) out.push(tail);
 return out;
}

function groupSentences(sentences:string[]): string[] {
 const count=sentences.length;
 // Aim for 5–8 scenes when the source has enough sentences; never exceed two sentences per scene.
 // With fewer than five sentences, or more than sixteen, preserve the hard two-sentence limit instead.
 const sceneCount=count>=5 && count<=16 ? Math.min(8,Math.max(5,Math.ceil(count/2))) : Math.ceil(count/2);
 const base=Math.floor(count/sceneCount), extra=count%sceneCount;
 const groups:string[]=[]; let cursor=0;
 for(let i=0;i<sceneCount;i++){
  const take=base+(i<extra?1:0);
  groups.push(sentences.slice(cursor,cursor+take).join(""));
  cursor+=take;
 }
 return groups;
}

function voiceRole(index:number,total:number): keyof typeof VOICE_DIRECTIONS {
 if(index===0)return "hook";
 if(index===total-1)return "payoff";
 if(total>=5 && index===total-2)return "shift";
 if(index===1)return "problem";
 return "explanation";
}
const VOICE_DIRECTIONS = {"hook":"Speak in an intriguing, slightly hushed, and urgent tone, like revealing a hidden secret.","problem":"Speak with a serious, concerned, and grounded tone, emphasizing key numbers with a slight pause.","explanation":"Speak in a clear, engaging, and conversational educator tone, steady pacing.","shift":"Shift to a slightly dramatic and contemplative tone, slowing down slightly before the main reveal.","payoff":"Speak with a firm, warm, and inspiring resolution tone, confident and memorable."} as const;

function buildVoiceDirection(category:string,style:string,role:keyof typeof VOICE_DIRECTIONS,emotion:string):string {
 const c=category.toLocaleLowerCase("id-ID");
 let base="Use a natural, engaging, conversational Indonesian voice.";
 if(/alam|perjalanan/.test(c))base="Use an awe-filled, cinematic, calm documentary voice with gentle curiosity.";
 else if(/fesyen|kecantikan|gaya hidup|makanan|minuman/.test(c))base="Use a friendly, modern, enthusiastic, stylish voice, like sharing an interesting secret with a friend.";
 else if(/hewan|humor/.test(c))base="Use a cheerful, warm, expressive, playful voice with lively intonation and a subtle smile.";
 else if(/kesehatan|kebugaran|konten buatan ai|ekonomi|berita/.test(c))base="Use a credible, sharp, alert, reassuring investigative voice; stay measured around numbers and risks.";
 else if(/olahraga|seni kreatif|tarian/.test(c))base="Use an energetic, passionate, grounded expressive voice that builds emotional momentum.";
 const s=style.toLocaleLowerCase("id-ID");
 if(/object pov/.test(s))base+=" Speak from the subject's first-person perspective, intimate and characterful, without changing factual meaning.";
 else if(/detective|mystery/.test(s))base+=" Keep an investigative, curious delivery with controlled suspense; never withhold urgent safety information.";
 else if(/contrarian/.test(s))base+=" Deliver contrasts with confident, crisp emphasis, without sounding aggressive or overstating facts.";
 else if(/raw slice/.test(s))base+=" Keep it candid, relaxed, conversational, lightly witty, never theatrical or poetic.";
 const beats:Record<string,string>={hook:"Open with intriguing curiosity and a slightly hushed sense of urgency.",problem:"Sound serious and grounded; give key numbers or risks a slight pause.",explanation:"Explain clearly and conversationally at a steady pace.",shift:"Become more contemplative and slightly dramatic; slow subtly before the reveal.",payoff:"Resolve warmly and confidently with a memorable, firm finish."};
 return base+" "+(beats[role]||"Match the emotional movement of this scene.")+" Scene emotion: "+emotion+". Speak naturally in Indonesian.";
}

function parseModelObject(raw:string): any {
 try { return JSON.parse(raw); } catch {}
 const start=raw.indexOf("{");
 if(start<0) throw new Error("JSON model tidak ditemukan.");
 let depth=0,inString=false,escaped=false;
 for(let i=start;i<raw.length;i++){
  const ch=raw[i];
  if(inString){if(escaped)escaped=false;else if(ch==="\\")escaped=true;else if(ch==='"')inString=false;continue;}
  if(ch==='"'){inString=true;continue;}
  if(ch==="{")depth++;
  if(ch==="}" && --depth===0)return JSON.parse(raw.slice(start,i+1));
 }
 throw new Error("JSON model tidak lengkap.");
}

export const onRequestPost: PagesFunction<Env> = async ({request,env}) => {
 const origin=request.headers.get("Origin"); if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(!env.AI)return json({error:"Workers AI belum tersedia pada Preview."},503);
 let body:any; try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400)}
 const script=typeof body?.script==="string"?body.script:""; if(!script.trim()||script.length>22000)return json({error:"Naskah kosong atau melebihi 22.000 karakter."},400);
 const category=clean(body?.category,100)||"Umum";
 const narrativeStyle=clean(body?.narrativeStyle,100)||"Natural";
 const sentences=splitSentences(script); if(!sentences.length)return json({error:"Tidak ditemukan kalimat yang dapat diproses."},422);
 const chunks=groupSentences(sentences);
 const prompt=`Kamu adalah AI Audio Director. Beri arahan delivery suara untuk SETIAP scene yang sudah disediakan. Jangan mengubah, meringkas, menggabungkan, atau menulis ulang teks.
KONTEKS KONTEN: Kategori Fase 1 = ${category}. Gaya narasi Fase 2 = ${narrativeStyle}.
VOCAL PERSONA MATRIX WAJIB:
- Alam & Perjalanan: takjub, sinematik, tenang, ingin tahu; dari keajaiban/misteri ke penjelasan jernih lalu reflektif dan hangat.
- Fesyen & Kecantikan, Gaya Hidup, Makanan & Minuman: akrab, modern, antusias, stylish; kasual memancing perhatian, ekspresif pada detail, ringan di akhir.
- Hewan Peliharaan & Humor: ceria, hangat, ekspresif, playful; intonasi hidup, senyum terdengar, punchline renyah.
- Kesehatan & Kebugaran, Konten Buatan AI, Ekonomi/Berita: kredibel, tajam, waspada, meyakinkan; pembuka mendesak/kontras, serius pada angka/risiko, tegas-solutif.
- Olahraga, Seni Kreatif, Tarian: berenergi, passionate, puitis namun membumi; tensi membangun, emosional pada proses, menginspirasi di akhir.
Gabungkan matriks kategori dengan gaya narasi Fase 2. Gaya narasi adalah persona penyampaian, kategori adalah karakter dasar. Jangan biarkan satu meniadakan yang lain. Buat voice_direction bahasa Inggris yang spesifik untuk tiap scene, sesuai posisi naratif dan emosi kalimat. Pertahankan variasi dinamis dari hook sampai payoff.
ATURAN STRUKTUR WAJIB:
- Jumlah array "scenes" WAJIB antara 5 sampai 8 item jika jumlah kalimat sumber memungkinkan.
- Maksimal 2 kalimat utuh per item. Dilarang memotong di tengah klausa.
- Gunakan sceneId dan teks scene persis seperti input; jangan membuat atau menghapus scene.
- Jika jumlah scene input berada di luar 5–8 karena batas maksimal dua kalimat dan jumlah kalimat sumber, tetap pertahankan seluruh scene input tanpa melanggar batas dua kalimat.
Keluarkan JSON valid saja dengan bentuk: {"scenes":[{"sceneId":1,"emotion":"curious","deliveryStyle":"curious, conversational, build gentle suspense","voice_direction":"Speak in a curious, category-appropriate and emotionally expressive way.","speakingRate":1.0,"pitch":"natural","sentenceDirections":[{"text":"Exact first sentence.","emotion":"curious","deliveryStyle":"Begin with a curious, controlled lift.","voice_direction":"Deliver this sentence with focused curiosity."}]}]}. Untuk SETIAP scene, sentenceDirections WAJIB berisi satu item untuk SETIAP kalimat sumber, dengan teks identik karakter demi karakter termasuk tanda baca dan spasi; jangan menggabungkan atau mengubah teks. Arahan tiap kalimat harus spesifik terhadap fungsi Hook, Problem/Fact, Explanation, Shift, atau Payoff dan tetap konsisten dengan persona kategori + gaya narasi.
Satu objek untuk setiap sceneId. emotion singkat dari curious, tense, warm, emphatic, reflective, playful, calm, surprised. speakingRate angka 0.85 sampai 1.15 sebagai arahan internal, pitch deskriptif natural/low/slightly-high (bukan kontrol numerik). Bahasa Indonesia, gaya VO alami, bukan pembacaan berita.
Judul: ${clean(body.ideaTitle,250)}
Scene input: ${JSON.stringify(chunks.map((text,i)=>({sceneId:i+1,text,sentenceCount:splitSentences(text).length}))) }`;
 let modelTags:any[]=[]; let parseFallback=false;
 try {
  const result=await env.AI.run(MODEL,{messages:[{role:"system",content:`Keluarkan JSON murni. Jangan ubah teks atau jumlah scene. VOCAL PERSONA MATRIX (WAJIB): ${category} + ${narrativeStyle}. Alam & Perjalanan = awe-filled, cinematic, calm, curious; Fesyen & Kecantikan/Gaya Hidup/Makanan & Minuman = friendly, modern, enthusiastic, stylish; Hewan Peliharaan/Humor = cheerful, warm, expressive, playful; Kesehatan & Kebugaran/Konten Buatan AI/Ekonomi/Berita = credible, sharp, alert, reassuring; Olahraga/Seni Kreatif/Tarian = energetic, passionate, grounded and inspiring. Blend the category voice with the narrative persona: Object POV is intimate first-person and characterful; Detective/Mystery is investigative and suspenseful; Contrarian is crisp and confident without exaggeration; Raw Slice-of-Life is candid, relaxed and lightly witty. For every scene output a specific English voice_direction that adapts this combined persona to its narrative role and emotion, with dynamic variation from hook to payoff.`},{role:"user",content:prompt}],max_tokens:3000,temperature:0.2,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false}});
  const candidate=typeof result?.response==="string"?result.response:typeof result?.choices?.[0]?.message?.content==="string"?result.choices[0].message.content:"";
  try {
   const parsed=parseModelObject(candidate);
   modelTags=Array.isArray(parsed?.scenes)?parsed.scenes:Array.isArray(parsed?.tags)?parsed.tags:[];
   if(sentences.length>3 && modelTags.length===1){modelTags=[];parseFallback=true;}
   if(modelTags.length!==chunks.length){modelTags=[];parseFallback=true;}
  } catch { modelTags=[];parseFallback=true; }
 } catch {
  // The deterministic split remains usable even if the model response cannot be parsed or the tag call fails.
  modelTags=[];parseFallback=true;
 }
 const scenes=chunks.map((text,i)=>{
  const tag=modelTags.find((x:any)=>Number(x.sceneId)===i+1)||{};
  const role=voiceRole(i,chunks.length);
  const emotion=clean(tag.emotion,30)||"calm";
  const deliveryStyle=clean(tag.deliveryStyle,180)||"natural Indonesian narration";
  const voiceDirection=clean(tag.voice_direction,500)||buildVoiceDirection(category,narrativeStyle,role,emotion);
  const sentenceTexts=splitSentences(text);
  const proposed=Array.isArray(tag.sentenceDirections)?tag.sentenceDirections:[];
  const proposedValid=proposed.length===sentenceTexts.length && proposed.every((item:any,j:number)=>item && item.text===sentenceTexts[j]);
  const sentenceDirections=sentenceTexts.map((sentence,j)=>{
   const item=proposedValid?proposed[j]:{};
   const sentenceVoice=clean(item.voice_direction,500)||(j===0?voiceDirection:voiceDirection+" Continue the same emotional beat naturally; do not restart the delivery.");
   return {text:sentence,emotion:clean(item.emotion,30)||emotion,deliveryStyle:clean(item.deliveryStyle,180)||(j===0?deliveryStyle:deliveryStyle+", continue smoothly from the previous sentence"),voice_direction:sentenceVoice};
  });
  return {sceneId:i+1,sentenceCount:sentenceTexts.length,displayText:text,ttsText:text,emotion,deliveryStyle,voice_direction:voiceDirection,sentenceDirections,narrativeRole:role,speakingRate:Math.max(.85,Math.min(1.15,Number(tag.speakingRate)||1)),pitch:clean(tag.pitch,30)||"natural"};
 });
 if(scenes.some((s:any)=>!s.displayText||s.sentenceCount>2))return json({error:"Validasi scene gagal: setiap scene harus berisi maksimal dua kalimat utuh."},500);
 if(scenes.map((s:any)=>s.displayText).join("")!==script)return json({error:"Pemeriksaan teks gagal: potongan scene tidak identik dengan naskah asli."},500);
 return json({scenes,integrityVerified:true,sceneCount:scenes.length,sourceSentenceCount:sentences.length,splitRule:"period-or-question-mark-only",deterministicFallback:parseFallback});
};