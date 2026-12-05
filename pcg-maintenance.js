/* PCG maintenance gate. Only a server-confirmed flag can open the app. */
(function(root){
"use strict";
function snapshotState(s){
 if(!s||s.metadata?.fromCache!==false||s.metadata?.hasPendingWrites!==false)return "unavailable";
 if(!s.exists)return "unavailable";
 const d=s.data();
 if(!d||typeof d.active!=="boolean"||!Number.isSafeInteger(d.version)||d.version<0)return "unavailable";
 return d.active?"active":"maintenance";
}
function createGate({show,open,reload}){
 let started=false,locked=false;
 return function apply(state){
  if(locked)return;
  if(state==="active"){
   if(!started){started=true;try{open()}catch{locked=true;show("unavailable");}}
   return;
  }
  show(state==="maintenance"?"maintenance":"unavailable");
  if(started){locked=true;reload();}
 };
}
if(typeof module!=="undefined"&&module.exports)module.exports={snapshotState,createGate};
if(!root||!root.document)return;
const doc=root.document,section=doc.getElementById("pcg-maintenance");
const title=doc.getElementById("pcg-maintenance-title"),message=doc.getElementById("pcg-maintenance-message"),retry=doc.getElementById("pcg-maintenance-retry");
let timer,received=false;
function show(state){
 doc.documentElement.classList.add("pcg-gated");
 title.textContent=state==="maintenance"?"Sistema em manutenção":"Sistema temporariamente indisponível";
 message.textContent=state==="maintenance"?"Estamos realizando ajustes. O acesso será liberado assim que o serviço for reativado.":"Não foi possível confirmar a disponibilidade do serviço. Confira a conexão e tente novamente.";
 retry.hidden=false;
}
retry.addEventListener("click",()=>root.location.reload());
timer=root.setTimeout(()=>{if(!received)show("unavailable")},10000);
root.PCGMaintenance={start(db,init){
 const apply=createGate({show,open(){init();doc.documentElement.classList.remove("pcg-gated")},reload(){root.location.reload()}});
 try{
 db.collection("controle").doc("pcg").onSnapshot({includeMetadataChanges:true},s=>{
  const state=snapshotState(s);
  if(!received&&s.metadata?.fromCache===true)return;
  received=true;root.clearTimeout(timer);apply(state);
 },()=>{received=true;root.clearTimeout(timer);apply("unavailable")});
 }catch{received=true;root.clearTimeout(timer);apply("unavailable")}
}};
})(typeof window!=="undefined"?window:null);
