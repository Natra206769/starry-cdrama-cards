/* main.js — Điểm khởi động: nạp dữ liệu IndexedDB rồi dựng kho thẻ. Phải nạp sau các tệp khác.

*/

window.managerDataReady=(async function initApp(){managerData=await readManagerData();rebuildCharacters();return true;})();
