"use strict";
const $=id=>document.getElementById(id), all=sel=>[...document.querySelectorAll(sel)];
let mode="compress", files=[], resultURL=null, revision=0, busy=false;
const modes={
  compress:{title:"Compress an image.",action:"Prepare image",dims:["",""],limit:50,fit:"contain",shrink:true},
  photo:{title:"Resize a photo.",action:"Prepare photo",dims:[300,400],limit:100,fit:"cover",shrink:false},
  signature:{title:"Resize a signature.",action:"Prepare signature",dims:[300,100],limit:30,fit:"contain",shrink:false},
  pdf:{title:"Convert images to PDF.",action:"Create PDF"}
};
const formatSize=n=>n>=1e6?(n/1e6).toFixed(2)+" MB":n>=1000?(n/1000).toFixed(1)+" KB":n+" B";
const outputStatus=s=>{$("status").textContent=s;};
function clearResult(){revision++;if(resultURL)URL.revokeObjectURL(resultURL);resultURL=null;$("result").hidden=true;$("placeholder").hidden=false;$("outImg").removeAttribute("src");$("download").removeAttribute("href");}
function setMode(next,scroll=false){
  mode=next;clearResult();outputStatus("");const cfg=modes[mode];
  all("[data-mode]").forEach(el=>{const active=el.dataset.mode===mode;el.classList.toggle("selected",active);el.setAttribute("aria-pressed",String(active));});
  $("studioTitle").textContent=cfg.title;$("process").textContent=cfg.action;$("imageSettings").hidden=mode==="pdf";$("pdfSettings").hidden=mode!=="pdf";
  $("fileInput").multiple=mode==="pdf";$("dropTitle").textContent=mode==="pdf"?"Drop one or more images here":"Drop your image here";
  document.querySelector(".file-label").textContent=mode==="pdf"?"Choose images":"Choose file";
  if(mode!=="pdf"){
    $("width").value=cfg.dims[0];$("height").value=cfg.dims[1];$("target").value=cfg.limit;$("format").value="image/jpeg";$("fit").value=cfg.fit;$("shrink").checked=cfg.shrink;syncQuick();
    $("dimHint").textContent=mode==="compress"?"Leave dimensions blank to keep the original ratio. The size limit is a maximum, not an exact size.":"Example dimensions only. Change them to the exact requirements of your form.";
  }
  if(mode!=="pdf"&&files.length>1){files.slice(1).forEach(f=>URL.revokeObjectURL(f.url));files=files.slice(0,1);}
  renderFiles();if(scroll)$("studio").scrollIntoView({block:"start"});
}
function syncQuick(){all("[data-kb]").forEach(el=>el.classList.toggle("active",el.dataset.kb===$("target").value));}
function refreshProcess(){ $("process").disabled=busy||!files.length; }
function decode(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error("This image could not be opened. Try JPG, PNG or WebP."));img.src=url;});}
async function addFiles(items){
  if(busy)return;
  const list=Array.from(items).slice(0,mode==="pdf"?Math.max(0,20-files.length):1);
  if(!list.length){outputStatus("You can add up to 20 images to a PDF.");return;}
  clearResult();outputStatus("Opening selected file…");busy=true;refreshProcess();const added=[];let errors=[];
  try{
    for(const f of list){
      if(!["image/jpeg","image/png","image/webp"].includes(f.type)&&!(/\.(jpe?g|png|webp)$/i.test(f.name))){errors.push("Unsupported file type.");continue;}
      if(f.size>30*1024*1024){errors.push("Each image must be under 30 MB.");continue;}
      const url=URL.createObjectURL(f);
      try{const img=await decode(url);if(img.naturalWidth*img.naturalHeight>40000000)throw Error("Image is too large to process safely on this device (40 megapixels).");added.push({file:f,img,url});}
      catch(e){URL.revokeObjectURL(url);errors.push(e.message);}
    }
    if(added.length){if(mode==="pdf")files.push(...added);else{files.forEach(x=>URL.revokeObjectURL(x.url));files=added;}}
    renderFiles();outputStatus(errors.join(" ")||"File selected. Set the requirements and prepare your file.");
  } finally{busy=false;refreshProcess();$("fileInput").value="";}
}
function renderFiles(){
  const box=$("fileList");box.replaceChildren();
  files.forEach((entry,index)=>{
    const row=document.createElement("div");row.className="file-row";
    const thumb=document.createElement("img");thumb.src=entry.url;thumb.alt="";
    const meta=document.createElement("div");meta.className="file-meta";const name=document.createElement("b");name.textContent=entry.file.name;const size=document.createElement("small");size.textContent=formatSize(entry.file.size)+" · "+entry.img.naturalWidth+" × "+entry.img.naturalHeight+" px";meta.append(name,size);row.append(thumb,meta);
    function control(label,aria,fn,disabled=false){const b=document.createElement("button");b.type="button";b.textContent=label;b.setAttribute("aria-label",aria);b.disabled=disabled;b.onclick=()=>{if(busy)return;clearResult();fn();renderFiles();outputStatus("Ready to prepare.");};row.append(b);}
    if(mode==="pdf"){control("↑","Move page "+(index+1)+" up",()=>{[files[index-1],files[index]]=[files[index],files[index-1]];},index===0);control("↓","Move page "+(index+1)+" down",()=>{[files[index+1],files[index]]=[files[index],files[index+1]];},index===files.length-1);}
    control("×","Remove "+entry.file.name,()=>{URL.revokeObjectURL(entry.url);files.splice(index,1);});box.append(row);
  });refreshProcess();
}
function canvasFor(img,w,h,fit="contain",white=true){
  const c=document.createElement("canvas");c.width=w;c.height=h;const ctx=c.getContext("2d",{alpha:!white});if(white){ctx.fillStyle="#fff";ctx.fillRect(0,0,w,h);}
  const scale=fit==="cover"?Math.max(w/img.naturalWidth,h/img.naturalHeight):Math.min(w/img.naturalWidth,h/img.naturalHeight);
  const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;ctx.imageSmoothingQuality="high";ctx.drawImage(img,(w-dw)/2,(h-dh)/2,dw,dh);return c;
}
function toBlob(canvas,type,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error("Could not encode this image.")),type,quality));}
function dimension(input){const v=$(input).value;if(v==="")return 0;const n=Number(v);if(!Number.isInteger(n)||n<1||n>5000)throw Error("Enter a whole-number dimension between 1 and 5000 pixels.");return n;}
function imageOptions(img){
  const max=Number($("target").value);if(!Number.isFinite(max)||max<1||max>30000)throw Error("Enter a maximum size between 1 and 30,000 KB.");
  let w=dimension("width"),h=dimension("height"),ow=img.naturalWidth,oh=img.naturalHeight;
  if(!w&&!h){const scale=Math.min(1,5000/Math.max(ow,oh),Math.sqrt(16000000/(ow*oh)));w=Math.max(1,Math.round(ow*scale));h=Math.max(1,Math.round(oh*scale));}
  else if(!w)w=Math.max(1,Math.round(h*ow/oh));else if(!h)h=Math.max(1,Math.round(w*oh/ow));
  if(w>5000||h>5000||w*h>16000000)throw Error("Choose dimensions under 5000 pixels and 16 megapixels.");
  return {limit:Math.floor(max*1000),w,h,type:$("format").value,fit:$("fit").value,shrink:$("shrink").checked};
}
async function encodeToLimit(img,opt){
  let w=opt.w,h=opt.h,best=null;
  for(let pass=0;pass<10;pass++){
    const c=canvasFor(img,w,h,opt.fit);
    let pick=await toBlob(c,opt.type,.96);
    if(pick.type!==opt.type){c.width=c.height=1;throw Error("This browser cannot export the selected format. Choose JPG or PNG.");}
    if(pick.size<=opt.limit){c.width=c.height=1;return {blob:pick,w,h,ok:true};}
    if(opt.type!=="image/png"){
      const minimum=await toBlob(c,opt.type,.03);if(minimum.size<pick.size)pick=minimum;
      if(minimum.size<=opt.limit){let low=.03,high=.96;pick=minimum;for(let i=0;i<9;i++){const mid=(low+high)/2;const test=await toBlob(c,opt.type,mid);if(test.size<=opt.limit){pick=test;low=mid;}else high=mid;}c.width=c.height=1;return {blob:pick,w,h,ok:true};}
    }
    c.width=c.height=1;if(!best||pick.size<best.blob.size)best={blob:pick,w,h,ok:false};
    if(!opt.shrink||Math.min(w,h)<=20)break;
    const ratio=Math.max(.36,Math.min(.83,Math.sqrt(opt.limit/pick.size)*.92));
    w=Math.max(1,Math.floor(w*ratio));h=Math.max(1,Math.floor(h*ratio));
  }return best;
}
function filename(name,ext){return (name.replace(/\.[^.]*$/,"")||"attachment")+"-formready."+ext;}
function showResult(blob,name,note,ok=true){
  if(resultURL)URL.revokeObjectURL(resultURL);resultURL=URL.createObjectURL(blob);$("download").href=resultURL;$("download").download=name;$("placeholder").hidden=true;$("result").hidden=false;$("resultNote").textContent=note;$("resultNote").classList.toggle("warn",!ok);
}
function makePDF(pages,paper){
  const [pw,ph]=paper==="letter"?[612,792]:[595.28,841.89];const encoder=new TextEncoder();const parts=[],offsets=[0];let pos=0;
  function emit(value){const bytes=typeof value==="string"?encoder.encode(value):value;parts.push(bytes);pos+=bytes.length;}
  function object(num,body,bytes){offsets[num]=pos;emit(num+" 0 obj\n"+body);if(bytes){emit("\nstream\n");emit(bytes);emit("\nendstream");}emit("\nendobj\n");}
  emit("%PDF-1.4\n");object(1,"<< /Type /Catalog /Pages 2 0 R >>");
  object(2,"<< /Type /Pages /Count "+pages.length+" /Kids ["+pages.map((_,i)=>(3+i*3)+" 0 R").join(" ")+"] >>");
  pages.forEach((page,i)=>{const n=3+i*3,scale=Math.min((pw-48)/page.w,(ph-48)/page.h),w=page.w*scale,h=page.h*scale,x=(pw-w)/2,y=(ph-h)/2;
    object(n,"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pw+" "+ph+"] /Resources << /XObject << /Im"+i+" "+(n+1)+" 0 R >> >> /Contents "+(n+2)+" 0 R >>");
    object(n+1,"<< /Type /XObject /Subtype /Image /Width "+page.w+" /Height "+page.h+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+page.bytes.length+" >>",page.bytes);
    const commands=encoder.encode("q\n"+w.toFixed(3)+" 0 0 "+h.toFixed(3)+" "+x.toFixed(3)+" "+y.toFixed(3)+" cm\n/Im"+i+" Do\nQ\n");object(n+2,"<< /Length "+commands.length+" >>",commands);
  });
  const xref=pos;emit("xref\n0 "+offsets.length+"\n0000000000 65535 f \n");for(let i=1;i<offsets.length;i++)emit(String(offsets[i]).padStart(10,"0")+" 00000 n \n");
  emit("trailer\n<< /Size "+offsets.length+" /Root 1 0 R >>\nstartxref\n"+xref+"\n%%EOF\n");return new Blob(parts,{type:"application/pdf"});
}
async function process(){
  if(busy||!files.length)return;
  clearResult();const token=revision;busy=true;refreshProcess();outputStatus("Processing locally…");
  try{
    if(mode==="pdf"){
      const pages=[],quality=Number($("pdfQuality").value),paper=$("paper").value;
      for(let i=0;i<files.length;i++){
        if(token!==revision)return;outputStatus("Preparing page "+(i+1)+" of "+files.length+"…");
        const img=files[i].img,scale=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight));const w=Math.max(1,Math.round(img.naturalWidth*scale)),h=Math.max(1,Math.round(img.naturalHeight*scale));const canvas=canvasFor(img,w,h,"contain");
        const blob=await toBlob(canvas,"image/jpeg",quality);pages.push({w,h,bytes:new Uint8Array(await blob.arrayBuffer())});canvas.width=canvas.height=1;
      }
      if(token!==revision)return;const blob=makePDF(pages,paper);$("imageResult").hidden=true;$("pdfResult").hidden=false;$("pdfInfo").textContent=pages.length+" page"+(pages.length!==1?"s":"")+" · "+(paper==="a4"?"A4":"US Letter")+" · "+formatSize(blob.size);
      showResult(blob,"formready-document.pdf","PDF ready. Review the downloaded document before submitting.");outputStatus("PDF prepared successfully.");
    }else{
      const entry=files[0],opt=imageOptions(entry.img),r=await encodeToLimit(entry.img,opt);if(token!==revision)return;
      const ext={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[r.blob.type];$("pdfResult").hidden=true;$("imageResult").hidden=false;$("oldSize").textContent=formatSize(entry.file.size);$("newSize").textContent=formatSize(r.blob.size);$("newDims").textContent=r.w+" × "+r.h;
      const note=(r.ok?"Within your "+formatSize(opt.limit)+" maximum.":"Could not meet your "+formatSize(opt.limit)+" maximum. This is the smallest result found.")+(r.w!==opt.w||r.h!==opt.h?" Dimensions were reduced; check that your form allows them.":"");
      showResult(r.blob,filename(entry.file.name,ext),note,r.ok);$("outImg").src=resultURL;outputStatus(r.ok?"Image prepared successfully.":"Try a higher limit, JPG, or smaller dimensions if allowed.");
    }
  }catch(e){outputStatus(e.message||"Something went wrong. Try a smaller image.");}
  finally{busy=false;refreshProcess();}
}
async function useSample(){
  if(busy)return;
  try{
    const c=document.createElement("canvas");c.width=640;c.height=800;const ctx=c.getContext("2d");
    ctx.fillStyle="#dfe8f2";ctx.fillRect(0,0,640,800);
    function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();}
    function polygon(points,color){ctx.fillStyle=color;ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fill();}
    ellipse(320,730,320,255,"#284e74");polygon([[204,455],[320,610],[436,455],[394,430],[246,430]],"#f8fbff");polygon([[303,600],[320,620],[338,600],[363,800],[276,800]],"#163b63");
    ctx.fillStyle="#c98966";ctx.fillRect(256,360,128,132);ellipse(320,292,142,180,"#d9a17b");ellipse(320,172,151,113,"#172c49");polygon([[172,265],[185,162],[231,130],[310,205],[450,174],[464,285],[438,165],[201,154]],"#172c49");
    ellipse(253,297,10,5,"#26374a");ellipse(390,297,10,5,"#26374a");ctx.strokeStyle="#905537";ctx.lineWidth=6;ctx.beginPath();ctx.arc(320,345,25,.22,Math.PI-.22);ctx.stroke();
    const blob=await toBlob(c,"image/jpeg",.95);c.width=c.height=1;await addFiles([new File([blob],"sample-portrait.jpg",{type:"image/jpeg"})]);
  }catch(e){outputStatus(e.message||"Sample image could not be loaded. Choose an image instead.");}
}
all("[data-mode]").forEach(b=>b.addEventListener("click",()=>{if(!busy)setMode(b.dataset.mode,true);}));
all("[data-kb]").forEach(b=>b.addEventListener("click",()=>{$("target").value=b.dataset.kb;syncQuick();clearResult();}));
all("#imageSettings input,#imageSettings select,#pdfSettings select").forEach(el=>el.addEventListener("change",()=>{syncQuick();clearResult();outputStatus("");}));
$("fileInput").addEventListener("change",e=>addFiles(e.target.files));
$("drop").addEventListener("dragover",e=>{e.preventDefault();$("drop").classList.add("drag");});
$("drop").addEventListener("dragleave",()=> $("drop").classList.remove("drag"));
$("drop").addEventListener("drop",e=>{e.preventDefault();$("drop").classList.remove("drag");addFiles(e.dataTransfer.files);});
$("process").addEventListener("click",process);$("sample").addEventListener("click",useSample);$("heroSample").addEventListener("click",()=>{if(!busy){setMode("compress",true);useSample();}});
setMode("compress");
