interface Env { AI?: { run: (model: string, input: Record<string, unknown>) => Promise<any> } }
const MODEL = "@cf/google/gemma-4-26b-a4b-it";
function json(data: unknown, status=200): Response { return new Response(JSON.stringify(data), {status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff"}}); }
function clean(v: unknown, n:number): string { return typeof v==="string" ? v.trim().slice(0,n) : ""; }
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
export const onRequestPost: PagesFunction<Env> = async ({request,env}) => {
 const origin=request.headers.get("Origin"); if(origin&&new URL(origin).host!==new URL(request.url).host)return json({error:"Origin tidak diizinkan."},403);
 if(!env.AI)return json({error:"Workers AI belum tersedia pada Preview."},503);
 let body:any; try{body=await request.json()}catch{return json({error:"JSON permintaan tidak valid."},400)}
 const script=typeof body?.script==="string"?body.script:""; if(!script.trim()||script.length>22000)return json({error:"Naskah kosong atau melebihi 22.000 karakter."},400);
 const sentences=splitSentences(script); if(!sentences.length)return json({error:"Tidak ditemukan kalimat yang dapat diproses."},422);
 const chunks:string[]=[]; for(let i=0;i<sentences.length;i+=2)chunks.push(sentences.slice(i,i+2).join(""));
 const prompt=`Kamu adalah AI Audio Director. Untuk setiap scene berikut, tentukan arahan delivery suara. Jangan ubah teks, jangan membuat fakta baru. Output JSON valid saja: {"tags":[{"sceneId":1,"emotion":"curious","deliveryStyle":"curious, conversational, build gentle suspense","speakingRate":1.0,"pitch":"natural"}]}. Satu tag untuk setiap sceneId. emotion singkat dari curious, tense, warm, emphatic, reflective, playful, calm, surprised. speakingRate angka 0.85 sampai 1.15 sebagai arahan internal, pitch deskriptif natural/low/slightly-high (bukan kontrol numerik). Bahasa Indonesia, gaya VO alami, bukan pembacaan berita. Judul: ${clean(body.ideaTitle,250)}. Scene: ${JSON.stringify(chunks.map((text,i)=>({sceneId:i+1,text}))) }`;
 try {
 const result=await env.AI.run(MODEL,{messages:[{role:"system",content:"Keluarkan JSON murni. Dilarang mengubah atau menulis ulang teks scene."},{role:"user",content:prompt}],max_tokens:3000,temperature:0.2,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false}});
 const raw=typeof result?.response==="string"?result.response:typeof result?.choices?.[0]?.message?.content==="string"?result.choices[0].message.content:"";
 let parsed:any; try{parsed=JSON.parse(raw)}catch{const a=raw.indexOf("{"),b=raw.lastIndexOf("}");if(a<0||b<=a)throw new Error("Model tidak mengembalikan JSON tag yang valid.");parsed=JSON.parse(raw.slice(a,b+1));}
 const tags=Array.isArray(parsed?.tags)?parsed.tags:[];
 const scenes=chunks.map((text,i)=>{const tag=tags.find((x:any)=>Number(x.sceneId)===i+1)||{};return {sceneId:i+1,sentenceCount:Math.min(2,sentences.slice(i*2,i*2+2).length),displayText:text,ttsText:text,emotion:clean(tag.emotion,30)||"calm",deliveryStyle:clean(tag.deliveryStyle,180)||"natural Indonesian narration",speakingRate:Math.max(.85,Math.min(1.15,Number(tag.speakingRate)||1)),pitch:clean(tag.pitch,30)||"natural"};});
 if(scenes.some((s:any)=>!s.displayText))throw new Error("Ada scene kosong.");
 if(scenes.map((s:any)=>s.displayText).join("")!==script)throw new Error("Pemeriksaan teks gagal: potongan scene tidak identik dengan naskah asli.");
 return json({scenes,integrityVerified:true,sceneCount:scenes.length,sourceSentenceCount:sentences.length,splitRule:"period-or-question-mark-only"});
 }catch(e){return json({error:e instanceof Error?e.message:"AI Audio Director gagal."},502)}
};
