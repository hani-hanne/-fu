const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbzZibnrnHTnMlzt73kyA7sWykXO4mOL9ETFfYvI9VCFUmL4m3FebwXxwC9HcUrsuw47Wg/exec'; // วาง URL ของ Google Apps Script Web App ที่นี่

// Elements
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

// สร้างหิมะตกนุ่มๆ
function createSnow() {
  const snowContainer = document.getElementById('snow-container');
  if (!snowContainer) return;
  const flakes = ['❄', '❅', '✦', '•'];
  const count = 24;

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'snowflake';
    el.textContent = flakes[i % flakes.length];
    el.style.left = `${Math.random() * 100}vw`;
    el.style.fontSize = `${10 + Math.random() * 12}px`;
    el.style.animationDuration = `${7 + Math.random() * 8}s`;
    el.style.animationDelay = `${Math.random() * 6}s`;
    snowContainer.appendChild(el);
  }
}

function updateUIState(count) {
  const safeCount = Number(count) || 0;
  statusBadge.textContent = safeCount > 0
    ? `มีจดหมายในตู้แล้ว ${safeCount} ฉบับ`
    : 'ตู้จดหมายยังว่างอยู่ มาส่งความสุขกัน';

  if (safeCount > 0) {
    mailboxEl.classList.add('has-mail');
  } else {
    mailboxEl.classList.remove('has-mail');
  }

  if (isUnlocked) {
    openWriteBtn.classList.add('hidden');
    drawWinnerBtn.classList.remove('hidden');
  } else {
    openWriteBtn.classList.remove('hidden');
    drawWinnerBtn.classList.add('hidden');
  }
}

async function fetchStatus() {
  try {
    const res = await fetch(`${WEB_APP_URL}?action=status`);
    const data = await res.json();
    if (data.ok) {
      updateUIState(data.count);
    } else {
      statusBadge.textContent = 'เชื่อมต่อตู้จดหมายไม่ได้';
    }
  } catch (err) {
    statusBadge.textContent = 'กำลังรอการเชื่อมต่อ...';
  }
}

// เปิด / ปิด Modal
function openModal(modal) {
  modal.classList.remove('hidden');
}

function closeModal(modal) {
  modal.classList.add('hidden');
}

document.querySelectorAll('.close-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const targetId = btn.getAttribute('data-close');
    const targetModal = document.getElementById(targetId);
    if (targetModal) closeModal(targetModal);
  });
});

[writeModal, unlockModal, winnerModal].forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal(modal);
  });
});

// ปุ่มเขียนจดหมาย
openWriteBtn.addEventListener('click', () => {
  letterForm.reset();
  openModal(writeModal);
});

// แปลงไฟล์รูปภาพเป็น Base64
function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// เล่นแอนิเมชันหย่อนซองจดหมาย
function playDropAnimation() {
  flyingEnvelope.classList.remove('hidden', 'animate-drop', 'animate-pop-out');
  void flyingEnvelope.offsetWidth; // reflow
  flyingEnvelope.classList.add('animate-drop');
  mailboxEl.classList.remove('shake');
  void mailboxEl.offsetWidth;
  mailboxEl.classList.add('shake');

  setTimeout(() => {
    flyingEnvelope.classList.add('hidden');
    flyingEnvelope.classList.remove('animate-drop');
  }, 1250);
}

// ส่งฟอร์มจดหมาย
letterForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  submitLetterBtn.disabled = true;
  submitLetterBtn.textContent = 'กำลังพับซองส่ง...';

  try {
    const name = document.getElementById('sender-name').value.trim();
    const address = document.getElementById('sender-address').value.trim();
    const phone = document.getElementById('sender-phone').value.trim();
    const message = document.getElementById('sender-message').value.trim();
    const imageInput = document.getElementById('sender-image');

    let imageBase64 = '';
    if (imageInput.files && imageInput.files[0]) {
      const file = imageInput.files[0];
      if (file.size > 5 * 1024 * 1024) {
        alert('ขนาดรูปภาพไม่ควรเกิน 5MB ครับ');
        submitLetterBtn.disabled = false;
        submitLetterBtn.textContent = 'พับซอง & ส่งเข้าตู้';
        return;
      }
      imageBase64 = await readFileAsBase64(file);
    }

    // ใช้ text/plain เพื่อเลี่ยงปัญหา CORS preflight กับ Google Apps Script
   const res = await fetch(WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'submitLetter',
      name,
      address,
      phone,
      message,
      imageBase64,
      imageName: imageInput.files[0]?.name || ''
    })
  });

    const data = await res.json();
    if (!data.ok) {
      alert(data.error || 'ส่งจดหมายไม่สำเร็จ');
      return;
    }

    closeModal(writeModal);
    playDropAnimation();
    updateUIState(data.count);
    alert('หย่อนจดหมายลงตู้เรียบร้อยแล้ว ขอให้โชคดีครับ ✨');
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการส่งจดหมาย');
  } finally {
    submitLetterBtn.disabled = false;
    submitLetterBtn.textContent = 'พับซอง & ส่งเข้าตู้';
  }
});

// คลิกปุ่มรูกุญแจเพื่อเปิด Modal ใส่รหัสผ่าน
keyholeBtn.addEventListener('click', () => {
  if (isUnlocked) {
    drawWinnerRequest();
    return;
  }
  unlockForm.reset();
  openModal(unlockModal);
});

// ยืนยันรหัสผ่านและสุ่มครั้งแรก
unlockForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const password = document.getElementById('admin-password').value;
  unlockSubmitBtn.disabled = true;
  unlockSubmitBtn.textContent = 'กำลังไขกุญแจ...';

  try {
    const res = await fetch(WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'unlockAndDraw',
        password,
        excludeIds: drawnWinnerIds
      })
    });

    const data = await res.json();
    if (!data.ok) {
      alert(data.error || 'รหัสผ่านไม่ถูกต้อง');
      return;
    }

    isUnlocked = true;
    savedPassword = password;
    keyholeBtn.querySelector('.keyhole-icon').textContent = '🔓';
    closeModal(unlockModal);
    updateUIState(data.totalCount);
    showWinnerModal(data.winner);
  } catch (err) {
    alert('ไม่สามารถตรวจสอบรหัสผ่านได้');
  } finally {
    unlockSubmitBtn.disabled = false;
    unlockSubmitBtn.textContent = 'ไขกุญแจ';
  }
});

async function drawWinnerRequest() {
  try {
    const res = await fetch(WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'unlockAndDraw',
        password: savedPassword,
        excludeIds: drawnWinnerIds
      })
    });

    const data = await res.json();
    if (!data.ok) {
      alert(data.error || 'ไม่สามารถสุ่มผู้โชคดีได้');
      return;
    }

    showWinnerModal(data.winner);
  } catch (err) {
    alert('เกิดข้อผิดพลาดในการสุ่มผู้โชคดี');
  }
}

function showWinnerModal(winner) {
  if (!winner) return;
  if (winner.id && !drawnWinnerIds.includes(winner.id)) {
    drawnWinnerIds.push(winner.id);
  }

  // เล่นแอนิเมชันซองเด้งออกจากตู้
  flyingEnvelope.classList.remove('hidden', 'animate-drop', 'animate-pop-out');
  void flyingEnvelope.offsetWidth;
  flyingEnvelope.classList.add('animate-pop-out');

  setTimeout(() => {
    flyingEnvelope.classList.add('hidden');
    flyingEnvelope.classList.remove('animate-pop-out');
  }, 1150);

  document.getElementById('winner-name').textContent = winner.name;
  document.getElementById('winner-message').textContent = winner.message;

  const imgBox = document.getElementById('winner-image-box');
  const imgEl = document.getElementById('winner-image');

  if (winner.imageUrl) {
    imgEl.src = winner.imageUrl;
    imgBox.classList.remove('hidden');
  } else {
    imgEl.src = '';
    imgBox.classList.add('hidden');
  }

  openModal(winnerModal);
}

drawWinnerBtn.addEventListener('click', drawWinnerRequest);
drawAgainBtn.addEventListener('click', drawWinnerRequest);

// เริ่มต้นทำงาน
createSnow();
fetchStatus();