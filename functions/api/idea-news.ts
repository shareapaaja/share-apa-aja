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
const COMMON_FEEDS: Feed[] = [
  {source:"Detik.com",url:"https://news.detik.com/berita/rss",broad:true},
  {source:"CNN Indonesia",url:"https://www.cnnindonesia.com/rss",broad:true},
  {source:"BBC News Indonesia",url:"https://feeds.bbci.co.uk/indonesia/rss.xml",broad:true},
  {source:"Tempo.co",url:"https://rss.tempo.co/",broad:true},
  {source:"Kompas.com",url:"https://nasional.kompas.com/rss",broad:true},
];
const KEYWORDS: Record<string,string[]> = {
  edukasi:["pendidikan","sekolah","guru","siswa","belajar","kampus","riset pendidikan","penelitian pendidikan","edukasi","kurikulum","ujian","rapor","raport","beasiswa","pelajar","mahasiswa"],
  teknologi:["teknologi","digital","internet","aplikasi","gadget","ponsel","kecerdasan buatan","artificial intelligence","inovasi digital","startup","software","robot","komputer","siber","perangkat"],
  sains:["sains","ilmiah","riset","penelitian","ilmuwan","antariksa","astronomi","nasa","fisika","kimia","biologi","eksperimen","penemuan ilmiah","laboratorium"],
  sejarah:["sejarah","arkeologi","museum","warisan sejarah","kerajaan","peradaban","fosil","situs purbakala","artefak","sejarah indonesia"],
  alam:["lingkungan","iklim","hutan","pencemaran","sampah","konservasi","bencana alam","polusi","pemanasan global","ekosistem","keanekaragaman hayati","perubahan iklim"],
  hewan:["hewan","satwa","fauna","habitat","konservasi satwa","spesies","mamalia","burung","ikan","reptil","kucing","anjing","satwa liar"],
  kesehatan:["kesehatan","medis","dokter","rumah sakit","penyakit","gizi","nutrisi","kesehatan mental","vaksin","obat","pasien","pengobatan"],
  finansial:["ekonomi","keuangan","rupiah","bank","bisnis","pasar keuangan","investasi","inflasi","saham","kripto","crypto","bitcoin","pajak","perbankan","suku bunga"],
  gaming:["game","gim","gaming","esports","e-sport","mobile legends","mlbb","pubg","free fire","roblox","minecraft","playstation","game online"],
  olahraga:["olahraga","sepak bola","sepakbola","liga","timnas","atlet","pertandingan","turnamen","bulutangkis","basket","tenis","formula 1","f1","kompetisi olahraga"],
  budaya:["budaya","tradisi","seni","film","musik","bahasa","festival","warisan budaya","tari","teater","pameran","selebritas","hiburan"],
  kuliner:["kuliner","makanan","masakan","restoran","pangan","resep","chef","minuman","kopi","jajanan","hidangan"],
  travel:["wisata","pariwisata","liburan","destinasi","hotel","perjalanan","turis","penerbangan","bandara","pendakian","tempat wisata"],
  misteri:["misteri","fenomena misterius","belum terpecahkan","legenda","teka-teki","urban legend","anomali","fenomena aneh","kisah misteri"],
};
function normalizeText(value: string): string {
  return value.toLocaleLowerCase("id-ID").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").replace(/\s+/g," ").trim();
}
function termMatches(text: string, term: string): boolean {
  const normalizedText = " " + normalizeText(text) + " ";
  const normalizedTerm = normalizeText(term);
  return normalizedText.includes(" " + normalizedTerm + " ");
}
function publisherTrust(source: string): number {
  const name = source.toLocaleLowerCase("id-ID");
  if (name.includes("antara") || name.includes("bbc") || name.includes("kompas") || name.includes("tempo") || name.includes("cnn")) return 3;
  if (name.includes("detik")) return 2;
  return 1;
}
function relevance(item: {title:string;summary:string}, category: string) {
  const terms = KEYWORDS[category] || [];
  const titleHits = terms.filter(term => termMatches(item.title, term));
  const summaryHits = terms.filter(term => termMatches(item.summary, term));
  const score = titleHits.length * 5 + summaryHits.length * 2;
  const relevant = titleHits.length > 0 || summaryHits.length >= 2;
  return { relevant, score, matches: [...new Set([...titleHits, ...summaryHits])].slice(0,5) };
}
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
  const encoded=tag(raw,"description")||tag(raw,"summary");
  return {title:tag(raw,"title"),summary:encoded.slice(0,500),
   url:(lm?.[1]||decode(lm?.[2]||"")||(guid.startsWith("http")?guid:"")).trim(),publishedAt:tag(raw,"pubDate")||tag(raw,"published")||tag(raw,"updated"),source:feed.source,sourceUrl:feed.url,broad:feed.broad};
 }).filter(x=>x.title&&/^https?:\/\//i.test(x.url));
}
export async function onRequestGet({request}:{request:Request}):Promise<Response>{
 const category=(new URL(request.url).searchParams.get("category")||"").toLowerCase(), feeds=FEEDS[category];
 if(!feeds)return Response.json({category,error:"Unsupported category",news:[]},{status:400,headers:{"Cache-Control":"no-store"}});
 const fetchedAt=new Date().toISOString();
 const selectedFeeds=[...feeds,...COMMON_FEEDS.filter(common=>!feeds.some(feed=>feed.source===common.source))];
 const results=await Promise.allSettled(selectedFeeds.map(async feed=>{
  const response=await fetch(feed.url,{headers:{Accept:"application/rss+xml, application/xml, text/xml"},signal:AbortSignal.timeout(7000)});
  if(!response.ok)throw new Error("Feed returned "+response.status);
  return {source:feed.source,items:parseFeed(await response.text(),feed)};
 }));
 const good=results.filter((x): x is PromiseFulfilledResult<{source:string;items:ReturnType<typeof parseFeed>}> => x.status==="fulfilled");
 const succeededSources=[...new Set(good.map(result=>result.value.source))];
 const failedSources=results.flatMap((result,index)=>result.status==="rejected"?[selectedFeeds[index].source]:[]);
 const candidates=good.flatMap(x=>x.value.items).map(item=>{
  const match=relevance(item,category);
  const trust=publisherTrust(item.source);
  const completeness=Math.min(3,Math.floor((item.summary||"").length/180));
  const parsedDate=Date.parse(item.publishedAt);
  const ageHours=Number.isFinite(parsedDate)?Math.max(0,(Date.now()-parsedDate)/3600000):Infinity;
  const freshness=Number.isFinite(ageHours)?Math.max(0,Math.round(12-Math.min(12,ageHours/24))):0;
  return {...item,relevanceScore:match.score,matchedTerms:match.matches,freshnessScore:freshness,publisherScore:trust,completenessScore:completeness,rankingScore:match.score*10+freshness+trust*2+completeness,relevant:match.relevant};
 }).filter(item=>item.relevant);
 const seenUrls=new Set<string>(),seenTitles=new Set<string>();
 const unique=candidates.filter(item=>{
  const canonical=item.url.toLowerCase().replace(/[#?].*$/,"");
  const title=normalizeText(item.title);
  if(seenUrls.has(canonical)||seenTitles.has(title))return false;
  seenUrls.add(canonical);seenTitles.add(title);return true;
 }).sort((a,b)=>b.rankingScore-a.rankingScore||(Date.parse(b.publishedAt)||0)-(Date.parse(a.publishedAt)||0));
 const news=unique.slice(0,7);
 if(!good.length)return Response.json({category,fetchedAt,sourcesAttempted:selectedFeeds.length,sourcesSucceeded:[],failedSources,newsCount:0,news:[],error:"Semua sumber berita sedang tidak dapat diakses."},{status:502,headers:{"Cache-Control":"no-store"}});
 return Response.json({category,fetchedAt,sourcesAttempted:selectedFeeds.length,sourcesSucceeded:succeededSources,failedSources,newsCount:news.length,maxResults:7,ranking:"category-relevance+publisher-trust+freshness+summary-completeness",news},{headers:{"Cache-Control":"public, max-age=300"}});
}
