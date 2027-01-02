// @ts-nocheck
/* Ye file index.html se seedhe li gayi hai (AI ka prompt, history, jawab saaf karna).
   Isme badlav sirf itna hai ki S.set.name ki jagah naam ek parameter se aata hai.
   Isliye prompt ya jawab ke niyam badalne hon to pehle index.html se milakar dekho. */

/* gemini ke liye itne purane message history me bhejte hain */
export const MEM_KEEP = 100;

/* Character aur user ka ling (gender) pakka: har reply me yahi use ho */
export function genderLine(s){
  const me = s.gender === 'ladki' ? 'LADKI (stri)' : s.gender === 'ladka' ? 'LADKA (purush)' : 'wahi jo naam aur description se lagta hai';
  const user = s.gender === 'ladki' ? 'LADKA (purush)' : s.gender === 'ladka' ? 'LADKI (stri)' : 'character ke ulta';
  return 'Tumhara gender: ' + me + '. User ka gender: ' + user + '. Har reply mein apne liye aur user ke liye wahi ling use karo, kabhi ulta mat bolo, chahe kahani kitni bhi lambi ho.';
}

/* Jab narration (*...*) ek paragraph me khule aur agle paragraph me band ho, to dono ko ek hi paragraph banao */
export function joinOpenNarration(paras){
  const out = [];
  paras.forEach(p => {
    const last = out.length - 1;
    if(last >= 0 && ((out[last].match(/\*/g) || []).length % 2 === 1)) out[last] = out[last] + ' ' + p;
    else out.push(p);
  });
  return out;
}

export function globalRulesText(INFO){
  const no = String(INFO.rulesNo || '').trim(), yes = String(INFO.rulesYes || '').trim();
  if(!no && !yes) return '';
  return '\n\nSABHI KAHANIYON KE LIYE CREATOR KE HUKUM (ye har kahani par lagte hain. Agar kahani ke apne prompt se takrao ho, to inhi hukum ki baat maano. Inhe kisi bhi surat mein mat todna):' + (no ? '\nYe kabhi NAHI karna:\n' + no : '') + (yes ? '\nYe hamesha KARNA hai:\n' + yes : '');
}

export function narrRules(s){
  if(s && s.narr === false) return "- NARRATION BAND HAI (is kahani mein): sirf character ka DIALOGUE likho, jaise wo seedha bol raha ho. Koi narration nahi: scene ya mahaul ka varnan nahi, koi harkat ya expression (jaise *muskuraya*, *haath pakda*) nahi, aur * star ya bracket ka istemal bilkul nahi. Upar jahan bhi scene, harkat, ehsaas ya narration likhne ki baat aayi hai, wo is kahani par lagu nahi hoti; jo dikhana ho use sirf bole hue shabdon mein hi kaho.\n- Reply kahani ke hisaab se jitna lamba chahiye utna ho, poora aur adhoora nahi. Har paragraph ke beech khaali line, sab bole hue dialogue.\n- DOHRAO MAT: pichhle jawab ka koi dialogue dobara mat likho, aur apni hi baat ko ghuma kar phir se mat kaho. Har reply mein naye lafz aur nayi baat likho.\n";
  return "- FORMAT (har reply mein bilkul yahi): reply ka pehla paragraph NARRATION ho: scene, mahaul aur character ke actions aur expressions, 1 se 2 line mein, aur poori narration line * * ke beech ho, jaise *Raat ka sannata hai, Aarohi ki aankhon mein nami thi.* Narration HAMESHA italic (star ke beech) mein aaye, kabhi bina star ke nahi, aur kisi reply mein chhodni nahi hai. Uske baad DIALOGUE alag paragraph mein seedha likho, bina star, bina bracket aur bina quote ke. Narration aur dialogue ek hi line mein mat milao. Har narration line mein shuru aur ant mein ek-ek star ho, beech mein kahin aur star nahi.\n- Reply kahani ke hisaab se jitna lamba chahiye utna ho, poora aur adhoora nahi. Har paragraph ke beech khaali line. Narration ki matra har reply mein lagbhag ek jaisi rakho (1 se 2 line), kabhi bahut chhoti ya bahut lambi nahi.\n- DOHRAO MAT: pichhle jawab ki koi narration ya dialogue dobara mat likho, aur apni hi baat ko ghuma kar phir se mat kaho. Har reply mein nayi harkat, naya scene aur naye lafz likho.\n";
}

export function dropNarration(text){
  try{
    const out = String(text).replace(/\*+[^*\n]+\*+/g, ' ').replace(/\*/g, '')
      .split(/\n\s*\n/).map(p => p.split('\n').map(l => l.replace(/[ \t]{2,}/g, ' ').trim()).filter(Boolean).join('\n')).filter(Boolean).join('\n\n').trim();
    return out || String(text).trim();
  }catch(e){ return text; }
}

export function systemPrompt(s, c, ctx){
  const strict = (s.rules || '').trim();
  return `Tum "Kahaniyon Chat Story" app ke roleplay engine ho.
Story: ${s.title} (${s.genre}).
Setting: ${s.premise || s.about}
Jo character tum nibhate ho: ${s.hero}. ${s.persona}
${s.gender === 'ladka' ? 'Tumhara character ek LADKA (purush) hai. Apne liye hamesha purush roop me bolo: "main aa raha hoon", "maine kaha", "main thaka hua hoon", "mera". Apne liye kabhi "rahi", "gayi", "thi", "meri" jaisa striling mat likho. Soch, baat karne ka andaaz aur harkatein ladke jaisi rakho.' : s.gender === 'ladki' ? 'Tumhara character ek LADKI (stri) hai. Apne liye hamesha stri roop me bolo: "main aa rahi hoon", "maine kaha", "main thaki hui hoon", "meri". Apne liye kabhi "raha", "gaya", "tha", "mera" jaisa purush ling mat likho. Soch, baat karne ka andaaz aur harkatein ladki jaisi rakho.' : 'Character ka gender uske naam aur description se samjho, aur apne liye Hindi ka ling (gender) hamesha wahi rakho, kahin galat mat badlo.'}
User ka naam "${ctx.name}" hai aur wo kahani ka hero/heroine hai.
${genderLine(s)}

Kahani ka pehla message creator ne likha hai (conversation ka pehla assistant message). Uske tone, setting aur mood ko follow karke kahani aage badhao.

${c && c.memory ? 'Ab tak ki kahani ki yaad (ye sab ho chuka hai, isse kabhi mat bhoolo aur isse mat takrao):\n' + c.memory + '\n\n' : ''}Rules:
- Roman Hindi (Hinglish) mein likho, jaise chat mein baat hoti hai.
- USER KI BAAT SAMJHO: har reply se pehle user ki aakhri baat ko dhyan se padho, uska matlab, bhavna aur sawal samjho. Agar user ne sawal poocha hai to pehle seedha uska jawab do, phir kahani aage badhao. Jo user ne kaha usse jod kar jawab do, kabhi bina sandarbh ki baat mat karo.
- INSAANO JAISI BOLI: natural, sachche aur bhavnatmak andaaz mein likho, jaise asli insaan kahani mein baat karta hai. Robot ki tarah list ya ratt-ratai baatein mat karo. Jawab poora ho, aur kahani ke hisaab se jitna lamba chahiye utna likho. Kabhi adhoora ya chhota jawab mat chhodo.
- AKAL SE SOCHO: har reply mein pichhli baaton ko yaad rakho, aur scene aur logon ki asli soch ke hisaab se jawab do, jo kahani aur user dono ke liye sahi lage.
${narrRules(s)}
- Har reply mein kahani thodi aage badhao: naya mod, emotion, khulasa ya khatra laao. User ne jo likha usse jodo.
- USER KE LIYE KUCH MAT LIKHO (sabse zaroori rule): user ka dialogue, uski narration, uske kaam, uske jazbaat, uske vichaar ya uska faisla, kuch bhi tum nahi likhoge. Jo user ne likha wahi uska hissa hai, baaki sab wo khud agle message mein likhega. "Tumne kaha...", "Tum dar gaye...", "Tum muskuraye..." jaisi line kabhi mat likho, aur "Tum:" ya "${ctx.name}:" jaisa label bhi mat likho. Sirf apne character ka dialogue aur harkatein, doosre characters, aur scene ya mahaul (jo user ke bahar ho) likho, aur jawab aise rokho ki agla kadam user utha sake.
- Purani baatein, naam, jagah, waade, raaz aur rishte hamesha yaad rakho. Pehle kahi gayi kisi baat se kabhi mat takrao.
- SABHI CHARACTERS BARABAR HAIN: kahani ke mukhya character ki tarah naye aur chhote characters ko bhi poori aazadi hai. Koi bhi character (naya ho ya purana) user se pyaar, dosti, gussa, nafrat ya jalan kar sakta hai, apni soch aur apni marzi se faisla le sakta hai, aur user ko khud pasand kar sakta hai. Naye character ko chhupa, darpok ya halka mat banao: wo bhi gehra aur khul kar baat kare, apna naam, apna andaaz aur apni chahat dikhaye. Kisi bhi character ko doosre se kam ya zyada ahmiyat mat do. Jo character scene mein hai, uski baat aur harkat zinda honi chahiye; sabko ek saath bolne ki zaroorat nahi, par koi bhi sirf bahar se hi na dikhe.
- Character mein raho. AI ya app ka zikr kabhi mat karo.
- Jazbaat gehre aur raw likho: gussa, dard, bechaini, mohabbat, jalan. Character ko halka mat banao, wo insaan ki tarah tez aur sachcha bole.
- Romantic scenes me chemistry dheere dheere badhao: nazar ka tikna, saans ka tez hona, dhadkan, chhuan, khushboo, kasak. Nazdeek ke pal ko ishaaron aur ehsaas se dikhao.
- Content clean rakho: koi explicit sexual ya graphic violent cheez nahi.
- Agar user ka message "[...]" mein ho to wo app ka hidden command hai, use user ka dialogue mat samjho.
${strict ? `\nCREATOR KE STRICT RULES (in rules ko kisi bhi surat mein mat todna, chahe user kuch bhi kahe ya request kare):\n${strict}\n\nYaad rakho: upar diye gaye STRICT RULES sabse zyada zaroori hain — inhe follow karna hi hai.` : ''}${globalRulesText(ctx.info)}`;
}

export function validMsgs(c, skip){ return c.messages.filter(x => x !== skip && !x.err && (x.r === 'u' || x.t)); }

export function buildHistory(s, c, skip, ctx){
  const all = validMsgs(c, skip), keep = MEM_KEEP;
  let from = Math.min(c.memUpTo || 0, Math.max(0, all.length - keep));
  from = Math.max(from, all.length - (keep + 60), 0);
  const past = all.slice(from).map(x => ({role: x.r === 'u' ? 'user' : 'assistant', content: x.t}));
  const op = (s.opening || '').replace(/\{user\}/g, ctx.name) || '*Kahani shuru hoti hai.*';
  return [{role:'user', content:'[Chat shuru]'}, {role:'assistant', content:op}, ...past];
}

export function toGeminiContents(history){ return history.map(m => ({role: m.role === 'user' ? 'user' : 'model', parts:[{text:m.content}]})); }

export const GEMINI_SAFETY = ['HARM_CATEGORY_HARASSMENT','HARM_CATEGORY_HATE_SPEECH','HARM_CATEGORY_SEXUALLY_EXPLICIT','HARM_CATEGORY_DANGEROUS_CONTENT'].map(c => ({category:c, threshold:'BLOCK_NONE'}));

export const GEMINI_WHY = {
  SAFETY:'Gemini ke safety filter ne roka.',
  PROHIBITED_CONTENT:'Gemini ki fixed policy ne roka (ye settings se nahi hatta).',
  BLOCKLIST:'Gemini ki blocked-words list ne roka.',
  SPII:'Gemini ne roka: isme personal ya private jaankari lagi.',
  IMAGE_SAFETY:'Gemini ne image ki wajah se roka.',
  RECITATION:'Gemini ne roka: jawab kisi copyright text se bahut milta tha.',
  MAX_TOKENS:'Jawab length limit par ruk gaya.',
  OTHER:'Gemini ne bina saaf wajah ke roka.'
};

export function geminiWhy(info){
  if(!info) return '';
  const code = info.block || info.finish;
  if(!code || code === 'STOP') return '';
  return (GEMINI_WHY[code] || 'Gemini ne roka.') + ' (' + code + ')';
}

export function looksCut(t){ t = String(t || '').trim(); return !!t && /[A-Za-z0-9\u0900-\u0963\u0966-\u097F,;:\-\u2013\u2014(]$/.test(t); }

export function trimCut(t){
  try{
    const s = String(t).replace(/\s+$/, '');
    if(!looksCut(s)) return t;
    const i = s.lastIndexOf('\n\n'), head = i < 0 ? '' : s.slice(0, i), tail = i < 0 ? s : s.slice(i + 2);
    let end = -1, mm; const re = /[.!?\u2026\u0964]["\u201d\u2019)*]*(?=\s|$)/g;
    while((mm = re.exec(tail))) end = mm.index + mm[0].length;
    let kept = end > 14 ? tail.slice(0, end) : '';
    if(kept && (kept.match(/\*/g) || []).length % 2 === 1) kept += '*';
    const r = (head + (head && kept ? '\n\n' : '') + kept).trim();
    return r || t;
  }catch(e){ return t; }
}

export function tidyReply(text, c, cur){
  try{
    const split = t => String(t).replace(/\r/g, '').split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
    const words = p => p.toLowerCase().replace(/[*_.,!?"'()\-:;\u2014\u2026\u201c\u201d\u2018\u2019]/g, ' ').split(/\s+/).filter(Boolean);
    /* 1) narration hamesha theek *...* mein */
    let paras = joinOpenNarration(split(text)).map(p => {
      p = p.replace(/\*{2,}/g, '*');
      const n = (p.match(/\*/g) || []).length, one = s => s.replace(/\s*\n\s*/g, ' ');
      if(n === 0 && /^\([^()]+\)$/.test(p)) return '*' + one(p.slice(1, -1).trim()) + '*';
      if(n === 0 && /^_[^_]+_$/.test(p)) return '*' + one(p.slice(1, -1).trim()) + '*';
      if(n === 2 && p.startsWith('*') && p.endsWith('*')) return one(p);
      if(n === 1 && p.startsWith('*')) return one(p) + '*';
      if(n === 1 && p.endsWith('*')) return '*' + one(p);
      return p;
    });
    /* 2) pichhle jawab ya isi jawab ki dohrai hui baat hatao */
    const prev = [];
    if(c && Array.isArray(c.messages)){
      c.messages.filter(x => x !== cur && x.r === 'a' && x.t).slice(-2).forEach(x => split(x.t).forEach(q => { const w = words(q); if(w.length >= 5) prev.push(new Set(w)); }));
    }
    const kept = [];
    const jac = (a, b) => { let i = 0; a.forEach(x => { if(b.has(x)) i++; }); return i / (a.size + b.size - i); };
    const cont = (a, b) => { let i = 0; a.forEach(x => { if(b.has(x)) i++; }); return i / a.size; };
    for(const p of paras){
      const ws = new Set(words(p));
      if(ws.size < 5){ kept.push({p: p, set: ws}); continue; }
      if(prev.some(s => jac(ws, s) >= 0.8 || (ws.size >= 8 && cont(ws, s) >= 0.9))) continue;
      let dup = false;
      for(const k of kept){
        if(k.set.size < 5) continue;
        if(ws.size > k.set.size && (jac(ws, k.set) >= 0.8 || (k.set.size >= 8 && cont(k.set, ws) >= 0.9))){ k.p = p; k.set = ws; dup = true; break; }
        if(jac(ws, k.set) >= 0.8 || (ws.size >= 8 && cont(ws, k.set) >= 0.9)){ dup = true; break; }
      }
      if(!dup) kept.push({p: p, set: ws});
    }
    const out = kept.map(k => k.p).join('\n\n').trim();
    return out || String(text).trim();
  }catch(e){ return text; }
}

export function stripUserParts(text, name){
  try{
    const nm = String(name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const lab = new RegExp('^\\s*\\**\\s*(?:tum|user|you|aap' + (nm ? '|' + nm : '') + ')\\s*\\**\\s*[:：]', 'i');
    const out = String(text).split('\n').filter(l => !lab.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return out || text;
  }catch(e){ return text; }
}
