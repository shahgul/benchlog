// The tool-board drawings: flat paint, one ink outline. Entry: key: [width, height, () => svg fragments].
// This is the only copy. The benchlog-add-item skill points here.
const K='#29233a',W='#fffdf8',S='#c8ccd4',D='#474c63',M='#6b7189',O='#e2603a',Y='#f4bd3d',G='#3b8a68',B='#4a78b8',A='#8cc3dc',N='#a9dac9';
const r=(x:number,y:number,w:number,h:number,q:number,f:string)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`;
const c=(x:number,y:number,q:number,f:string)=>`<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`;
const p=(d:string,f='none')=>`<path d="${d}" fill="${f}"/>`;
const flat=(d:string,f:string)=>`<path d="${d}" fill="${f}" stroke="none"/>`;
const tube=(d:string,w:number,f:string)=>`<path class="cable" d="${d}" fill="none" stroke-width="${w+5}"/><path class="cable" d="${d}" fill="none" stroke="${f}" stroke-width="${w}"/>`;
const rep=(n:number,f:(i:number)=>string)=>Array.from({length:n},(_,i)=>f(i)).join('');
const fan=(x:number,y:number,q:number,f:string)=>c(x,y,q,f)+rep(7,i=>`<path transform="rotate(${i*360/7} ${x} ${y})" d="M${x} ${y-6}Q${x+q*.55} ${y-q*.5} ${x+q*.2} ${y-q+4}" fill="none"/>`)+c(x,y,q*.24,Y);
const stick=(x:number,y:number,f:string)=>r(x+6,y+38,158,10,0,Y)+p(`M${x} ${y+10}l10-8h40l6 6h58l6-6h40l10 8v30h-170z`,f)+r(x+58,y+18,54,12,2,W)+rep(12,i=>p(`M${x+17+i*12.5} ${y+43}v4`));
const ring=(x:number,y:number,q:number)=>`M${x} ${y-q}a${q} ${q} 0 1 1-.1 0`;
const ART=({
laptop:[210,136,()=>r(30,5,150,100,8,D)+r(38,13,134,82,3,A)+flat('M39 74L104 14h30L50 94H39z','#b9deec')+r(92,40,66,40,3,W)+p('M101 52h46M101 62h32')+p('M12 105h186l8 16q0 10-10 10H14q-10 0-10-10z',S)+p('M84 105h42l-5 8H89z',W)],
phone:[100,150,()=>r(22,4,56,140,11,O)+r(28,10,44,128,6,'#f8e6c9')+c(50,18,2,K)+r(34,34,32,24,4,Y)+rep(6,i=>r(34+i%3*12,68+(i/3|0)*13,8,8,2,[G,B,O,A,Y,N][i]))+p('M42 130h16')],
tablet:[150,118,()=>r(5,6,140,106,10,D)+r(15,15,120,88,3,W)+p('M30 78q14-46 30-14t24-8 16-20')+c(108,40,9,Y)+p('M30 90h50')],
server:[150,104,()=>r(24,84,18,12,3,D)+r(108,84,18,12,3,D)+r(8,16,134,72,14,W)+p('M8 42h134')+rep(7,i=>p(`M${33+i*14} 25v8`))+c(28,64,8,G)+r(50,58,17,12,2,B)+r(74,58,17,12,2,B)+r(98,60,14,8,4,K)+c(126,64,2.5,O)],
monitor:[210,160,()=>r(99,118,12,30,0,S)+r(68,146,74,10,4,S)+r(4,6,202,114,6,D)+r(11,13,188,100,2,'#2f3450')+r(18,20,34,86,2,M)+r(62,26,68,7,3,Y)+r(62,41,112,7,3,A)+r(76,56,58,7,3,'#6fc29a')+r(76,71,94,7,3,O)+r(62,86,46,7,3,A)],
tv:[210,134,()=>p('M46 112l-18 18h22l10-18z',S)+p('M164 112l18 18h-22l-10-18z',S)+r(2,6,206,108,3,D)+r(8,12,194,96,1,B)+flat('M8 108V84q50-26 100-6t94-12v42z','#3d6aa8')+c(105,56,23,W)+p('M97 43l22 13-22 13z',O)],
webcam:[100,86,()=>p('M36 46h28l7 20H29z',S)+r(20,64,60,14,5,D)+r(8,8,84,42,21,D)+c(50,29,15,W)+c(50,29,8,B)+c(47,26,1.5,W)+c(78,29,2.5,O)],
keyboard:[210,88,()=>r(4,8,202,74,9,W)+rep(3,j=>rep(12,i=>r(13+i*15.6,16+j*15.6,12,12,2.5,j==0&&i==0?O:j==2&&i==11?Y:i>10||i==0?S:'#eee8f3')))+r(13,62.8,28,12,2.5,S)+r(45,62.8,90,12,2.5,A)+r(139,62.8,28,12,2.5,S)+r(172,62.8,12,12,2.5,S)+r(187,62.8,12,12,2.5,S)],
mouse:[100,112,()=>r(20,6,60,100,30,Y)+p('M50 6v42M20 48q30 12 60 0')+r(45,18,10,20,5,O)],
gpu:[210,108,()=>r(48,82,82,14,1,Y)+rep(9,i=>p(`M${56+i*8} 90v5`))+r(166,6,26,12,2,K)+r(14,14,190,72,9,D)+p('M96 14l22 72h12L108 14z',O)+fan(62,50,29,M)+fan(162,50,29,M)+r(4,4,11,100,2,S)+p('M9.500 22v14M9.500 46v14')],
cpu:[100,100,()=>rep(7,i=>r(20+i*9.300,4,5,92,1,Y)+r(4,20+i*9.300,92,5,1,Y))+r(10,10,80,80,6,G)+r(22,22,56,56,7,S)+p('M32 40h24M32 50h34M32 60h16')+p('M14 86v-9l9 9z',Y)],
motherboard:[150,152,()=>r(8,5,134,142,6,'#3d7f86')+r(3,16,24,54,3,S)+r(40,24,44,44,4,S)+r(50,34,24,24,2,W)+rep(4,i=>r(95+i*10,20,6,58,1,i%2?Y:W))+r(26,90,78,9,2,W)+r(26,106,56,8,2,K)+r(26,124,78,9,2,W)+r(112,96,22,26,3,O)+c(16,140,2.5,S)+c(134,140,2.5,S)+c(134,12,2.5,S)],
cooler:[150,140,()=>tube('M32 104q0 22 26 22h34q26 0 26-22',6,'#d08a58')+r(8,10,42,98,3,S)+r(100,10,42,98,3,S)+rep(7,i=>p(`M8 ${22+i*12}h42M100 ${22+i*12}h42`))+r(54,4,42,110,5,'#3d7f86')+p('M62 14l26 40-26 40M88 14L62 54l26 40')+c(75,54,8,Y)+r(48,122,54,14,3,S)],
ram:[210,80,()=>stick(34,0,D)+stick(6,27,O)],
ssd:[100,52,()=>r(86,14,11,24,0,Y)+r(4,8,84,36,3,G)+r(12,15,24,22,2,K)+r(42,15,24,22,2,K)+r(72,18,9,9,1,S)+c(5,26,3.500,W)],
psu:[150,108,()=>r(6,8,138,92,7,D)+c(58,54,37,M)+c(58,54,25,M)+c(58,54,13,M)+p('M58 17v74M21 54h74')+r(108,22,24,14,3,O)+p('M120 26v6')+r(106,50,28,32,5,W)+p('M114 60v5M126 60v5M120 70v5')],
hdd:[150,122,()=>r(20,5,110,112,7,S)+c(72,54,42,W)+c(72,54,28,W)+c(72,54,11,M)+p('M116 104L78 66l8-5 38 32z',Y)+c(115,100,8,D)+c(28,13,2,K)+c(122,13,2,K)+c(28,109,2,K)],
camera:[150,116,()=>r(112,20,18,12,3,O)+r(18,24,18,8,2,S)+p('M8 30h38l9-18h40l9 18h38v74q0 7-7 7H15q-7 0-7-7z',D)+p('M8 30h38l9-18h40l9 18h38v14H8z',S)+c(75,68,34,M)+c(75,68,24,K)+c(75,68,16,B)+flat(ring(68,62,4),W)+r(120,52,14,8,2,Y)],
lens:[150,112,()=>r(6,28,16,56,2,S)+r(20,18,58,76,4,D)+rep(5,i=>p(`M${30+i*9} 28v56`))+r(84,8,46,96,5,D)+r(75,14,11,84,2,O)+p('M96 34h14M96 44h22')+`<ellipse cx="130" cy="56" rx="13" ry="48" fill="${A}"/>`+flat('M126 24q-7 28-2 50 0-28 2-50z',W)],
headphones:[150,146,()=>tube('M29 94V68a46 46 0 0 1 92 0v26',10,D)+r(34,80,16,52,8,K)+r(100,80,16,52,8,K)+r(10,76,30,60,14,G)+r(110,76,30,60,14,G)+p('M20 92v28M130 92v28')],
mic:[150,150,()=>r(70,92,10,36,1,S)+tube('M42 50v14a33 33 0 0 0 66 0V50',5,D)+r(53,5,44,80,22,S)+rep(4,i=>p(`M${62+i*9} 14v30`))+r(53,48,44,10,0,O)+c(75,70,4,K)+r(38,128,74,16,8,D)],
earbuds:[100,96,()=>r(26,20,11,30,5,W)+c(33,16,11,W)+c(29,16,4,K)+r(63,20,11,30,5,W)+c(67,16,11,W)+c(71,16,4,K)+r(12,38,76,52,20,B)+p('M12 60h76')+c(50,72,2.500,Y)],
speaker:[210,112,()=>tube('M190 30q22 24 0 52',5,Y)+r(5,14,192,88,24,O)+r(20,28,162,60,14,'#b94727')+rep(12,i=>p(`M${32+i*12.500} 40v36`))+r(80,7,44,9,4,D)+r(76,50,50,16,3,W)],
ups:[150,140,()=>r(34,126,20,9,2,K)+r(96,126,20,9,2,K)+r(24,5,102,123,9,D)+r(40,20,70,32,4,N)+r(50,29,26,14,2,W)+r(53,32,13,8,0,G)+p('M88 32v8M96 32v8')+c(75,73,11,O)+p('M75 68v5')+rep(3,i=>p(`M48 ${98+i*9}h54`))],
usbcable:[150,132,()=>tube('M75 106q26 14 42-2',7,O)+tube(ring(72,60,48),7,O)+tube(ring(74,60,37),7,O)+tube(ring(72,62,26),7,O)+tube('M46 62q-18 40-26 48',7,O)+r(112,84,18,26,5,S)+r(116,74,10,11,3,W)+r(10,104,18,20,5,S)+r(62,4,22,42,4,K)],
dpcable:[100,112,()=>tube('M50 84q20 12 30 6',6,M)+tube(ring(48,46,35),6,M)+tube(ring(50,46,25),6,M)+tube(ring(48,48,15),6,M)+tube('M16 58v26',6,M)+r(5,82,22,16,3,K)+p('M9 98h14v9H9z',S)+r(72,76,22,20,3,K)+p('M76 96h14v9H76z',S)+r(41,4,16,32,3,Y)],
charger:[100,100,()=>r(30,5,8,22,2,S)+r(62,5,8,22,2,S)+r(16,22,68,72,14,W)+r(34,40,32,9,4.500,K)+r(34,56,32,9,4.500,K)+r(38,73,24,11,1,O)],
box:[100,96,()=>p('M12 32l38-18 38 18-38 18z',Y)+p('M12 32v40l38 18V50z',O)+p('M88 32v40L50 90V50z','#c94f2d')+p('M31 23l38 18v14')],
powerbank:[100,136,()=>r(36,2,28,12,3,S)+r(18,9,64,122,12,B)+p('M54 38L36 70h13l-4 26 19-34H51z',Y)+rep(4,i=>c(35+i*10,117,2.800,i<3?W:B))]
}) satisfies Record<string,[number,number,()=>string]>;
/** Other bodies for a kind, picked from the brand and name (see drawing.ts). Never stored; same size as the kind. */
const VARIANTS={
'phone-apple':[100,150,()=>r(18,4,64,140,14,'#7d8fb0')+r(24,11,37,38,10,'#5f7093')+c(34,22,7,K)+c(34,38,7,K)+c(51,30,7,K)+c(52,17,2.500,Y)],
'phone-pixel':[100,150,()=>r(20,4,60,140,14,'#a9dac9')+r(13,23,74,23,10,D)+c(32,34.500,7,K)+c(51,34.500,7,K)+c(72,34.500,3,Y)],
'phone-samsung':[100,150,()=>r(22,3,56,144,6,'#cfc0dc')+c(37,18,7,K)+c(37,36,7,K)+c(37,54,7,K)+c(53,18,3,Y)+p('M62 147v-7')],
'tablet-apple':[150,118,()=>r(30,2,84,9,4.500,W)+p('M114 2l10 4.500-10 4.500z',D)+r(8,15,134,100,12,S)+r(16,23,118,84,4,A)+rep(8,i=>r(27+i%4*26,36+(i/4|0)*26,18,18,5,[W,Y,O,G,B,W,N,Y][i]))+r(45,90,60,11,5,W)],
'tablet-gaming':[150,118,()=>r(3,20,144,82,14,D)+r(21,28,108,66,3,'#4a3f6b')+p('M82 36L56 66h17l-6 22 28-34H77z',Y)+r(9,40,6,42,3,O)+r(135,40,6,42,3,O)]
} satisfies Record<string,[number,number,()=>string]>;

export type ArtKey = keyof typeof ART
export type DrawingKey = ArtKey | keyof typeof VARIANTS
const ALL: Record<DrawingKey,[number,number,()=>string]> = { ...ART, ...VARIANTS }

export const isArtKey = (k: unknown): k is ArtKey => typeof k === 'string' && Object.hasOwn(ART, k)

export const artSize = (k: DrawingKey): [number, number] => [ALL[k][0], ALL[k][1]]

/** The inside of the drawing's <svg>. Built only from the constants above, never from user data. */
export const artMarkup = (k: DrawingKey) =>
  `<g stroke="${K}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">${ALL[k][2]()}</g>`
