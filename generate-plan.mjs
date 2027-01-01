// Baseline 2027 schedule. Regenerate plan.json with: node generate-plan.mjs > plan.json
// For a change, edit base values or add a dated override in this file. Only
// schedule assignments belong here; never commit private progress or personal notes.
const OT={"Genesis":50,"Exodus":40,"Leviticus":27,"Numbers":36,"Deuteronomy":34,"Joshua":24,"Judges":21,"Ruth":4,"1 Samuel":31,"2 Samuel":24,"1 Kings":22,"2 Kings":25,"1 Chronicles":29,"2 Chronicles":36,"Ezra":10,"Nehemiah":13,"Esther":10,"Job":42,"Ecclesiastes":12,"Song of Solomon":8,"Isaiah":66,"Jeremiah":52,"Lamentations":5,"Ezekiel":48,"Daniel":12,"Hosea":14,"Joel":3,"Amos":9,"Obadiah":1,"Jonah":4,"Micah":7,"Nahum":3,"Habakkuk":3,"Zephaniah":3,"Haggai":2,"Zechariah":14,"Malachi":4};
const G={"Matthew":28,"Mark":16,"Luke":24,"John":21};
const NT={"Acts":28,"Romans":16,"1 Corinthians":16,"2 Corinthians":13,"Galatians":6,"Ephesians":6,"Philippians":4,"Colossians":4,"1 Thessalonians":5,"2 Thessalonians":3,"1 Timothy":6,"2 Timothy":4,"Titus":3,"Philemon":1,"Hebrews":13,"James":5,"1 Peter":5,"2 Peter":3,"1 John":5,"2 John":1,"3 John":1,"Jude":1,"Revelation":22};
const expand=(books,whole=false)=>Object.entries(books).flatMap(([b,n])=>whole&&n<=4?[{b,whole:true,n}]:Array.from({length:n},(_,i)=>({b,ch:i+1})));
const o=expand(OT,true), gs=expand(G);
const letters="Aleph Beth Gimel Daleth He Waw Zayin Heth Teth Yodh Kaph Lamedh Mem Nun Samekh Ayin Pe Tsadhe Qoph Resh Shin Taw".split(" ");
const ps=Array.from({length:150},(_,i)=>i+1).flatMap(n=>n===119?letters.map((l,i)=>"Psalm 119:"+(8*i+1)+"–"+(8*i+8)+" ("+l+")"):["Psalm "+n]);
const ntRead=(...names)=>expand(Object.fromEntries(names.map(b=>[b,NT[b]])));
const ntPlan=[...gs,...ntRead("Acts"),...expand({Matthew:G.Matthew}),...ntRead("Romans","1 Corinthians","2 Corinthians","Galatians"),...expand({Mark:G.Mark}),...ntRead("Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon"),...expand({Luke:G.Luke}),...ntRead("Hebrews","James","1 Peter","2 Peter"),...expand({John:G.John}),...ntRead("1 John","2 John","3 John","Jude","Revelation")];
const format=r=>r.whole?r.b+" (whole book)":r.b+" "+r.ch;
const otFormat=rows=>rows.length===2&&!rows[0].whole&&!rows[1].whole&&rows[0].b===rows[1].b&&rows[1].ch===rows[0].ch+1?rows[0].b+" "+rows[0].ch+"–"+rows[1].ch:rows.map(format).join("; ");
const ames=[...[41,22].flatMap((n,b)=>Array.from({length:n},(_,i)=>"Marrow, Book "+["I","II"][b]+", chapter "+(i+1))),...[15,19,22,33,57].flatMap((n,b)=>Array.from({length:n},(_,i)=>"Cases, Book "+["I","II","III","IV","V"][b]+", chapter "+(i+1)))];
const subNotes={26:" (pp. 97–98)",27:" (pp. 99–100)",28:" (pp. 101–102)",29:" (pp. 103–104)",32:": revisit Lord’s Day 24",36:" (pp. 124–125)",37:" (p. 126)",52:" + Conclusion of the Lord’s Prayer"};
// Miles for Mon, Wed, Fri; week of Jan 4 through Oct 25.
const miles=[
[1.5,1.5,2],[1.5,2,2.25],[2,2,2.5],[1.5,1.5,2],
[2,2.5,2.75],[2,2.5,3],[2.5,2.5,3.25],[2,2,2.5],
[2.5,3,3.5],[2.5,3,3.75],[3,3,4],[2.5,2.5,3],[3,3.5,4.5],
[3,3.5,5],[3,4,5.5],[3,3,4.5],[3.5,4,6],
[3.5,4.5,6.5],[4,4.5,7],[3,4,5.5],[4,5,7.5],[4,5,8],
[4.5,5,8.5],[3.5,4.5,6.5],[4.5,5.5,9],[5,5.5,9.5],
[5,6,10],[4,5,8],[5,6,11],[5,6.5,12],[5,7,13],
[4,5.5,10],[5.5,7,14],[5.5,7.5,15],[6,8,16],
[5,6,12],[6,8,17],[6,8,18],[5,7,14],[6,8,19],
[5,6,12],[4,5,8],[3,2,null]];
const start=Date.UTC(2027,0,1), ms=86400000;
const fmtDate=d=>new Date(start+d*ms).toISOString().slice(0,10);
const workouts={0:[],1:["Push-ups","Rice bucket"],2:["Boxing","Goblet squats","Chin-ups"],3:["Push-ups","Rice bucket"],4:["Boxing","Goblet squats","Chin-ups"],5:["Push-ups","Rice bucket"],6:["Goblet squats","Chin-ups"]};
// Object keyed by YYYY-MM-DD. Overrides replace only specified fields.
const overrides={};
let ai=0, si=0;
const days={};
for(let d=0;d<365;d++){
  const date=fmtDate(d), weekday=new Date(start+d*ms).getUTCDay(), reads=o.slice(d*2,d*2+2), tomorrow=o.slice((d+1)*2,(d+2)*2).filter(r=>r.whole).map(r=>r.b);
  const skip=reads.some(r=>r.whole&&r.n>=2);
  const reading=[{id:"ot",label:"Old Testament",text:otFormat(reads)},{id:"proverbs",label:"Proverbs",text:"Proverbs "+(d%31+1)},{id:"psalm",label:"Psalms",text:ps[d%171]}];
  if(ntPlan[d])reading.push({id:"nt",label:"New Testament",text:format(ntPlan[d])});
  if(!skip){
    if(weekday===0){si++;reading.push({id:"ames",label:"Ames",text:"Substance, Lord’s Day "+si+(subNotes[si]||"")});}
    else if(ames[ai])reading.push({id:"ames",label:"Ames",text:ames[ai++]});
  }
  let run=null, runNote="";
  if(d===0){run={miles:1,kind:"Optional shakeout"};}
  else if(d>=3&&d<304&&[1,3,5].includes(weekday)){
    const row=miles[Math.floor((d-3)/7)], val=row?.[[1,3,5].indexOf(weekday)];
    if(val!=null)run={miles:val,kind:weekday===5?"Long run":weekday===3?"Easy / medium run":"Easy run"};
    else if(date==="2027-10-29")runNote="Rest before race day.";
  }
  if(date==="2027-10-30")run={miles:26.2,kind:"Marathon · provisional date"};
  if(d>302&&[1,3,5].includes(weekday))runNote="Post-marathon mileage not yet planned.";
  const notes=[];
  if(skip)notes.push("Ames is skipped on a whole-book OT day.");
  if(d===0)notes.push("After Ames, close the book and write one sentence: ‘Ames thinks ___ because ___.’");
  if(tomorrow.length)notes.push("Tomorrow: all of "+tomorrow.join(" and ")+".");
  if(date==="2027-10-30")notes.push("Silver Comet Marathon target date is provisional. The 2027 race date has not been confirmed.");
  if(run?.kind==="Long run"&&run.miles>=8)notes.push("Keep it conversational; adjust the next day's lifting if recovery requires it.");
  const day={reading,run,runNote,workouts:workouts[weekday],notes};
  if(date==="2027-10-30")day.workouts=[]; // race replaces Saturday strength
  if(date==="2027-10-29")day.workouts=[]; // full pre-race rest
  days[date]={...day,...overrides[date]};
}
if(o.length!==730||ps.length!==171||ntPlan.length!==349||ai!==209||si!==52||miles.length!==43)throw Error("Plan sequence totals do not match");
const out={year:2027,timezone:"America/New_York",updated:"2027-01-01",days};
console.log(JSON.stringify(out));
