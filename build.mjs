import fs from 'node:fs/promises';
import sharp from 'sharp';
const photos={
  "hero": "Tanah-Lot Bali Indonesia Pura-Tanah-Lot-01.jpg",
  "DPS": "Tegallalang Rice Terraces Bali.jpg",
  "SIN": "Supertrees by night.jpg",
  "OOL": "The Gold Coaster Dreamworld June 2021.jpg",
  "HKT": "Playa Maya, Ko Phi Phi, Tailandia, 2013-08-19, DD 13.JPG",
  "NAN": "Coral reef, Naviti island, Yasawa, Fiji - August 2016.jpg",
  "ZQN": "The Shotover Jet. Queenstown NZ (9561460958).jpg",
  "HND": "Shibuya crossing at night.jpg",
  "CNS": "Great Barrier Reef Corals.jpg",
  "MEL": "Hosier Lane Street Art Melbourne.jpg",
  "ADL": "Stall at Central Market 1.jpg",
  "HBA": "Salamanca Markets, June 2026, Hobart, Tasmania.jpg",
  "DRW": "Sunset over Darwin's Mindil beach.jpg",
  "PER": "Quokka near Caroline Thomson Cabins, July 2026.jpg",
  "SYD": "Sydneyoperahouse at night.jpg"
};
const dir='dist';await fs.mkdir(dir+'/images',{recursive:true});
for(const f of ['index.html','robots.txt','favicon.svg'])await fs.copyFile(f,dir+'/'+f);
await fs.mkdir(dir+'/assets',{recursive:true});
for(const f of ['planning-engine.js','annual-planner.js'])await fs.copyFile('assets/'+f,dir+'/assets/'+f);
const ua='SwingAway/1.0 (https://fifo-holiday-planner.vercel.app; licensed image attribution)';
const headers={'User-Agent':ua,'Accept':'application/json'};
const clean=s=>String(s||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').trim();
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const credits=[];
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
await fs.writeFile(dir+'/photo-credits.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Photo credits | SwingAway</title><body style="font:16px/1.7 system-ui;max-width:850px;margin:40px auto;padding:20px"><a href="/">SwingAway home</a><h1>Photography credits</h1><p>Photographs from Wikimedia Commons. Each image retains its listed licence; see original for full attribution.</p><ul>'+credits.join('')+'</ul></body></html>');
const overlay=Buffer.from('<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="590" height="630" fill="#0F2942"/><text x="55" y="105" fill="#fff" font-size="38" font-family="sans-serif" font-weight="bold">SwingAway</text><text x="55" y="265" fill="#fff" font-size="64" font-family="sans-serif" font-weight="bold">Clock off.</text><text x="55" y="345" fill="#F58A73" font-size="64" font-family="sans-serif" font-weight="bold">Take off.</text><text x="55" y="450" fill="#fff" font-size="24" font-family="sans-serif">Holidays built around your FIFO roster.</text></svg>');
await sharp(dir+'/images/hero.webp').resize(1200,630,{fit:'cover'}).composite([{input:overlay}]).jpeg({quality:88}).toFile(dir+'/images/social.jpg');
console.log('All '+credits.length+' photos and social artwork packaged locally');
