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
 const sentences=splitSentences(script); if(!sentences.length)return json({error:"Tidak ditemukan kalimat yang dapat diproses."},422);
 const chunks=groupSentences(sentences);
 const prompt=`Kamu adalah AI Audio Director. Beri arahan delivery suara untuk SETIAP scene yang sudah disediakan. Jangan mengubah, meringkas, menggabungkan, atau menulis ulang teks.
ATURAN STRUKTUR WAJIB:
- Jumlah array "scenes" WAJIB antara 5 sampai 8 item jika jumlah kalimat sumber memungkinkan.
- Maksimal 2 kalimat utuh per item. Dilarang memotong di tengah klausa.
- Gunakan sceneId dan teks scene persis seperti input; jangan membuat atau menghapus scene.
- Jika jumlah scene input berada di luar 5–8 karena batas maksimal dua kalimat dan jumlah kalimat sumber, tetap pertahankan seluruh scene input tanpa melanggar batas dua kalimat.
Keluarkan JSON valid saja dengan bentuk: {"scenes":[{"sceneId":1,"emotion":"curious","deliveryStyle":"curious, conversational, build gentle suspense","speakingRate":1.0,"pitch":"natural"}]}.
Satu objek untuk setiap sceneId. emotion singkat dari curious, tense, warm, emphatic, reflective, playful, calm, surprised. speakingRate angka 0.85 sampai 1.15 sebagai arahan internal, pitch deskriptif natural/low/slightly-high (bukan kontrol numerik). Bahasa Indonesia, gaya VO alami, bukan pembacaan berita.
Judul: ${clean(body.ideaTitle,250)}
Scene input: ${JSON.stringify(chunks.map((text,i)=>({sceneId:i+1,text,sentenceCount:splitSentences(text).length}))) }`;
 let modelTags:any[]=[]; let parseFallback=false;
 try {
  const result=await env.AI.run(MODEL,{messages:[{role:"system",content:"Keluarkan JSON murni. Jangan ubah teks atau jumlah scene."},{role:"user",content:prompt}],max_tokens:3000,temperature:0.2,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false}});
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
  const role=voiceRole(i,chunks.length); return {sceneId:i+1,sentenceCount:splitSentences(text).length,displayText:text,ttsText:text,emotion:clean(tag.emotion,30)||"calm",deliveryStyle:clean(tag.deliveryStyle,180)||"natural Indonesian narration",voice_direction:VOICE_DIRECTIONS[role],narrativeRole:role,speakingRate:Math.max(.85,Math.min(1.15,Number(tag.speakingRate)||1)),pitch:clean(tag.pitch,30)||"natural"};
 });
 if(scenes.some((s:any)=>!s.displayText||s.sentenceCount>2))return json({error:"Validasi scene gagal: setiap scene harus berisi maksimal dua kalimat utuh."},500);
 if(scenes.map((s:any)=>s.displayText).join("")!==script)return json({error:"Pemeriksaan teks gagal: potongan scene tidak identik dengan naskah asli."},500);
 return json({scenes,integrityVerified:true,sceneCount:scenes.length,sourceSentenceCount:sentences.length,splitRule:"period-or-question-mark-only",deterministicFallback:parseFallback});
};