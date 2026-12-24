/* manager.js — Quản lý thẻ, gợi ý tên, ảnh, sao lưu/khôi phục JSON. */
let managerListRendered=false;
let managerSearchTimer=0;
let autocompleteEntriesCache=new Map();
let photoCropImage=null;

// Register the submit guard before the rest of manager initialization.
// This prevents an unhandled native form submission from navigating away.
const characterFormForSubmit=document.getElementById("characterForm");
if(characterFormForSubmit)characterFormForSubmit.addEventListener("submit",handleCharacterFormSubmit,{capture:true});

function buildPreview(photo,label){
  const preview=$("photoPreview");preview.innerHTML="";
  if(!photo){const span=document.createElement("span");span.textContent="Ảnh xem trước";preview.appendChild(span);return;}
  const img=document.createElement("img");img.src=photo;img.alt=label||"Ảnh xem trước";img.onerror=()=>{preview.innerHTML="";const span=document.createElement("span");span.textContent="Không tải được ảnh xem trước";preview.appendChild(span);};preview.appendChild(img);
}
function clearCharacterForm(){
  closePhotoCrop();$("characterForm").reset();$("characterId").value="";$("fieldRarity").value="SSR";syncCardFormRarity();editingId=null;pendingPhotoData=null;cachedEditPhoto=null;
  for(const fieldId of ["fieldName","fieldMovie","fieldRole"]){
    const config=AUTOCOMPLETE_CONFIG[fieldId];if(config){closeAutocomplete(fieldId);const note=$(config.noteId);note.textContent="";note.classList.remove("has-match");}
  }
  $("formTitle").textContent="Thêm thẻ mới";$("saveCharacterBtn").textContent="Lưu thẻ";$("imageRequiredLabel").textContent="(bắt buộc khi thêm)";$("photoStatus").textContent="Ảnh đại diện thuộc về thẻ này.";buildPreview(null);$("characterForm").hidden=true;$("managerToggle").textContent="＋ Thêm thẻ";
}
function startAddCharacter(){clearCharacterForm();$("characterForm").hidden=false;$("managerToggle").textContent="＋ Đang thêm thẻ";$("characterForm").scrollIntoView({behavior:"smooth",block:"start"});$("fieldName").focus();}
function editCharacter(id){
  const card=getAnyCharacter(id);if(!card)return;
  editingId=id;cachedEditPhoto=card.photo||null;pendingPhotoData=null;
  $("characterId").value=id;$("fieldName").value=card.name||"";$("fieldChinese").value=card.chinese||"";$("fieldMovie").value=isSpecialCard(card)?"":(card.movie||"Bộ sưu tập chân dung");$("fieldRole").value=card.role||"";
  for(const fieldId of ["fieldName","fieldMovie","fieldRole"]){const config=AUTOCOMPLETE_CONFIG[fieldId];if(config){closeAutocomplete(fieldId);const note=$(config.noteId);note.textContent="";note.classList.remove("has-match");}}
  $("fieldGender").value=card.gender||"female";$("fieldBirthYear").value=card.birthYear||"";$("fieldPriceUsd").value=card.priceUsd||"";
  $("fieldRarity").value=card.rarity||"SR";syncCardFormRarity();$("fieldPhoto").value="";
  $("formTitle").textContent="Sửa thẻ: "+card.name;$("saveCharacterBtn").textContent="Lưu thay đổi";$("imageRequiredLabel").textContent="(để trống nếu giữ ảnh hiện tại)";$("photoStatus").textContent=card.photo?"Đang dùng ảnh của thẻ này. Chọn ảnh mới nếu muốn thay.":"Chưa có ảnh; bạn có thể thêm ở đây.";
  buildPreview(card.photo,card.name);$("characterForm").hidden=false;$("managerToggle").textContent="✎ Đang sửa thẻ";$("characterForm").scrollIntoView({behavior:"smooth",block:"start"});
}
function applyManagerSearch(){
  const list=$("managerList");if(!list)return;
  const query=normalizedSearchKey($("managerSearch")?.value||"");
  let visible=0;
  for(const row of list.querySelectorAll(".manager-item")){
    const matches=!query||String(row.dataset.search||"").includes(query);
    row.hidden=!matches;
    if(matches)visible++;
  }
  const empty=list.querySelector(".manager-search-empty");
  if(empty)empty.hidden=visible>0;
}
function renderManagerList(forceRebuild=false){
  const list=$("managerList");if(!list)return;
  if(!forceRebuild&&managerListRendered){applyManagerSearch();return;}
  autocompleteEntriesCache.clear();
  const entries=baseCharacters
    .filter(base=>!managerData.deleted.includes(base.id))
    .map(base=>({...normalizeCard({...base,...(managerData.overrides[base.id]||{})},base),_builtIn:true,_hidden:managerData.hidden.includes(base.id)}))
    .concat(managerData.custom.map(card=>({...normalizeCard(card),_builtIn:false,_hidden:false})));
  // Show the actor-level year rather than stale per-card values.
  for(const card of entries){
    const actorYear=validBirthYear(managerData.actorMetadata?.[normalizedSearchKey(card.name)]?.birthYear);
    if(actorYear)card.birthYear=actorYear;
  }
  $("managerCount").textContent=entries.filter(card=>!card._hidden).length+" thẻ đang dùng · "+entries.length+" hồ sơ";
  const fragment=document.createDocumentFragment();
  for(const card of entries){
    const row=document.createElement("article");
    row.className="manager-item"+(card._hidden?" is-hidden":"");
    row.dataset.search=normalizedSearchKey([card.name,card.chinese,card.birthYear,card.priceUsd,card.movie,card.role,card.rarity].filter(Boolean).join(" "));
    const thumb=document.createElement("div");thumb.className="manager-thumb";
    if(card.photo){
      const img=document.createElement("img");img.src=card.photo;img.alt="";img.loading="lazy";
      img.onerror=()=>{img.remove();thumb.textContent=card.initials||"✦";};thumb.appendChild(img);
    }else thumb.textContent=card.initials||"✦";
    const detail=document.createElement("div");detail.className="manager-item-detail";
    const title=document.createElement("strong");title.textContent=card.name;
    const meta=document.createElement("small");meta.textContent=[card.rarity==="SP"?"SP · "+formatUsdPrice(card.priceUsd):card.movie,card.role,card.chinese,card.birthYear?"Sinh "+card.birthYear:"Năm sinh chưa cập nhật",card.rarity].filter(Boolean).join(" · ");
    const status=document.createElement("span");status.className="manager-status";status.textContent=card._hidden?"Đang ẩn":(card._builtIn?"Thẻ mẫu":"Thẻ của bạn");detail.append(title,meta,status);
    const actions=document.createElement("div");actions.className="manager-item-actions";
    const edit=document.createElement("button");edit.className="outline-btn compact-btn";edit.type="button";edit.textContent="Sửa";edit.addEventListener("click",()=>editCharacter(card.id));actions.appendChild(edit);
    const toggle=document.createElement("button");toggle.className="outline-btn compact-btn";toggle.type="button";toggle.textContent=card._hidden?"Hiện":"Ẩn";toggle.addEventListener("click",()=>toggleCharacterVisibility(card.id));actions.appendChild(toggle);
    const del=document.createElement("button");del.className="outline-btn compact-btn danger-btn";del.type="button";del.textContent="Xóa hẳn";del.title="Xóa thẻ khỏi trò chơi và bộ sưu tập";del.addEventListener("click",()=>deleteCharacter(card.id));actions.appendChild(del);
    row.append(thumb,detail,actions);fragment.appendChild(row);
  }
  const empty=document.createElement("p");empty.className="manager-empty manager-search-empty";
  empty.textContent="Không tìm thấy thẻ phù hợp.";fragment.appendChild(empty);
  list.replaceChildren(fragment);managerListRendered=true;applyManagerSearch();
}
async function toggleCharacterVisibility(id){
  const wasHidden=managerData.hidden.includes(id);const previous=JSON.parse(JSON.stringify(managerData));
  managerData.hidden=wasHidden?managerData.hidden.filter(item=>item!==id):[...managerData.hidden,id];
  if(await persistManagerData()){
    if(!wasHidden){delete state.owned[id];state.favorites=state.favorites.filter(item=>item!==id);if(state.cardProgress)delete state.cardProgress[id];saveState();}
    rebuildCharacters();showToast(wasHidden?"Đã hiện lại thẻ.":"Đã ẩn thẻ và xóa tiến độ sở hữu của thẻ này.");
  }else managerData=normalizeManagerData(previous);
}
async function deleteCharacter(id){
  const card=getAnyCharacter(id);if(!card)return;
  const label='"'+card.name+'"'+(card.movie?" trong phim "+card.movie:"");
  if(!confirm("XÓA HẲN thẻ "+label+"?\n\nThẻ sẽ bị loại khỏi danh sách mở thẻ và bộ sưu tập; số lượng sở hữu, yêu thích và ảnh riêng của thẻ cũng bị xóa. Thao tác này không thể hoàn tác bằng Sửa."))return;
  const previous=JSON.parse(JSON.stringify(managerData));
  const isBuiltIn=baseCharacters.some(item=>item.id===id);
  if(isBuiltIn){managerData.deleted=[...new Set([...managerData.deleted,id])];managerData.hidden=managerData.hidden.filter(item=>item!==id);delete managerData.overrides[id];}
  else managerData.custom=managerData.custom.filter(item=>item.id!==id);
  if(!(await persistManagerData())){managerData=normalizeManagerData(previous);return;}
  delete state.owned[id];state.favorites=state.favorites.filter(item=>item!==id);if(state.cardProgress)delete state.cardProgress[id];saveState();
  if(editingId===id)clearCharacterForm();
  if(currentDetailId===id)closeCharacterDetails();
  if(lastCharacter?.id===id){lastCharacter=null;$("characterCard").classList.add("hidden");$("cardBack").classList.remove("hidden");$("againBtn").hidden=true;$("revealHint").textContent="Thẻ đã được xóa khỏi kho.";}
  if(lastBatchCards.some(card=>card.id===id)){$("batchReveal").hidden=true;lastBatchCards=[];}
  rebuildCharacters();if(currentUpgradeId===id)currentUpgradeId=null;renderUpgradePage();showToast("Đã xóa hẳn thẻ "+card.name+".");
}
function drawPhotoCrop(canvas){
  if(!photoCropImage||!canvas)return;
  const ctx=canvas.getContext("2d");if(!ctx)return;
  const width=canvas.width,height=canvas.height;
  const zoom=Number($("photoCropZoom")?.value||1),x=Number($("photoCropX")?.value||50)/100,y=Number($("photoCropY")?.value||50)/100;
  const scale=Math.max(width/photoCropImage.naturalWidth,height/photoCropImage.naturalHeight)*zoom;
  const drawWidth=photoCropImage.naturalWidth*scale,drawHeight=photoCropImage.naturalHeight*scale;
  const offsetX=-Math.max(0,drawWidth-width)*x,offsetY=-Math.max(0,drawHeight-height)*y;
  ctx.clearRect(0,0,width,height);ctx.fillStyle="#fff";ctx.fillRect(0,0,width,height);
  ctx.drawImage(photoCropImage,offsetX,offsetY,drawWidth,drawHeight);
}
function updatePhotoCropPreview(){
  drawPhotoCrop($("photoCropCanvas"));
  const output=$("photoCropZoomValue");if(output)output.textContent=Number($("photoCropZoom").value).toFixed(2)+"×";
}
function closePhotoCrop(){
  const dialog=$("photoCropDialog");if(dialog?.open)dialog.close();
  photoCropImage=null;
}
function loadPhotoForCrop(file){
  return new Promise((resolve,reject)=>{
    if(!file||!file.type.startsWith("image/")){reject(new Error("Hãy chọn một tệp ảnh."));return;}
    if(file.size>12*1024*1024){reject(new Error("Ảnh gốc lớn hơn 12 MB. Hãy chọn ảnh nhỏ hơn."));return;}
    const reader=new FileReader();reader.onerror=()=>reject(new Error("Không đọc được ảnh."));
    reader.onload=()=>{
      const image=new Image();image.onerror=()=>reject(new Error("Tệp này không phải ảnh hợp lệ."));
      image.onload=()=>{photoCropImage=image;$("photoCropZoom").value="1";$("photoCropX").value="50";$("photoCropY").value="50";updatePhotoCropPreview();const dialog=$("photoCropDialog");if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","");resolve(true);};
      image.src=reader.result;
    };
    reader.readAsDataURL(file);
  });
}
function savePhotoCrop(){
  if(!photoCropImage)return;
  const canvas=document.createElement("canvas");canvas.width=800;canvas.height=1000;
  try{
    drawPhotoCrop(canvas);pendingPhotoData=canvas.toDataURL("image/jpeg",0.84);
    buildPreview(pendingPhotoData,$("fieldPhoto").files?.[0]?.name||"Ảnh đã căn chỉnh");
    $("photoStatus").textContent="Ảnh đã được căn chỉnh. Bạn có thể lưu thẻ.";
    closePhotoCrop();$("fieldPhoto").value="";
  }catch(error){showToast("Không xử lý được ảnh. Hãy thử một ảnh khác.");}
}
$("photoCropZoom").addEventListener("input",updatePhotoCropPreview);
$("photoCropX").addEventListener("input",updatePhotoCropPreview);
$("photoCropY").addEventListener("input",updatePhotoCropPreview);
$("photoCropResetBtn").addEventListener("click",()=>{$("photoCropZoom").value="1";$("photoCropX").value="50";$("photoCropY").value="50";updatePhotoCropPreview();});
$("photoCropSaveBtn").addEventListener("click",savePhotoCrop);
$("photoCropCancelBtn").addEventListener("click",()=>{closePhotoCrop();$("fieldPhoto").value="";if(!pendingPhotoData)$("photoStatus").textContent="Đã hủy chỉnh ảnh.";});
$("photoCropDialog").addEventListener("cancel",()=>{photoCropImage=null;$("fieldPhoto").value="";});
$("managerToggle").addEventListener("click",()=>{if($("characterForm").hidden)startAddCharacter();else clearCharacterForm();});
$("cancelEditBtn").addEventListener("click",clearCharacterForm);
$("clearFormBtn").addEventListener("click",()=>{if(editingId)editCharacter(editingId);else clearCharacterForm();});
$("managerSearch").addEventListener("input",()=>{
  window.clearTimeout(managerSearchTimer);
  managerSearchTimer=window.setTimeout(()=>window.requestAnimationFrame(applyManagerSearch),90);
});
const AUTOCOMPLETE_CONFIG={
  fieldName:{suggestionId:"fieldNameSuggestions",noteId:"fieldNameSuggestionNote",label:"diễn viên",value:card=>card.name,meta:card=>[card.movie,card.role].filter(Boolean).join(" · ")},
  fieldMovie:{suggestionId:"fieldMovieSuggestions",noteId:"fieldMovieSuggestionNote",label:"phim / bộ sưu tập",value:card=>card.movie,meta:card=>card.name+(card.role?" · "+card.role:"")},
  fieldRole:{suggestionId:"fieldRoleSuggestions",noteId:"fieldRoleSuggestionNote",label:"vai diễn",value:card=>card.role,meta:card=>card.name+" · "+card.movie}
};
function getAutocompleteEntries(fieldId){
  const cached=autocompleteEntriesCache.get(fieldId);
  if(cached)return cached;
  const config=AUTOCOMPLETE_CONFIG[fieldId],entries=new Map();
  for(const card of characters){
    const value=String(config.value(card)||"").trim();if(!value)continue;
    const key=normalizedSearchKey(value);if(!key)continue;
    if(!entries.has(key))entries.set(key,{value,count:0,meta:config.meta(card),card,key});
    const entry=entries.get(key);entry.count+=1;if(!entry.meta)entry.meta=config.meta(card);
  }
  const result=[...entries.values()].sort((a,b)=>a.value.localeCompare(b.value,"vi"));
  autocompleteEntriesCache.set(fieldId,result);
  return result;
}
function closeAutocomplete(fieldId){
  const config=AUTOCOMPLETE_CONFIG[fieldId];if(!config)return;
  const list=$(config.suggestionId),input=$(fieldId);list.hidden=true;list.replaceChildren();input.setAttribute("aria-expanded","false");
}
function renderAutocomplete(fieldId){
  const config=AUTOCOMPLETE_CONFIG[fieldId],input=$(fieldId),list=$(config.suggestionId),note=$(config.noteId),query=normalizedSearchKey(input.value);
  list.replaceChildren();note.textContent="";note.classList.remove("has-match");
  if(!query){closeAutocomplete(fieldId);return;}
  const entries=getAutocompleteEntries(fieldId),exact=entries.find(entry=>entry.key===query);
  const matches=entries.filter(entry=>entry.key.includes(query))
    .sort((a,b)=>(a.key.startsWith(query)?0:1)-(b.key.startsWith(query)?0:1)||a.value.localeCompare(b.value,"vi"))
    .slice(0,6);
  if(exact){
    note.classList.add("has-match");
    note.textContent=fieldId==="fieldName"?`Đã có ${exact.count} thẻ dùng tên này. Có thể chọn gợi ý để điền nhanh hoặc tiếp tục tạo thẻ khác.`:fieldId==="fieldMovie"?`Đã có ${exact.count} thẻ trong phim/bộ sưu tập này; diễn viên cùng phim sẽ được liên kết tự động.`:`Tên vai diễn này đã xuất hiện ở ${exact.count} thẻ.`;
  }
  for(const entry of matches){
    const button=document.createElement("button");button.type="button";button.className="field-suggestion";button.setAttribute("role","option");button.setAttribute("aria-selected","false");
    const main=document.createElement("span");main.className="field-suggestion-main";main.textContent=entry.value;
    const meta=document.createElement("small");meta.className="field-suggestion-meta";
    meta.textContent=fieldId==="fieldName"?`${entry.count} thẻ · ${entry.meta||"đã có trong kho"}`:fieldId==="fieldMovie"?`${entry.count} thẻ · ${entry.meta||"bộ sưu tập đã có"}`:`${entry.count} thẻ · ${entry.meta||"đã có trong kho"}`;
    button.append(main,meta);
    // Keep mouse focus on the input until click selects the option; click also supports keyboard activation.
    button.addEventListener("pointerdown",event=>{if(event.pointerType==="mouse")event.preventDefault();});
    button.addEventListener("click",event=>{event.preventDefault();selectAutocompleteEntry(fieldId,entry);});
    list.appendChild(button);
  }
  list.hidden=!matches.length;input.setAttribute("aria-expanded",String(matches.length>0));
}
function selectAutocompleteEntry(fieldId,entry){
  const config=AUTOCOMPLETE_CONFIG[fieldId];$(fieldId).value=entry.value;closeAutocomplete(fieldId);
  if(fieldId==="fieldName"&&entry.card){
    if(!$('fieldChinese').value.trim()&&entry.card.chinese)$('fieldChinese').value=entry.card.chinese;
    if(entry.card.birthYear)$("fieldBirthYear").value=String(entry.card.birthYear);
    $('fieldGender').value=entry.card.gender||$('fieldGender').value;
    $(config.noteId).textContent=`Đã chọn diễn viên có sẵn (${entry.count} thẻ). Bạn vẫn có thể thêm thẻ cho phim hoặc vai diễn khác.`;
  }else if(fieldId==="fieldMovie"){
    $(config.noteId).textContent=`Đã chọn phim có ${entry.count} thẻ. Liên kết bạn diễn sẽ được tạo tự động dựa trên tên phim này.`;
  }else $(config.noteId).textContent=`Đã điền vai diễn có sẵn từ ${entry.count} thẻ.`;
  $(config.noteId).classList.add("has-match");
}
for(const fieldId of Object.keys(AUTOCOMPLETE_CONFIG)){
  $(fieldId).setAttribute("autocomplete","off");$(fieldId).setAttribute("aria-autocomplete","list");$(fieldId).setAttribute("aria-controls",AUTOCOMPLETE_CONFIG[fieldId].suggestionId);$(fieldId).setAttribute("aria-expanded","false");
  $(fieldId).addEventListener("input",()=>renderAutocomplete(fieldId));
  $(fieldId).addEventListener("focus",()=>{if($(fieldId).value.trim())renderAutocomplete(fieldId);});
  $(fieldId).addEventListener("blur",event=>{
    event.target.value=titleCaseName(event.target.value);
    window.setTimeout(()=>closeAutocomplete(fieldId),160);
  });
}
$("fieldPhoto").addEventListener("change",async event=>{
  const file=event.target.files?.[0];if(!file)return;$("photoStatus").textContent="Đang mở công cụ căn chỉnh ảnh…";
  try{await loadPhotoForCrop(file);}
  catch(error){event.target.value="";$("photoStatus").textContent=error.message;showToast(error.message);}
});
async function handleCharacterFormSubmit(event){
  event.preventDefault();
  const saveButton=$("saveCharacterBtn"),form=$("characterForm");
  if(saveButton.dataset.saving==="true")return;
  saveButton.dataset.saving="true";saveButton.disabled=true;form.setAttribute("aria-busy","true");
  let previousManagerData=null,committed=false;
  try{
    if(window.managerDataReady)await window.managerDataReady;
    const name=titleCaseName($("fieldName").value),rarity=$("fieldRarity").value;
    const isSP=rarity==="SP";
    const movie=isSP?"":titleCaseName($("fieldMovie").value);
    const role=isSP?"":titleCaseName($("fieldRole").value);
    const birthYear=validBirthYear($("fieldBirthYear").value);
    const priceInput=Number($("fieldPriceUsd").value);
    const priceUsd=Number.isFinite(priceInput)&&priceInput>0?Math.round(priceInput*100)/100:null;
    $("fieldName").value=name;
    if(!name||(!isSP&&!movie)){showToast(isSP?"Hãy nhập tên diễn viên.":"Hãy nhập tên diễn viên và tên phim / bộ sưu tập.");return;}
    if(!birthYear){showToast("Hãy nhập năm sinh hợp lệ (từ 1900 đến năm hiện tại).");return;}
    if(isSP&&!$("fieldChinese").value.trim()){showToast("Thẻ SP cần có tên diễn viên bằng tiếng Trung.");return;}
    if(isSP&&!priceUsd){showToast("Thẻ SP bắt buộc phải có giá USD lớn hơn 0.");return;}
    if(!isSP&&!pendingPhotoData&&!editingId){showToast("Hãy chọn ảnh đại diện khi thêm thẻ mới.");return;}
    const actorKey=normalizedSearchKey(name);
    const storedYear=validBirthYear(managerData.actorMetadata?.[actorKey]?.birthYear);
    const existingYear=storedYear||characters.find(card=>normalizedSearchKey(card.name)===actorKey&&validBirthYear(card.birthYear))?.birthYear||null;
    // The actor-level year is authoritative; saving any card updates every variant.
    const resolvedBirthYear=birthYear;
    if(!editingId&&!isSP){
      const sameCard=characters.some(card=>!isSpecialCard(card)&&normalizedSearchKey(card.name)===actorKey&&normalizedSearchKey(card.movie)===normalizedSearchKey(movie)&&normalizedSearchKey(card.role)===normalizedSearchKey(role)&&String(card.rarity||"")===rarity);
      if(sameCard&&!confirm("Đã có thẻ "+name+" · "+movie+(role?" · "+role:"")+" · "+rarity+". Bạn vẫn muốn thêm một thẻ trùng thông tin?"))return;
    }
    if(!editingId&&isSP){
      const sameSP=characters.some(card=>isSpecialCard(card)&&normalizedSearchKey(card.name)===actorKey);
      if(sameSP&&!confirm("Đã có thẻ SP của "+name+". Bạn vẫn muốn thêm một phiên bản SP khác?"))return;
    }
    const wasEditing=Boolean(editingId),current=editingId?getAnyCharacter(editingId):null,art=makeArt(rarity);
    const changedPhoto=Boolean(pendingPhotoData);
    const fields={
      name,chinese:$("fieldChinese").value.trim(),birthYear:resolvedBirthYear,
      movie,role,gender:isSP?(current?.gender||"other"):$("fieldGender").value,
      priceUsd:isSP?priceUsd:null,rarity,
      initials:makeInitials($("fieldChinese").value,name),
      photo:pendingPhotoData||current?.photo||"",
      photoFallback:changedPhoto?null:(current?.photoFallback||null),...art
    };
    previousManagerData=managerData;
    managerData={...managerData,custom:[...managerData.custom],overrides:{...managerData.overrides},actorMetadata:{...(managerData.actorMetadata||{}),[actorKey]:{birthYear:resolvedBirthYear}}};
    if(editingId){
      const customIndex=managerData.custom.findIndex(card=>card.id===editingId);
      if(customIndex>=0){
        const updated={...managerData.custom[customIndex],...fields,...(changedPhoto?{photoCredit:"Ảnh do người dùng thêm",photoLicense:"Ảnh cá nhân",photoSource:""}:{})};
        delete updated.costume;delete updated.style;managerData.custom[customIndex]=updated;
      }else{
        const updated={...(current||{}),...fields,...(changedPhoto?{photoCredit:"Ảnh do người dùng thêm",photoLicense:"Ảnh cá nhân",photoSource:""}:{})};
        delete updated.costume;delete updated.style;managerData.overrides[editingId]=updated;
      }
    }else{
      const randomId=globalThis.crypto?.randomUUID?.()||(Date.now().toString(36)+Math.random().toString(36).slice(2,10));
      managerData.custom.push({id:"card-"+randomId,...fields,photoCredit:"Ảnh do người dùng thêm",photoLicense:"Ảnh cá nhân",photoSource:""});
    }
    if(!(await persistManagerData())){managerData=previousManagerData;return;}
    committed=true;
    try{
      clearCharacterForm();rebuildCharacters();
      showToast(wasEditing?"Đã cập nhật thẻ.":(isSP?"Đã thêm thẻ SP cho "+name+".":"Đã thêm thẻ mới vào phim "+movie+"."));
    }catch(renderError){
      console.error("Đã lưu thẻ nhưng không thể cập nhật giao diện:",renderError);
      showToast("Thẻ đã được lưu. Hãy tải lại trang nếu danh sách chưa cập nhật.");
    }
  }catch(error){
    if(previousManagerData&&!committed)managerData=previousManagerData;
    console.error("Lỗi khi lưu thẻ:",error);
    showToast("Không thể hoàn tất thao tác lưu. Dữ liệu cũ vẫn được giữ nguyên.");
  }finally{
    delete saveButton.dataset.saving;saveButton.disabled=false;form.removeAttribute("aria-busy");
  }
}
function syncCardFormRarity(){
  $("fieldBirthYear").max=String(new Date().getFullYear());
  const isSP=$("fieldRarity")?.value==="SP";
  $("fieldPriceUsdWrap").hidden=!isSP;
  $("movieFieldWrap").hidden=isSP;
  $("roleFieldWrap").hidden=isSP;
  $("genderFieldWrap").hidden=isSP;
  $("fieldMovie").required=!isSP;
  $("fieldPriceUsd").required=isSP;
  if($("imageRequiredLabel"))$("imageRequiredLabel").textContent=isSP?"(không bắt buộc với SP)":(editingId?"(để trống nếu giữ ảnh hiện tại)":"(bắt buộc khi thêm)");
}
$("fieldRarity").addEventListener("change",syncCardFormRarity);
syncCardFormRarity();

$("restoreDefaultsBtn").addEventListener("click",async()=>{
  if(!managerData.hidden.length&&!Object.keys(managerData.overrides).length&&!managerData.deleted.length){showToast("Các thẻ mẫu đang ở trạng thái ban đầu.");return;}
  if(!confirm("Khôi phục toàn bộ thẻ mẫu đã ẩn / xóa và hoàn tác chỉnh sửa của thẻ mẫu? Thẻ do bạn tự thêm và tiến độ sở hữu của thẻ mẫu đã xóa sẽ không được khôi phục."))return;
  const previous=JSON.parse(JSON.stringify(managerData));managerData.hidden=[];managerData.overrides={};managerData.deleted=[];
  if(await persistManagerData()){rebuildCharacters();showToast("Đã khôi phục các thẻ mẫu.");}else managerData=normalizeManagerData(previous);
});
function summarizeBackupForRestore(backup){
  const raw=backup.managerData||{},custom=Array.isArray(raw.custom)?raw.custom:[],ids=new Set(),duplicateIds=new Set(),signatures=new Set(),duplicateEntries=new Set();
  custom.forEach(card=>{
    const id=String(card?.id||"");
    if(id&&(ids.has(id)||baseCharacters.some(base=>base.id===id)))duplicateIds.add(id);
    if(id)ids.add(id);
    const signature=normalizedSearchKey([card?.name,card?.movie,card?.role,card?.rarity].join("|"));
    if(signature&&signatures.has(signature))duplicateEntries.add(signature);
    if(signature)signatures.add(signature);
  });
  const owned=backup.state?.owned&&typeof backup.state.owned==="object"&&!Array.isArray(backup.state.owned)?backup.state.owned:{};
  const copies=Object.values(owned).reduce((sum,value)=>sum+Math.max(0,Number(value)||0),0);
  const unique=Object.values(owned).filter(value=>(Number(value)||0)>0).length;
  const hidden=new Set(Array.isArray(raw.hidden)?raw.hidden:[]),deleted=new Set(Array.isArray(raw.deleted)?raw.deleted:[]);
  const allowedIds=new Set(baseCharacters.filter(card=>!hidden.has(card.id)&&!deleted.has(card.id)).map(card=>card.id));
  custom.forEach(card=>{if(card?.id)allowedIds.add(String(card.id));});
  const staleOwned=Object.entries(owned).filter(([id,value])=>(Number(value)||0)>0&&!allowedIds.has(id)).length;
  return {customCount:custom.length,metadataCount:Object.keys(raw.movieMetadata&&typeof raw.movieMetadata==="object"?raw.movieMetadata:{}).length,
    preferenceCount:Object.keys(raw.moviePreferences&&typeof raw.moviePreferences==="object"?raw.moviePreferences:{}).length,
    presetCount:Array.isArray(raw.collectionPresets)?raw.collectionPresets.length:0,copies,unique,duplicateIds:duplicateIds.size,
    duplicateEntries:duplicateEntries.size,staleOwned};
}
$("exportBtn").addEventListener("click",()=>{
  const backup={app:"Starry C-Drama Cards",version:5,createdAt:new Date().toISOString(),managerData,state,uiPreferences,ticketState};
  const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="starry-cbiz-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);showToast("Đã tạo bản sao lưu JSON V5.");
});
$("importBtn").addEventListener("click",()=>$("importFile").click());
$("importFile").addEventListener("change",async event=>{
  const file=event.target.files?.[0];if(!file)return;
  try{
    const backup=JSON.parse(await file.text());
    if(backup.app!=="Starry C-Drama Cards"||!backup.managerData||typeof backup.managerData!=="object"||!backup.state||typeof backup.state!=="object"||Array.isArray(backup.state))
      throw new Error("Tệp không đúng định dạng sao lưu của game.");
    const report=summarizeBackupForRestore(backup);
    const created=backup.createdAt?new Date(backup.createdAt).toLocaleString():"Không rõ";
    const summary="BẢN XEM TRƯỚC KHÔI PHỤC\n\nNgày tạo: "+created+
      "\nThẻ tự thêm: "+report.customCount+"\nHồ sơ metadata phim: "+report.metadataCount+
      "\nPhim yêu thích/ghim: "+report.preferenceCount+"\nBộ lọc đã lưu: "+report.presetCount+
      "\nThẻ sở hữu khác nhau: "+report.unique+"\nTổng bản sao: "+report.copies+
      "\nID thẻ trùng: "+report.duplicateIds+"\nThẻ tự thêm trùng thông tin: "+report.duplicateEntries+
      "\nMục sở hữu không khớp danh mục trong tệp: "+report.staleOwned+
      "\n\nKhôi phục sẽ thay thế dữ liệu hiện tại. Bạn chỉ nên tiếp tục khi đây là đúng tệp sao lưu.";
    if(!confirm(summary))return;
    if(report.duplicateIds||report.duplicateEntries||report.staleOwned){
      const warning="CẢNH BÁO KIỂM TRA\n"+
        (report.duplicateIds?"• Có "+report.duplicateIds+" ID thẻ bị trùng.\n":"")+
        (report.duplicateEntries?"• Có "+report.duplicateEntries+" thẻ tự thêm trùng thông tin.\n":"")+
        (report.staleOwned?"• Có "+report.staleOwned+" mục sở hữu không khớp danh mục.\n":"")+
        "\nTiếp tục có thể tạo dữ liệu lặp hoặc mục sở hữu bị bỏ qua. Bạn vẫn muốn khôi phục?";
      if(!confirm(warning))return;
    }
    const previous=JSON.parse(JSON.stringify(managerData));managerData=normalizeManagerData(backup.managerData);
    if(await persistManagerData()){
      const rawOwned=backup.state.owned&&typeof backup.state.owned==="object"&&!Array.isArray(backup.state.owned)?backup.state.owned:{};
      state={owned:rawOwned,favorites:Array.isArray(backup.state.favorites)?backup.state.favorites:[],cardProgress:normalizeCardProgress(backup.state.cardProgress)};
      saveState();
      if(backup.ticketState&&typeof restoreTicketState==="function")restoreTicketState(backup.ticketState);
      if(backup.uiPreferences&&typeof backup.uiPreferences==="object"){
        uiPreferences=normalizeUiPreferences(backup.uiPreferences);persistUiPreferences();applyUiPreferencesToPage();
      }
      clearCharacterForm();rebuildCharacters();showToast("Đã khôi phục dữ liệu từ bản sao lưu.");
    }else managerData=normalizeManagerData(previous);
  }catch(error){showToast(error.message||"Không thể đọc tệp sao lưu.");}
  finally{event.target.value="";}
});
