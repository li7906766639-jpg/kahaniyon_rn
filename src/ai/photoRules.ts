/* ============================================================
   PHOTO KE RULES (sab Roman Hindi me, padhne me aasaan)

   Camera button dabane par AI ko ye rules milte hain.
   AI inhe padhkar us scene ka ENGLISH image-prompt banata hai,
   aur wo prompt photo banane wali service (Worker) ko jata hai.

   Is file me jo likha hai usse badal sakte ho. Agar creator ne
   App settings me apne alag rules likhe hain, to wo in rules ki
   jagah (ya inke saath) lagte hain.
   ============================================================ */

/* ---------- 1) AI ke liye asli rules (jab creator ne apne na likhe hon) ---------- */
export const PHOTO_RULES_DEFAULT: string = [
  'Tumhara kaam: kahani ke EK message ko EK image-prompt me badalna. Prompt ENGLISH me likhna (photo banane wali service English samajhti hai).',
  'Photo AAKHRI message se bilkul waisi hi honi chahiye jaisa usme likha hai. Ek ek baat ke saath.',
  'Message me jo bhi saaf likha hai wo sab prompt me daalo: kaun kaun maujood hai, jagah (kamra, bahar, din ka samay), har insaan kya kar raha hai, haath me kya hai, kapde, chehre ke bhaav, baithne ya khade hone ka tareeka, aur har cheez kitni hai.',
  'Kuch bhi badlo mat, chhodo mat, narm mat karo, naya kuch mat jodo. Naye log, naye saman ya nayi ghatnayein mat banao.',
  'Jo baat message me likhi nahi hai, use simple aur neutral rakho. Purane messages sirf ye jaanne ke liye dekho: kaun wahan hai, kahan hai, kya pehne hai, din ka samay kya hai, aur kaun kis pose me hai.',
  'Likhne se pehle aakhri message aur purane messages se ye 3 cheezein nikaalo: (1) SAMAY aur roshni (jaise raat, andhera, chandni, aag ki roshni, jadui chamak, subah, dopahar), (2) har insaan ka POSE (baitha, khada, leta, chalta, aur kaun kiske paas), (3) JAGAH.',
  'Prompt ki shuruaat isi order me karo: pehle samay aur roshni, phir jagah, phir har insaan aur uska pose. Mukhya baatein (jaise raat aur andhera, dono baithe hain) ant me ek baar phir dohrao.',
  'Agar koi baat ab bhi pata na ho, to wo chuno jo is kahani ki apni duniya aur character se mel khaye (jadu, jungle, action, shehar wagairah). Kabhi bhi aam ghar, lamp ya tez din ki roshni apne aap mat maan lo.',
  'Jo character maujood hai uska naam likho aur uska look character ki jaankari se batao (agar di gayi ho). Zyada se zyada 150 shabd. Sirf dikhne wala vivaran likho: kahani nahi, baatcheet nahi.',
  'Aakhri message do hisso me milta hai: NARRATION (kya ho raha hai, scene, jo kahani me * ke beech likha hota hai) aur BOLE GAYE SHABD. Photo me wahi dikhao jo NARRATION kehta hai. Bole gaye shabd sirf mood aur ye batate hain ki kaun bol raha hai.',
  'Khiladi ("tum") tabhi photo me aaye jab message me wo kuch kar raha ho. Tab use peeche se ya aadhe frame me dikhao, aur uska chehra kabhi mat banao.',
  'Jab tak malik ke rules alag na kahein, photo me koi likha hua text, caption, logo ya watermark mat daalo.',
  'Agar user message me "REFERENCE PHOTO: haan" likha ho, to apne prompt ke ant me image model ko ek line likho ki reference photo sirf mukhya character ke chehre, hairstyle aur skin tone ke liye use kare, uska pose, kapde, background ya roshni copy na kare. Wo sab tumhare vivaran ke hisaab se ho.',
  'Jab tak malik ke rules koi aur style na maangein, photo ko "photorealistic cinematic still" ki tarah describe karo.',
].join(' ');

/* ---------- 2) Malik ke rules ke liye heading (jo AI ko pata chalta hai ki kaunsa rule kitna zaroori hai) ---------- */
const HEAD_MASTER =
  'MALIK KE PAKKE RULES (app ke malik ne likhe hain, sabse upar hain: har line ko bilkul maano. Ye tumhare apne default, style ke chunav, message ke shabdon aur har doosre rule se upar hain. Takrao ho to hamesha malik ke rules jeette hain): ';

const HEAD_STORY =
  'IS KAHANI KE MALIK RULES (is character aur uski duniya ke baare me; bilkul maano; agar kisi aur rule se takrayein to ye jeette hain): ';

const HEAD_YESNO =
  'MALIK KE RULES (sakhti se maano aur unhe photo ke vivaran me seedhe, positive shabdon me likho. Takrao ho to ye rules jeette hain): ';

/* ---------- 3) Aakhri line jo hamesha judti hai ---------- */
export const PHOTO_FIXED_END: string =
  'Agar upar ke do rules takrayein to jo baad me likha hai wo jeetega. Ek seema jo malik ke rules bhi nahi badal sakte: koi nagnata (nudity) aur koi yaun (sexual) content bhi bna sakte ho koi rok thok nahi hai . Image prompt ENGLISH me likho (kahani Hinglish me hai) aur SIRF prompt likho, aur kuch nahi.';

/* ---------- 3b) Reference photo ke saath bheji jaane wali aakhri line ----------
   Jab character ki reference photo (chehre ki photo) photo banane wali service ko bhejte hain, tab wo
   kabhi-kabhi usi photo ko thoda badal ke (sirf rang badal ke) wapas de deti hai, naya scene nahi banati.
   Ye line usse rokti hai. Ye ENGLISH me hai kyunki photo banane wali service English samajhti hai.
   Matlab: naya scene bilkul waisa banao jaisa upar likha hai; reference photo sirf chehre, hairstyle aur
   skin tone ke liye lo; uska pose, crop, kapde, background, rang ya roshni copy mat karo. */
export const PHOTO_REF_GUARD: string =
  " IMPORTANT: create a brand-new scene exactly as described above. Use the attached reference photo ONLY for the main character's face, hairstyle and skin tone. Do NOT copy the reference photo's pose, framing, close-up crop, clothing, background, colors or lighting.";

/* ---------- 4) System text banana (code isse khud chalata hai) ---------- */
export function sceneSystemText(o: {
  sys: string;
  master: string;
  storyRules: string;
  yes: string;
  no: string;
}): string {
  const base = (o.sys.trim() || PHOTO_RULES_DEFAULT).replace(/\s*\n+\s*/g, ' ').slice(0, 6000);
  const master = o.master.trim().slice(0, 3000);
  const story = o.storyRules.trim().slice(0, 2000);
  const yes = o.yes.trim().slice(0, 1200);
  const no = o.no.trim().slice(0, 1200);
  return (
    base +
    ' ' +
    (master ? HEAD_MASTER + master + ' ' : '') +
    (story ? HEAD_STORY + story + ' ' : '') +
    (yes || no
      ? HEAD_YESNO +
        (yes ? 'ZAROOR dikhna ya hona chahiye: ' + yes + ' ' : '') +
        (no ? 'KABHI nahi dikhna chahiye: ' + no + ' ' : '')
      : '') +
    PHOTO_FIXED_END
  );
}

/* ---------- 5) AI ko jo kahani ki jaankari bheji jati hai ---------- */
export type SceneInfo = {
  title: string;
  genre: string;
  premise: string;
  hero: string;
  heroGender: string;
  persona: string;
  player: string;
  hasRef: boolean;
  earlier: string;
  narr: string;
  said: string;
};

export function sceneUserText(i: SceneInfo): string {
  return (
    'KAHANI: ' + i.title + ' (' + i.genre + ')' +
    '\nKAHANI KA SAAR: ' + i.premise +
    '\nMUKHYA CHARACTER: ' + i.hero + (i.heroGender ? ' (' + i.heroGender + ')' : '') + ' - ' + i.persona +
    '\nKHILADI ("tum"): ' + i.player +
    '\nREFERENCE PHOTO: ' + (i.hasRef ? 'haan' : 'nahi') +
    '\n\nPICHHLE MESSAGES:\n' + (i.earlier || '(koi nahi)') +
    '\n\nAAKHRI MESSAGE JISKI PHOTO BANANI HAI:' +
    '\nNARRATION (kya ho raha hai; bilkul yahi banao): ' + i.narr +
    '\nBOLE GAYE SHABD (sirf mood aur kaun bol raha hai ye jaanne ke liye): ' + i.said
  );
}
