'use strict';
const http=require('node:http');const fs=require('node:fs');const path=require('node:path');const {URL}=require('node:url');
const {WebSocketServer,WebSocket}=require('ws');const {GameRoom,TICK_MS}=require('./game');
const configDir=path.join(__dirname,'..','servers');
const configs=[1,2,3,4].map(id=>JSON.parse(fs.readFileSync(path.join(configDir,`server-0${id}.json`),'utf8')));
const rooms=new Map(configs.map(c=>[String(c.id),new GameRoom(c)]));
const server=http.createServer((req,res)=>{if(req.url==='/healthz'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:true,rooms:rooms.size}));return;}res.writeHead(404);res.end('not found');});
const wss=new WebSocketServer({noServer:true,maxPayload:8192,perMessageDeflate:false});
server.on('upgrade',(req,socket,head)=>{let url;try{url=new URL(req.url,'http://localhost')}catch{socket.destroy();return;}if(url.pathname!='/ws'){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req,url));});
wss.on('connection',(ws,req,url)=>{
  if(url.searchParams.get('status')==='1'){ws.send(JSON.stringify({type:'rooms',rooms:[...rooms.values()].map(r=>r.publicStatus())}));ws.close(1000,'status complete');return;}
  const room=rooms.get(url.searchParams.get('room'));if(!room){ws.send(JSON.stringify({type:'error',code:'ROOM_NOT_FOUND',message:'Sala inválida.'}));ws.close(1008);return;}
  const player=room.admit(url.searchParams.get('team'));if(!player){ws.send(JSON.stringify({type:'full',roomId:room.config.id,players:room.count,capacity:10}));ws.close(1008,'room full');return;}
  ws.room=room;ws.playerId=player.id;ws.isAlive=true;
  ws.send(JSON.stringify({type:'welcome',id:player.id,team:player.team,state:room.snapshot()}));
  ws.on('pong',()=>{ws.isAlive=true;});
  ws.on('message',raw=>{let msg;try{msg=JSON.parse(raw.toString());}catch{return;}if(msg?.type==='input')room.updateInput(player.id,msg.input);else if(msg?.type==='ping')ws.send(JSON.stringify({type:'pong',at:Date.now()}));});
  ws.on('close',()=>{room.remove(player.id);});
  ws.on('error',()=>{});
});
const heartbeat=setInterval(()=>{for(const ws of wss.clients){if(ws.readyState!==WebSocket.OPEN)continue;if(!ws.isAlive){ws.terminate();continue;}ws.isAlive=false;ws.ping();}},15000);
const tick=setInterval(()=>{for(const room of rooms.values()){room.tick(TICK_MS);const msg=JSON.stringify({type:room.ended?'ended':'state',state:room.snapshot(),winner:room.ended?.winner,reason:room.ended?.reason});for(const ws of wss.clients)if(ws.readyState===WebSocket.OPEN&&ws.room===room)ws.send(msg);}},TICK_MS);
const port=Number(process.env.PORT)||3000;const socketPath=process.env.SOCKET_PATH;server.listen(socketPath||port,socketPath?undefined:(process.env.HOST||'0.0.0.0'),()=>console.log(`Fortress Cave WebSocket server listening on ${socketPath||port}; ${rooms.size} logical rooms`));
function shutdown(){clearInterval(tick);clearInterval(heartbeat);for(const ws of wss.clients)ws.close(1001,'server shutdown');server.close(()=>process.exit(0));setTimeout(()=>process.exit(1),5000).unref();}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
