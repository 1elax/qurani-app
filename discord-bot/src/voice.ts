import { spawn, type ChildProcess } from 'node:child_process';
import {createRequire} from 'node:module';
const ffmpeg = createRequire(import.meta.url)('ffmpeg-static') as string|null;
import { joinVoiceChannel,createAudioPlayer,createAudioResource,AudioPlayerStatus,VoiceConnectionStatus,entersState,StreamType,type VoiceConnection,type AudioPlayer } from '@discordjs/voice';
type Track={title:string;url:string;reader:string};
type Queue={connection:VoiceConnection;player:AudioPlayer;tracks:Track[];current:Track|null;process:ChildProcess|null;timer:ReturnType<typeof setTimeout>|null;channelId:string;startedAt:number;stopped:boolean};
const queues=new Map<string,Queue>();
function stopProcess(q:Queue){if(q.process){q.process.kill();q.process=null;}}
function destroy(id:string){const q=queues.get(id);if(!q)return; q.stopped=true;queues.delete(id);if(q.timer)clearTimeout(q.timer);stopProcess(q);q.player.stop(true);try{q.connection.destroy();}catch{}}
function next(id:string,q:Queue){
  if(q.stopped)return;stopProcess(q);const track=q.tracks.shift();q.current=track??null;
  if(!track){destroy(id);return;}
  q.startedAt=Date.now();
  const process=spawn(ffmpeg??'ffmpeg',['-nostdin','-loglevel','error','-i',track.url,'-vn','-f','s16le','-ar','48000','-ac','2','pipe:1'],{stdio:['ignore','pipe','ignore'],windowsHide:true});
  q.process=process;process.once('error',()=>{if(q.process===process){q.current=null;destroy(id);}});
  q.player.play(createAudioResource(process.stdout!,{inputType:StreamType.Raw}));
}
export function queueInfo(id:string){const q=queues.get(id);return q?{current:q.current,tracks:q.tracks.map(t=>t.title),channelId:q.channelId,status:q.player.state.status}:null;}
export async function enqueue(message:any,track:Track){
  const channel=message.member?.voice?.channel;
  if(!message.guildId||!channel)throw Error('ادخل روم صوتي أولًا.');
  const id=message.guildId;
  let q=queues.get(id);
  if(q&&q.channelId!==channel.id)throw Error('البوت مشغّل في روم صوتي آخر.');
  if(!q){
    const connection=joinVoiceChannel({channelId:channel.id,guildId:id,adapterCreator:message.guild.voiceAdapterCreator,selfDeaf:true,selfMute:false});
    const player=createAudioPlayer();
    q={connection,player,tracks:[],current:null,process:null,timer:null,channelId:channel.id,startedAt:0,stopped:false};
    queues.set(id,q);
    connection.subscribe(player);
    const queue=q;
    player.on(AudioPlayerStatus.Idle,()=>next(id,queue));
    player.on('error',()=>destroy(id));
    connection.on(VoiceConnectionStatus.Disconnected,()=>destroy(id));
    try {await entersState(connection,VoiceConnectionStatus.Ready,15000);}catch{destroy(id);throw Error('تعذّر الاتصال بالروم الصوتي.');}
  }
  if(q.tracks.length>=30)throw Error('قائمة الانتظار ممتلئة.');
  q.tracks.push(track);
  if(!q.current)next(id,q);
  return queueInfo(id);
}
export function voiceControl(guildId:string,channelId:string|undefined,action:string,minutes=0){
  const q=queues.get(guildId);
  if(!q||!channelId||q.channelId!==channelId)throw Error('لا توجد تلاوة في رومك.');
  switch(action){
    case 'pause':q.player.pause();break;
    case 'resume':q.player.unpause();break;
    case 'skip':q.player.stop(true);break;
    case 'stop':destroy(guildId);break;
    case 'sleep':if(!Number.isInteger(minutes)||minutes<1||minutes>180)throw Error('اختر مدة من 1 إلى 180 دقيقة.');if(q.timer)clearTimeout(q.timer);q.timer=setTimeout(()=>destroy(guildId),minutes*60000);break;
    default:throw Error('إجراء غير معروف.');
  }
}
export function closeVoice(){for(const id of [...queues.keys()])destroy(id);}


