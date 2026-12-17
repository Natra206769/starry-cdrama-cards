/* storage-usage.js — Thống kê dung lượng cục bộ, chỉ đọc. */
(function(){
  const $id=id=>document.getElementById(id);
  const formatBytes=value=>{
    if(!Number.isFinite(value)||value<0)return "Chưa rõ";
    if(value<1024)return value+" B";
    const units=["KB","MB","GB","TB"];let size=value/1024,index=0;
    while(size>=1024&&index<units.length-1){size/=1024;index++;}
    return size.toFixed(size>=100?0:1)+" "+units[index];
  };
  const getPhotoBytes=dataUrl=>{
    if(typeof dataUrl!=="string"||!/^data:image\//i.test(dataUrl))return 0;
    const comma=dataUrl.indexOf(",");
    if(comma<0)return 0;
    const payload=dataUrl.slice(comma+1);
    if(/;base64/i.test(dataUrl.slice(0,comma))){
      const padding=payload.endsWith("==")?2:(payload.endsWith("=")?1:0);
      return Math.max(0,Math.floor(payload.length*3/4)-padding);
    }
    try{return new TextEncoder().encode(decodeURIComponent(payload)).length;}
    catch{return 0;}
  };
  async function refreshStorageUsage(){
    const status=$id("storageUsageStatus");
    const button=$id("refreshStorageUsageBtn");
    if(button)button.disabled=true;
    if(status)status.textContent="Đang kiểm tra…";
    try{
      if(window.managerDataReady)await window.managerDataReady;
      const custom=Array.isArray(managerData?.custom)?managerData.custom:[];
      const overrides=managerData?.overrides&&typeof managerData.overrides==="object"?Object.values(managerData.overrides):[];
      const photos=[...custom,...overrides].map(card=>getPhotoBytes(card?.photo)).filter(bytes=>bytes>0);
      const photoBytes=photos.reduce((sum,bytes)=>sum+bytes,0);
      $id("storagePhotoCount").textContent=photos.length.toLocaleString("vi-VN")+" ảnh";
      $id("storagePhotoBytes").textContent=formatBytes(photoBytes);
      if(!navigator.storage?.estimate)throw new Error("Trình duyệt này chưa hỗ trợ kiểm tra hạn mức lưu trữ.");
      const estimate=await navigator.storage.estimate();
      const usage=Number(estimate.usage),quota=Number(estimate.quota);
      if(!Number.isFinite(usage)||!Number.isFinite(quota)||quota<=0)throw new Error("Trình duyệt không cung cấp đủ số liệu dung lượng.");
      const remaining=Math.max(0,quota-usage);
      const percent=Math.min(100,Math.max(0,usage/quota*100));
      $id("storageUsedBytes").textContent=formatBytes(usage);
      $id("storageQuotaBytes").textContent=formatBytes(quota);
      $id("storageUsageBar").style.width=percent.toFixed(1)+"%";
      $id("storageUsagePercent").textContent="Đã sử dụng khoảng "+percent.toFixed(1)+"% hạn mức ước tính · còn khoảng "+formatBytes(remaining)+".";
      const average=photos.length?photoBytes/photos.length:0;
      $id("storageMorePhotos").textContent=average>0
        ?"Với kích thước ảnh trung bình hiện tại ("+formatBytes(average)+"/ảnh), có thể lưu thêm khoảng "+Math.floor(remaining/average).toLocaleString("vi-VN")+" ảnh nếu dung lượng còn lại được dành cho trò chơi."
        :"Chưa có đủ ảnh tự thêm để ước tính số ảnh có thể lưu thêm.";
      if(status)status.textContent="Đã cập nhật.";
    }catch(error){
      $id("storageUsedBytes").textContent="Không khả dụng";
      $id("storageQuotaBytes").textContent="Không khả dụng";
      $id("storageUsageBar").style.width="0%";
      $id("storageUsagePercent").textContent="Không thể đọc hạn mức lưu trữ trên trình duyệt này.";
      $id("storageMorePhotos").textContent="Bạn vẫn có thể xem số ảnh và dung lượng ảnh đang lưu ở phía trên.";
      if(status)status.textContent=error.message||"Không thể kiểm tra dung lượng.";
    }finally{if(button)button.disabled=false;}
  }
  document.addEventListener("DOMContentLoaded",()=>{
    $id("refreshStorageUsageBtn")?.addEventListener("click",refreshStorageUsage);
    refreshStorageUsage();
  });
})();
