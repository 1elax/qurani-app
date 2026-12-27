import {generateDailyQuranArtwork} from './quran-art.ts';
const value=process.argv[2]??'';
if(!/^\d{1,3}$/.test(value)||Number(value)<1||Number(value)>604){
  console.error('Invalid page');process.exitCode=1;
}else{
  try{const {generated}=await generateDailyQuranArtwork(Number(value));process.stdout.write(generated);}
  catch{console.error('Quran artwork unavailable');process.exitCode=1;}
}

