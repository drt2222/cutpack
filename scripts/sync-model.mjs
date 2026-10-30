import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {catalog} from '../shared/collection.js';
const exports=['catalog','brands','defaultTheme','getTheme','themeStyle','brandInfo','stickersFor','categories','milestones','evaluateMilestones'];
writeFileSync('miniprogram/lib/collection.js','// Generated from shared/collection.js by npm run assets.\n'+readFileSync('shared/collection.js','utf8').replaceAll('export ','')+'\nmodule.exports={'+exports.join(',')+'};\n');
mkdirSync('public/stickers',{recursive:true});
const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;');
// Flat cup silhouette: natural proportions, a bent straw and a restrained brand wordmark.
for(const b of [...catalog,{id:'custom',color:'#8B748B',wordmark:'CUTPACK',onAccent:'#FFFFFF'}]){
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="180" viewBox="0 0 160 180">
 <g transform="rotate(-6 80 96)" stroke-linecap="round" stroke-linejoin="round">
 <path d="M82 46V24l19-11" fill="none" stroke="${b.color}" stroke-width="6"/>
 <path d="M42 57h76l-10 99q-.5 5-6 5H58q-5.5 0-6-5Z" fill="${b.color}" stroke="#FFFDFA" stroke-width="2"/>
 <path d="M44 44h72q4 0 5 4l2 6H37l2-6q1-4 5-4Z" fill="${b.color}"/>
 <text x="80" y="109" fill="${b.onAccent}" text-anchor="middle" font-family="Arial,PingFang SC,sans-serif" font-weight="500" font-size="${b.wordmark.length>7?8.5:11}" letter-spacing=".25">${escape(b.wordmark)}</text>
 </g></svg>`;
 writeFileSync(`public/stickers/${b.id}.svg`,svg);
}
// A matching monochrome cup mark lets the sidebar follow the selected brand theme.
const mark=`<g transform="rotate(-6 50 50)" fill="white" stroke-linecap="round" stroke-linejoin="round"><path d="M51 34V21l12-7" fill="none" stroke="white" stroke-width="4"/><path d="M29 42h42l-6 40q-.5 3-3 3H38q-2.5 0-3-3Z"/><path d="M30 34h40q2 0 3 2l2 4H25l2-4q1-2 3-2Z"/></g>`;
writeFileSync('public/sip-mark.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${mark}</svg>`);
const icon=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#37343A"/>${mark}</svg>`;
writeFileSync('public/icon.svg',icon);writeFileSync('design/app-icon.svg',icon);
console.log('Synced model, flat cup icon and 19 original cup/straw SVG stickers.');
