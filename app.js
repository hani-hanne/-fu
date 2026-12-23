const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxGsbnvCEJBMjvFCpYs5SiTxtRblRFTkNTim-1hbJf9BPn_yAMFurtib8B0Kv_PtgbMyA/exec';

const statusBadge = document.getElementById('status-badge');
const mailboxEl = document.getElementById('mailbox');
const flyingEnvelope = document.getElementById('flying-envelope');
const keyholeBtn = document.getElementById('keyhole-btn');
const openWriteBtn = document.getElementById('open-write-btn');
const drawWinnerBtn = document.getElementById('draw-winner-btn');
const drawAgainBtn = document.getElementById('draw-again-btn');
const writeModal = document.getElementById('write-modal');
const unlockModal = document.getElementById('unlock-modal');
const winnerModal = document.getElementById('winner-modal');
const letterForm = document.getElementById('letter-form');
const unlockForm = document.getElementById('unlock-form');
const submitLetterBtn = document.getElementById('submit-letter-btn');
const unlockSubmitBtn = document.getElementById('unlock-submit-btn');
let isUnlocked = false;
let savedPassword = '';
let drawnWinnerIds = [];
let isDrawing = false;
let winnerTimer = null;
let dropTimer = null;
let statusVersion = 0;

function createSnow() {
  const container = document.getElementById('snow-container');
  if (!container) return;
  const flakes = ['❄', '❅', '✦', '•'];
  for (let i = 0; i < 24; i++) {
    const el = document.createElement('div');
    el.className = 'snowflake';
    el.textContent = flakes[i % flakes.length];
    el.style.left = `${Math.random() * 100}vw`;
    el.style.fontSize = `${10 + Math.random() * 12}px`;
    el.style.animationDuration = `${7 + Math.random() * 8}s`;
    el.style.animationDelay = `${Math.random() * 6}s`;
    container.appendChild(el);
  }
}
function updateUIState(count) {
  const safeCount = Number(count) || 0;
  statusBadge.textContent = safeCount > 0 ? `มีจดหมายในตู้แล้ว ${safeCount} ฉบับ` : 'ตู้จดหมายยังว่างอยู่ มาส่งความสุขกัน';
  mailboxEl.classList.toggle('has-mail', safeCount > 0);
  openWriteBtn.classList.toggle('hidden', isUnlocked);
  drawWinnerBtn.classList.toggle('hidden', !isUnlocked);
}
async function fetchStatus() {
  const version = statusVersion;
  try {
    const res = await fetch(`${WEB_APP_URL}?action=status`);
    const data = await res.json();
    if (version !== statusVersion) return;
    if (data.ok) updateUIState(data.count);
    else statusBadge.textContent = 'เชื่อมต่อตู้จดหมายไม่ได้';
  } catch (err) {
    if (version === statusVersion) statusBadge.textContent = 'กำลังรอการเชื่อมต่อ...';
  }
}
function openModal(modal) { modal.classList.remove('hidden'); }
function closeModal(modal) {
  if (modal === winnerModal && winnerTimer !== null) {
    clearTimeout(winnerTimer);
    winnerTimer = null;
    flyingEnvelope.classList.add('hidden');
    flyingEnvelope.classList.remove('animate-pop-out');
  }
  modal.classList.add('hidden');
}
document.querySelectorAll('.close-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const modal = document.getElementById(btn.getAttribute('data-close'));
    if (modal) closeModal(modal);
  });
});
[writeModal, unlockModal, winnerModal].forEach(modal => {
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(modal); });
});
openWriteBtn.addEventListener('click', () => { letterForm.reset(); openModal(writeModal); });
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
function playDropAnimation() {
  clearTimeout(dropTimer);
  flyingEnvelope.classList.remove('hidden', 'animate-drop', 'animate-pop-out');
  void flyingEnvelope.offsetWidth;
  flyingEnvelope.classList.add('animate-drop');
  mailboxEl.classList.remove('shake');
  void mailboxEl.offsetWidth;
  mailboxEl.classList.add('shake');
  dropTimer = setTimeout(() => {
    flyingEnvelope.classList.add('hidden');
    flyingEnvelope.classList.remove('animate-drop');
  }, 1250);
}
async function postData(payload) {
  const res = await fetch(WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return res.json();
}
letterForm.addEventListener('submit', async e => {
  e.preventDefault();
  if (submitLetterBtn.disabled) return;
  submitLetterBtn.disabled = true;
  submitLetterBtn.textContent = 'กำลังพับซองส่ง...';
  try {
    const name = document.getElementById('sender-name').value.trim();
    const address = document.getElementById('sender-address').value.trim();
    const phone = document.getElementById('sender-phone').value.trim();
    const message = document.getElementById('sender-message').value.trim();
    const imageInput = document.getElementById('sender-image');
    const file = imageInput.files?.[0];
    let imageBase64 = '';
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('ขนาดรูปภาพไม่ควรเกิน 5MB ครับ');
        return;
      }
      imageBase64 = await readFileAsBase64(file);
    }
    const data = await postData({ action: 'submitLetter', name, address, phone, message, imageBase64, imageName: file?.name || '' });
    if (!data.ok) { alert(data.error || data.message || 'ส่งจดหมายไม่สำเร็จ'); return; }
    closeModal(writeModal);
    playDropAnimation();
    statusVersion++;
    updateUIState(data.count);
    alert('หย่อนจดหมายลงตู้เรียบร้อยแล้ว ขอให้โชคดีครับ ✨');
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งจดหมาย กรุณาตรวจสอบก่อนส่งซ้ำ');
  } finally {
    submitLetterBtn.disabled = false;
    submitLetterBtn.textContent = 'พับซอง & ส่งเข้าตู้';
  }
});
keyholeBtn.addEventListener('click', () => {
  if (isUnlocked) { drawWinnerRequest(); return; }
  unlockForm.reset();
  openModal(unlockModal);
});
function setDrawing(busy) {
  isDrawing = busy;
  unlockSubmitBtn.disabled = busy;
  drawWinnerBtn.disabled = busy;
  drawAgainBtn.disabled = busy;
  keyholeBtn.disabled = busy;
}
async function requestDraw(password, first) {
  if (isDrawing) return;
  setDrawing(true);
  if (first) unlockSubmitBtn.textContent = 'กำลังไขกุญแจ...';
  try {
    const data = await postData({ action: 'unlockAndDraw', password, excludeIds: drawnWinnerIds });
    if (!data.ok) { alert(data.error || data.message || 'ไม่สามารถสุ่มผู้โชคดีได้'); return; }
    if (!data.winner) { alert('ไม่พบข้อมูลผู้โชคดี'); return; }
    if (first) {
      isUnlocked = true;
      savedPassword = password;
      const icon = keyholeBtn.querySelector('.keyhole-icon');
      if (icon) icon.textContent = '🔓';
      closeModal(unlockModal);
      statusVersion++;
      updateUIState(data.totalCount);
    }
    showWinnerModal(data.winner);
    console.log('จดหมายที่เหลือ:', data.remainingCount);
  } catch (err) {
    alert(first ? 'ไม่สามารถตรวจสอบรหัสผ่านได้' : 'เกิดข้อผิดพลาดในการสุ่มผู้โชคดี');
  } finally {
    setDrawing(false);
    unlockSubmitBtn.textContent = 'ไขกุญแจ';
  }
}
unlockForm.addEventListener('submit', e => {
  e.preventDefault();
  requestDraw(document.getElementById('admin-password').value, true);
});
function drawWinnerRequest() {
  if (!isUnlocked) { openModal(unlockModal); return; }
  requestDraw(savedPassword, false);
}
function showWinnerModal(winner) {
  if (winner.id != null && !drawnWinnerIds.includes(winner.id)) drawnWinnerIds.push(winner.id);
  clearTimeout(winnerTimer);
  flyingEnvelope.classList.remove('hidden', 'animate-drop', 'animate-pop-out');
  void flyingEnvelope.offsetWidth;
  flyingEnvelope.classList.add('animate-pop-out');
  document.getElementById('winner-name').textContent = winner.name || '';
  document.getElementById('winner-message').textContent = winner.message || '';
  const imgBox = document.getElementById('winner-image-box');
  const imgEl = document.getElementById('winner-image');
  if (winner.imageUrl) { imgEl.src = winner.imageUrl; imgBox.classList.remove('hidden'); }
  else { imgEl.removeAttribute('src'); imgBox.classList.add('hidden'); }
  winnerTimer = setTimeout(() => {
    flyingEnvelope.classList.add('hidden');
    flyingEnvelope.classList.remove('animate-pop-out');
    winnerTimer = null;
    openModal(winnerModal);
  }, 1150);
}
drawWinnerBtn.addEventListener('click', drawWinnerRequest);
drawAgainBtn.addEventListener('click', drawWinnerRequest);
createSnow();
fetchStatus();
