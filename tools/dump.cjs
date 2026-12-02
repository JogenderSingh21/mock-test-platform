const fs=require('fs');const j=JSON.parse(fs.readFileSync(process.argv[2]));
const [a,b]=[+process.argv[3]||0,+process.argv[4]||999];
const sets=Object.fromEntries(j.sets.map(s=>[s.id,s]));
const seen=new Set();
j.questions.slice(a,b).forEach(q=>{ if(q.setId&&!seen.has(q.setId)){seen.add(q.setId);console.log('SET',q.setId,JSON.stringify(sets[q.setId]))}
console.log(q.id,q.type,JSON.stringify(q.text),q.images.length?'IMG:'+q.images:'',q.options.map((o,i)=>'ABCDE'[i]+')'+o).join(' | '),q.answer??'')});
