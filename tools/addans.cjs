// usage: node addans.js file.json "ge-01=B,ge-02=D,..." [lowConfidenceIds]
const fs=require('fs');const [f,s,low]=process.argv.slice(2);
const j=JSON.parse(fs.readFileSync(f));const a=j.answers||{};
s.split(',').forEach(p=>{const [k,v]=p.split('=');a[k.trim()]=v.trim()});
j.answers=a;
if(low){j.lowConfidence=[...new Set([...(j.lowConfidence||[]),...low.split(',')])]}
j.answersNote='Answers not in the source PDF were solved by Claude (AI) and are unverified.';
const ids=new Set(j.questions.map(q=>q.id));Object.keys(a).forEach(k=>{if(!ids.has(k))console.log('BAD ID',k)});
fs.writeFileSync(f,JSON.stringify(j,null,2));console.log(f,Object.keys(a).length,'answers');
