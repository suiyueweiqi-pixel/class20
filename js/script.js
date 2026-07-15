/* タイトル画面クリックでゲーム開始 */
const titleScreen = document.getElementById("title-screen");
const gameWrapper = document.getElementById("game-wrapper");

titleScreen.addEventListener("click", () => {
  titleScreen.classList.add("hidden");
  gameWrapper.classList.remove("hidden");
});


/* ====== 基本設定 ====== */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');

const next1Canvas = document.getElementById('next1');
const next1Ctx = next1Canvas.getContext('2d');

const W = canvas.width;
const H = canvas.height;

const bubbleRadius = 16;
const cols = 12;
const rowHeight = bubbleRadius * 2;

/* ポップネオンキャンディ配色 */
const colors = [
  "#FF4D6D",
  "#FFE84D",
  "#6DFF8C",
  "#4DDCFF",
  "#D04DFF",
];

let bubbles = [];
let score = 0;

/* 効果音 */
const sndShot = new Audio("audio/shot.mp3");
const sndPop  = new Audio("audio/pop.mp3");
const sndDrop = new Audio("audio/drop.mp3");

/* shooter */
let shooter = {
  x: W / 2,
  y: H - 40,
  radius: bubbleRadius,
  color: randomColor(),
  aimX: W / 2,
  aimY: 0
};

/* 次の玉（1個だけ） */
let nextBall = randomColor();

/* 発射中の玉 */
let shotBubble = null;

/* ゲームオーバー */
let gameOver = false;

/* 5回撃つごとに1列追加 */
let shotCount = 0;


/* ====== 関数 ====== */

function randomColor() {
  return colors[Math.floor(Math.random() * colors.length)];
}

/* 初期バブル配置 */
function initGrid() {
  const rows = 6;
  const cellWidth = W / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * cellWidth + cellWidth / 2;
      const y = bubbleRadius + r * rowHeight;
      bubbles.push({ x, y, row: r, col: c, color: randomColor() });
    }
  }
}

/* キャンディバブル描画 */
function drawBubble(ctx, b) {
  ctx.save();
  ctx.shadowColor = b.color;
  ctx.shadowBlur = 25;

  ctx.beginPath();
  ctx.arc(b.x, b.y, bubbleRadius, 0, Math.PI * 2);
  ctx.fillStyle = b.color;
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = "white";
  ctx.stroke();

  ctx.restore();
}

/* 発射台＋バブル */
function drawShooter() {
  drawBubble(ctx, shooter);
}

/* 照準線 */
function drawAimLine() {
  ctx.save();
  ctx.strokeStyle = "#4DFFF2";
  ctx.lineWidth = 5;
  ctx.shadowColor = "#4DFFF2";
  ctx.shadowBlur = 20;

  ctx.beginPath();
  ctx.moveTo(shooter.x, shooter.y);
  ctx.lineTo(shooter.aimX, shooter.aimY);
  ctx.stroke();
  ctx.restore();
}

/* 次の玉表示 */
function drawNextBalls() {
  next1Ctx.clearRect(0, 0, 40, 40);
  drawBubble(next1Ctx, { x: 20, y: 20, color: nextBall });
}

/* 描画 */
function draw() {
  ctx.clearRect(0, 0, W, H);

  for (const b of bubbles) drawBubble(ctx, b);
  if (shotBubble) drawBubble(ctx, shotBubble);

  drawAimLine();
  drawShooter();
  drawNextBalls();

  if (gameOver) {
    ctx.save();
    ctx.fillStyle = "#FF4D6D";
    ctx.font = "60px 'Comic Sans MS'";
    ctx.shadowColor = "#FF4D6D";
    ctx.shadowBlur = 30;
    ctx.fillText("GAME OVER", W/2 - 180, H/2);
    ctx.restore();
  }
}

/* 更新 */
function update() {
  if (gameOver) return;

  if (shotBubble) {
    shotBubble.x += shotBubble.vx;
    shotBubble.y += shotBubble.vy;

    if (shotBubble.x - bubbleRadius <= 0 || shotBubble.x + bubbleRadius >= W) {
      shotBubble.vx *= -1;
    }

    if (shotBubble.y - bubbleRadius <= 0) {
      attachShotBubble();
      return;
    }

    for (const b of bubbles) {
      const dx = shotBubble.x - b.x;
      const dy = shotBubble.y - b.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= bubbleRadius * 2 - 2) {
        attachShotBubble();
        return;
      }
    }
  }

  /* ゲームオーバー判定 */
  for (const b of bubbles) {
    if (b.y + bubbleRadius >= shooter.y - 20) {
      gameOver = true;
    }
  }
}

/* バブル接着処理 */
function attachShotBubble() {
  const cellWidth = W / cols;
  let col = Math.round((shotBubble.x - cellWidth / 2) / cellWidth);
  col = Math.max(0, Math.min(cols - 1, col));

  let row = 0;
  while (bubbles.some(b => b.row === row && b.col === col)) row++;

  const x = col * cellWidth + cellWidth / 2;
  const y = bubbleRadius + row * rowHeight;

  const newBubble = { x, y, row, col, color: shotBubble.color };
  bubbles.push(newBubble);

  /* ★ 上に球がくっついた瞬間に sndPop を鳴らす */
  sndPop.play();

  const cluster = findCluster(newBubble);
  if (cluster.length >= 3) {
    for (const cb of cluster) {
      const idx = bubbles.indexOf(cb);
      if (idx !== -1) bubbles.splice(idx, 1);
    }
    score += cluster.length * 10;
    scoreEl.textContent = score;

    dropFloatingBubbles();
  }

  shooter.color = nextBall;
  nextBall = randomColor();

  shotBubble = null;
}

/* 同色クラスタ探索 */
function findCluster(startBubble) {
  const visited = new Set();
  const queue = [startBubble];
  const result = [];
  const targetColor = startBubble.color;

  function key(b) {
    return `${b.row},${b.col}`;
  }

  while (queue.length > 0) {
    const b = queue.shift();
    const k = key(b);
    if (visited.has(k)) continue;
    visited.add(k);
    result.push(b);

    const neighbors = bubbles.filter(nb =>
      ((nb.row === b.row && Math.abs(nb.col - b.col) === 1) ||
       (nb.col === b.col && Math.abs(nb.row - b.row) === 1)) &&
      nb.color === targetColor
    );
    for (const n of neighbors) {
      const nk = key(n);
      if (!visited.has(nk)) queue.push(n);
    }
  }

  return result;
}

/* 浮いているバブルを落とす */
function dropFloatingBubbles() {
  const visited = new Set();
  const queue = bubbles.filter(b => b.row === 0);

  function key(b) {
    return `${b.row},${b.col}`;
  }

  while (queue.length > 0) {
    const b = queue.shift();
    const k = key(b);
    if (visited.has(k)) continue;
    visited.add(k);

    const neighbors = bubbles.filter(nb =>
      (Math.abs(nb.row - b.row) + Math.abs(nb.col - b.col) === 1)
    );
    for (const n of neighbors) {
      const nk = key(n);
      if (!visited.has(nk)) queue.push(n);
    }
  }

  const floating = bubbles.filter(b => !visited.has(key(b)));

  for (const f of floating) {
    /* ★ 落下して消えるときに sndDrop を鳴らす */
    sndDrop.play();

    let fall = setInterval(() => {
      f.y += 8;
      if (f.y > H + 50) clearInterval(fall);
    }, 16);
  }

  bubbles = bubbles.filter(b => visited.has(key(b)));
}

/* 5回撃つごとに1列追加 */
function addNewRow() {
  const cellWidth = W / cols;

  for (const b of bubbles) {
    b.row += 1;
    b.y += rowHeight;
  }

  for (let c = 0; c < cols; c++) {
    const x = c * cellWidth + cellWidth / 2;
    const y = bubbleRadius;

    bubbles.push({
      x,
      y,
      row: 0,
      col: c,
      color: randomColor()
    });
  }
}

/* マウスで照準 */
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  shooter.aimX = e.clientX - rect.left;
  shooter.aimY = e.clientY - rect.top;
});

/* 発射（クリックした瞬間に sndShot を鳴らす） */
canvas.addEventListener('click', () => {
  if (!shotBubble && !gameOver) {

    sndShot.play();

    const dx = shooter.aimX - shooter.x;
    const dy = shooter.aimY - shooter.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    const speed = 8;

    shotBubble = {
      x: shooter.x,
      y: shooter.y,
      radius: bubbleRadius,
      color: shooter.color,
      vx: (dx / len) * speed,
      vy: (dy / len) * speed
    };

    shotCount++;

    if (shotCount >= 5) {
      addNewRow();
      shotCount = 0;
    }
  }
});

/* メインループ */
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

initGrid();
gameLoop();
