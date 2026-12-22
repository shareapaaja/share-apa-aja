type Feed = { source: string; url: string; broad?: boolean };
const FEEDS: Record<string, Feed[]> = {
  edukasi: [{source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},{source:"ANTARA Tekno",url:"https://www.antaranews.com/rss/tekno.xml"},{source:"ANTARA Iptek",url:"https://megapolitan.antaranews.com/rss/iptek.xml"},{source:"ANTARA Pendidikan",url:"https://jogja.antaranews.com/rss/pendidikan.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  teknologi: [{source:"ANTARA Tekno",url:"https://www.antaranews.com/rss/tekno.xml"},{source:"ANTARA Iptek",url:"https://megapolitan.antaranews.com/rss/iptek.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  sains: [{source:"ANTARA Iptek",url:"https://megapolitan.antaranews.com/rss/iptek.xml"},{source:"ANTARA Tekno",url:"https://www.antaranews.com/rss/tekno.xml"},{source:"ANTARA Pendidikan & Iptek",url:"https://sulteng.antaranews.com/rss/humaniora-pendidikan-iptek.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  sejarah: [{source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},{source:"ANTARA Cerita Sejarah",url:"https://makassar.antaranews.com/rss/artikel-cerita-sejarah.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  alam: [{source:"ANTARA Warta Bumi",url:"https://www.antaranews.com/rss/warta-bumi.xml"},{source:"ANTARA Lingkungan",url:"https://megapolitan.antaranews.com/rss/lingkungan-hidup.xml"},{source:"ANTARA Flora & Fauna",url:"https://bengkulu.antaranews.com/rss/flora-fauna.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  hewan: [{source:"ANTARA Flora & Fauna",url:"https://bengkulu.antaranews.com/rss/flora-fauna.xml"},{source:"ANTARA Lingkungan",url:"https://megapolitan.antaranews.com/rss/lingkungan-hidup.xml"},{source:"ANTARA Warta Bumi",url:"https://www.antaranews.com/rss/warta-bumi.xml"}],
  kesehatan: [{source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},{source:"ANTARA Kesehatan & Lingkungan",url:"https://sulteng.antaranews.com/rss/humaniora-kesehatan-lingkungan-hidup.xml"},{source:"ANTARA Lifestyle",url:"https://www.antaranews.com/rss/lifestyle.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  finansial: [{source:"ANTARA Ekonomi Finansial",url:"https://www.antaranews.com/rss/ekonomi-finansial.xml"},{source:"ANTARA Ekonomi Bisnis",url:"https://www.antaranews.com/rss/ekonomi-bisnis.xml"},{source:"ANTARA Ekonomi",url:"https://www.antaranews.com/rss/ekonomi.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  gaming: [{source:"ANTARA Tekno",url:"https://www.antaranews.com/rss/tekno.xml"},{source:"ANTARA Hiburan",url:"https://www.antaranews.com/rss/hiburan.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  olahraga: [{source:"ANTARA Olahraga",url:"https://www.antaranews.com/rss/olahraga.xml"},{source:"ANTARA Sepakbola",url:"https://www.antaranews.com/rss/sepakbola.xml"},{source:"ANTARA Liga Indonesia",url:"https://www.antaranews.com/rss/sepakbola-liga-indonesia.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  budaya: [{source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},{source:"ANTARA Hiburan",url:"https://www.antaranews.com/rss/hiburan.xml"},{source:"ANTARA Seni Budaya",url:"https://sulteng.antaranews.com/rss/humaniora-seni-budaya.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  kuliner: [{source:"ANTARA Lifestyle",url:"https://www.antaranews.com/rss/lifestyle.xml"},{source:"ANTARA Kuliner",url:"https://bengkulu.antaranews.com/rss/kuliner.xml"},{source:"ANTARA Kuliner Makassar",url:"https://makassar.antaranews.com/rss/ekonomi-kuliner.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  travel: [{source:"ANTARA Wisata",url:"https://megapolitan.antaranews.com/rss/wisata.xml"},{source:"ANTARA Pariwisata & Budaya",url:"https://jogja.antaranews.com/rss/pariwisata-dan-budaya.xml"},{source:"ANTARA Lifestyle",url:"https://www.antaranews.com/rss/lifestyle.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
  misteri: [{source:"ANTARA Humaniora",url:"https://www.antaranews.com/rss/humaniora.xml"},{source:"ANTARA Cerita Sejarah",url:"https://makassar.antaranews.com/rss/artikel-cerita-sejarah.xml"},{source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true}],
};
const KEYWORDS: Record<string,string[]> = {
  edukasi:["pendidikan","sekolah","guru","siswa","belajar","kampus","riset","penelitian"],
  teknologi:["teknologi","digital","internet","aplikasi","gadget","ponsel","ai","inovasi","startup"],
  sains:["sains","ilmiah","riset","penelitian","ilmuwan","antariksa","astronomi","brin","nasa"],
  sejarah:["sejarah","arkeologi","museum","warisan","budaya","kerajaan"],
  alam:["lingkungan","iklim","hutan","laut","bumi","cuaca","sampah","konservasi","bencana"],
  hewan:["hewan","satwa","fauna","habitat","konservasi","spesies"],
  kesehatan:["kesehatan","medis","dokter","rumah sakit","penyakit","gizi"],
  finansial:["ekonomi","keuangan","rupiah","bank","bisnis","pasar","investasi","inflasi"],
  gaming:["game","gim","gaming","esports","e-sport"],
  olahraga:["olahraga","sepak bola","sepakbola","liga","timnas","atlet","pertandingan","turnamen"],
  budaya:["budaya","tradisi","seni","film","musik","bahasa","festival","warisan"],
  kuliner:["kuliner","makanan","masakan","restoran","pangan","resep","chef"],
  travel:["wisata","pariwisata","liburan","destinasi","hotel","perjalanan","turis"],
  misteri:["misteri","arkeologi","penemuan","fenomena","sejarah","penyelidikan","legenda"],
};
function decode(value:string):string {
 return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g," ")
 .replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">")
 .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim();
}
function tag(raw:string,name:string):string {
 const match=raw.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","i"));
 return match?decode(match[1]):"";
}
function parseFeed(xml:string,feed:Feed) {
 const rss=[...xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)].map(x=>x[1]);
 const entries=rss.length?rss:[...xml.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)].map(x=>x[1]);
 return entries.map(raw=>{
  const lm=raw.match(/<link(?:\s+[^>]*?href=["']([^"']+)["'][^>]*\/?>|<link[^>]*>([\s\S]*?)<\/link>)/i);
  const guid=tag(raw,"guid");
  const encoded=raw.match(/<content:encoded[^>]*>([\\s\\S]*?)<\\/content:encoded>/i);
  return {title:tag(raw,"title"),summary:(tag(raw,"description")||tag(raw,"summary")||(encoded?decode(encoded[1]):"")).slice(0,500),
   url:(lm?.[1]||decode(lm?.[2]||"")||(/^https?:\\/\\//i.test(guid)?guid:"")).trim(),publishedAt:tag(raw,"pubDate")||tag(raw,"published")||tag(raw,"updated"),source:feed.source,sourceUrl:feed.url,broad:feed.broad};
 }).filter(x=>x.title&&/^https?:\/\//i.test(x.url));
}
export async function onRequestGet({request}:{request:Request}):Promise<Response>{
 const category=(new URL(request.url).searchParams.get("category")||"").toLowerCase(), feeds=FEEDS[category];
 if(!feeds)return Response.json({category,error:"Unsupported category",news:[]},{status:400,headers:{"Cache-Control":"no-store"}});
 const fetchedAt=new Date().toISOString();
 const results=await Promise.allSettled(feeds.map(async feed=>{
  const response=await fetch(feed.url,{headers:{Accept:"application/rss+xml, application/xml, text/xml"},signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error("Feed returned "+response.status);
  return parseFeed(await response.text(),feed);
 }));
 const good=results.filter((x):x is PromiseFulfilledResult<ReturnType<typeof parseFeed>>=>x.status==="fulfilled");
 const seen=new Set<string>(), keywords=KEYWORDS[category]||[];
 const news=good.flatMap(x=>x.value).filter(item=>{
  const key=item.url.toLowerCase().replace(/[#?].*$/,""); if(seen.has(key))return false; seen.add(key);
  const text=(item.title+" "+item.summary).toLocaleLowerCase("id-ID");
  return !item.broad||keywords.some(word=>text.includes(word));
 }).sort((a,b)=>(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0)).slice(0,30);
 if(!good.length)return Response.json({category,fetchedAt,news:[],error:"Semua sumber berita sedang tidak dapat diakses."},{status:502,headers:{"Cache-Control":"no-store"}});
 return Response.json({category,fetchedAt,sourceCount:good.length,failedSources:results.filter((x)=>x.status==="rejected").length,news},{headers:{"Cache-Control":"public, max-age=600"}});
}
