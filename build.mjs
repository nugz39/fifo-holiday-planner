import fs from 'node:fs/promises';
import sharp from 'sharp';
import report from './lib/fifo-report.cjs';
import {createHash} from 'node:crypto';
const photos={
  "ZQN": "The Shotover Jet. Queenstown NZ (9561460958).jpg",
  "CNS": "Great Barrier Reef Corals.jpg",
  "MEL": "Hosier Lane Street Art Melbourne.jpg",
  "ADL": "Stall at Central Market 1.jpg",
  "HBA": "Salamanca Markets, June 2026, Hobart, Tasmania.jpg",
  "DRW": "Sunset over Darwin's Mindil beach.jpg",
  "PER": "Quokka near Caroline Thomson Cabins, July 2026.jpg",
  "SYD": "Sydneyoperahouse at night.jpg"
};
const approvedPhotos={
  "hnd": {
    "sha256": "30121935ca9ca03e1241c7a62ab4fe8169cf0e5ed41d4a61fb511f899b57f92f",
    "label": "Tokyo city lights — AI-generated illustration approved by the site owner"
  },
  "hero": {
    "sha256": "72b4a5e91ca42a5f7ebd38567fd247b75f46baede49f7c5073abf3dc8813fa7c",
    "label": "Tanah Lot temple sunset"
  },
  "dps": {
    "sha256": "70df067e8a0bea9608a245dcddd8af342ffdfee291221f82589a8c274e447a94",
    "label": "Bali rice terraces"
  },
  "hkt": {
    "sha256": "e5942badbf50e081b18b38fd3d3d0e15f1ba15396f2bc312402bf1fb1ef75437",
    "label": "Thailand island lagoon"
  },
  "sin": {
    "sha256": "361d9611d110bbb7d89a48b6ce0d6f76470e9e9737ac1641662be3096a040ebd",
    "label": "Gardens by the Bay"
  },
  "ool": {
    "sha256": "a784cdbf2780146d7d19b127c309f8831490cae74237aa4f3209016105310915",
    "label": "Gold Coast theme park family ride"
  },
  "nan": {
    "sha256": "d01fec0416f03c46acfcc7d74f15ab095294d32450cdc63e40c43abc021e5a06",
    "label": "Fiji snorkelling"
  }
};
const dir='dist';await fs.mkdir(dir+'/images',{recursive:true});
for(const f of ['robots.txt','favicon.svg'])await fs.copyFile(f,dir+'/'+f);
await fs.mkdir(dir+'/assets',{recursive:true});
await fs.mkdir('.swingaway-qa/assets',{recursive:true});
await fs.copyFile('index.html','.swingaway-qa/index.html');
for(const f of ['planning-engine.js','annual-planner.js'])await fs.copyFile('assets/'+f,'.swingaway-qa/assets/'+f);
await fs.copyFile('travel.html',dir+'/index.html');
await fs.copyFile('fifo-planner.html',dir+'/fifo-planner.html');
const sample=report.createPlan({on:14,off:7,anchor:'2027-01-04',month:'2027-01',nights:7,leave:3,origin:'ADL',destination:'DPS',adults:2,ages:[1,4]},'2027-01-01');
await fs.writeFile(dir+'/sample-fifo-plan.html',report.renderReport(sample,{sample:true}));
await fs.copyFile('assets/fifo-preview.js',dir+'/assets/fifo-preview.js');
const ua='SwingAway/1.0 (https://fifo-holiday-planner.vercel.app; licensed image attribution)';
const headers={'User-Agent':ua,'Accept':'application/json'};
const clean=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim();
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const credits=[];
for(const [key,{sha256,label}] of Object.entries(approvedPhotos)){
 const file=await fs.readFile('assets/approved/'+key+'.webp');
 if(createHash('sha256').update(file).digest('hex')!==sha256)throw Error('Approved photo checksum mismatch: '+key);
 const meta=await sharp(file).metadata();
 if(meta.format!=='webp'||!meta.width||meta.width<640)throw Error('Invalid approved image: '+key);
 await fs.writeFile(dir+'/images/'+key+'.webp',file);
 credits.push('<li>'+escape(label)+(key==='hnd'?' — generated for SwingAway.':' — site owner supplied; original attribution and licence details not independently verified.')+'</li>');
 console.log('Verified exact owner-approved image '+key+' SHA256 '+sha256);
}
for(const [key,file] of Object.entries(photos)){
const width=['hero','DPS','HKT','NAN','OOL','SIN'].includes(key)?1600:1200;
const params=new URLSearchParams({action:'query',format:'json',titles:'File:'+file,prop:'imageinfo',iiprop:'url|extmetadata|size',iiurlwidth:String(width)});
const response=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{headers,signal:AbortSignal.timeout(25000)});
if(!response.ok)throw Error('Commons metadata '+response.status+' '+file);
const data=await response.json(),p=Object.values(data.query.pages)[0],info=p.imageinfo?.[0];
if(!info)throw Error('Missing file '+file);
const meta=info.extmetadata||{},license=clean(meta.LicenseShortName?.value),author=clean(meta.Artist?.value)||clean(meta.Credit?.value),licenseUrl=clean(meta.LicenseUrl?.value)||'https://creativecommons.org/publicdomain/zero/1.0/';
if(!/^(CC BY(?:-SA)? [234]\.\d|CC0|Public domain)/i.test(license)||!author)throw Error('Unverified licence or author '+file+' '+license);
const photo=await fetch(info.thumburl||info.url,{headers:{'User-Agent':ua},signal:AbortSignal.timeout(30000)});if(!photo.ok)throw Error('Photo '+photo.status+' '+file);
const raw=Buffer.from(await photo.arrayBuffer());const img=sharp(raw);const details=await img.metadata();if(!details.width||details.width<640)throw Error('Image too small '+file);
await img.rotate().resize({width,withoutEnlargement:true}).webp({quality:85}).toFile(dir+'/images/'+key.toLowerCase()+'.webp');
credits.push('<li><a href="'+escape(info.descriptionurl)+'">'+escape(file)+'</a> — '+escape(author)+' · <a href="'+escape(licenseUrl)+'">'+escape(license)+'</a> · resized and converted to WebP.</li>');
console.log('Verified '+key+' '+details.width+'px '+license);
await new Promise(r=>setTimeout(r,500));
}
await fs.writeFile(dir+'/photo-credits.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Photo credits | SwingAway</title><body style="font:16px/1.7 system-ui;max-width:850px;margin:40px auto;padding:20px"><a href="/">SwingAway home</a><h1>Photography credits</h1><p>Gallery photos supplied by the site owner. Other photographs from Wikimedia Commons retain their listed licences; see original for full attribution.</p><ul>'+credits.join('')+'</ul></body></html>');
const overlay=Buffer.from('<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="590" height="630" fill="#0F2942"/><text x="55" y="105" fill="#fff" font-size="38" font-family="sans-serif" font-weight="bold">SwingAway</text><text x="55" y="265" fill="#fff" font-size="64" font-family="sans-serif" font-weight="bold">Clock off.</text><text x="55" y="345" fill="#F58A73" font-size="64" font-family="sans-serif" font-weight="bold">Take off.</text><text x="55" y="450" fill="#fff" font-size="24" font-family="sans-serif">Holidays built around your FIFO roster.</text></svg>');
await sharp(dir+'/images/hero.webp').resize(1200,630,{fit:'cover'}).composite([{input:overlay}]).jpeg({quality:88}).toFile(dir+'/images/social.jpg');
console.log('All '+credits.length+' photos and social artwork packaged locally');
