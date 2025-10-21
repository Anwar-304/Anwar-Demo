// Bright Pong — neon green ball, bright walls.
// Left paddle: mouse or Arrow Up/Down. Right paddle: simple CPU.
// Space toggles pause. First to 10 wins.

(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');

  const playerScoreEl = document.getElementById('playerScore');
  const computerScoreEl = document.getElementById('computerScore');

  const W = canvas.width;
  const H = canvas.height;

  // Game config
  const PADDLE_W = 14;
  const PADDLE_H = 120;
  const PADDLE_SPEED = 6;
  const CPU_SPEED = 4.2;
  const BALL_RADIUS = 10;
  const START_SPEED = 5.0;
  const SPEED_INC = 0.35;
  const WIN_SCORE = 10;

  // Entities
  const player = { x: 24, y: (H - PADDLE_H) / 2, w: PADDLE_W, h: PADDLE_H, score: 0 };
  const computer = { x: W - 24 - PADDLE_W, y: (H - PADDLE_H) / 2, w: PADDLE_W, h: PADDLE_H, score: 0 };
  const ball = { x: W/2, y: H/2, vx: START_SPEED, vy: 0, speed: START_SPEED, r: BALL_RADIUS };

  let paused = false;
  let keys = { ArrowUp: false, ArrowDown: false };
  let mouseOver = false;
  let serveFrames = 0;
  let finished = false;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function startServe(toward = 'player') {
    player.y = (H - PADDLE_H)/2;
    computer.y = (H - PADDLE_H)/2;
    ball.x = W/2;
    ball.y = H/2;
    ball.speed = START_SPEED;
    const ang = (Math.random() * Math.PI/3) - (Math.PI/6); // -30..30 deg
    const dir = toward === 'player' ? -1 : 1;
    ball.vx = dir * ball.speed * Math.cos(ang);
    ball.vy = ball.speed * Math.sin(ang);
    serveFrames = 40;
  }

  function pointScored(by) {
    if (by === 'player') {
      player.score++;
      playerScoreEl.textContent = player.score;
    } else {
      computer.score++;
      computerScoreEl.textContent = computer.score;
    }
    if (player.score >= WIN_SCORE || computer.score >= WIN_SCORE) {
      finished = true;
      paused = true;
      // small delay then show simple browser confirm
      setTimeout(() => {
        const msg = player.score > computer.score ? 'You win!' : 'Computer wins!';
        if (confirm(`${msg}\n\nPlay again?`)) {
          player.score = 0;
          computer.score = 0;
          playerScoreEl.textContent = '0';
          computerScoreEl.textContent = '0';
          finished = false;
          paused = false;
          startServe('computer');
          requestAnimationFrame(loop);
        }
      }, 80);
      return;
    }
    // serve toward the side that conceded the point
    startServe(by === 'player' ? 'computer' : 'player');
  }

  // Input handlers
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    mouseOver = true;
    player.y = clamp(y - player.h / 2, 0, H - player.h);
  });
  canvas.addEventListener('mouseleave', () => { mouseOver = false; });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      paused = !paused;
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      keys[e.key] = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      keys[e.key] = false;
      e.preventDefault();
    }
  });

  // Collision helpers
  function intersects(a, b) {
    return !(b.left > a.right || b.right < a.left || b.top > a.bottom || b.bottom < a.top);
  }

  // Main update loop
  function update() {
    if (paused || finished) {
      render();
      return;
    }

    // keyboard movement if mouse not active
    if (!mouseOver) {
      if (keys.ArrowUp) player.y -= PADDLE_SPEED;
      if (keys.ArrowDown) player.y += PADDLE_SPEED;
      player.y = clamp(player.y, 0, H - player.h);
    }

    // CPU: follow ball center with some deadzone for fairness
    const cpuCenter = computer.y + computer.h / 2;
    const dead = 10;
    if (ball.y < cpuCenter - dead) computer.y -= CPU_SPEED;
    else if (ball.y > cpuCenter + dead) computer.y += CPU_SPEED;
    computer.y = clamp(computer.y, 0, H - computer.h);

    // serve delay
    if (serveFrames > 0) {
      serveFrames--;
    } else {
      ball.x += ball.vx;
      ball.y += ball.vy;
    }

    // Wall collision (top/bottom) - bright walls reflect
    if (ball.y - ball.r <= 0) {
      ball.y = ball.r;
      ball.vy *= -1;
    } else if (ball.y + ball.r >= H) {
      ball.y = H - ball.r;
      ball.vy *= -1;
    }

    // Paddle collision
    const bRect = { left: ball.x - ball.r, right: ball.x + ball.r, top: ball.y - ball.r, bottom: ball.y + ball.r };
    const pRect = { left: player.x, right: player.x + player.w, top: player.y, bottom: player.y + player.h };
    const cRect = { left: computer.x, right: computer.x + computer.w, top: computer.y, bottom: computer.y + computer.h };

    // Player collision
    if (ball.vx < 0 && intersects(bRect, pRect)) {
      // compute bounce angle based on hit position
      const rel = (ball.y - (player.y + player.h / 2)) / (player.h / 2); // -1 .. 1
      const maxA = Math.PI/3; // up to 60 degrees
      const ang = rel * maxA;
      ball.speed = Math.min(18, ball.speed + SPEED_INC);
      ball.vx = Math.abs(ball.speed * Math.cos(ang));
      ball.vy = ball.speed * Math.sin(ang);
      // nudge out
      ball.x = player.x + player.w + ball.r + 0.5;
    }

    // Computer collision
    if (ball.vx > 0 && intersects(bRect, cRect)) {
      const rel = (ball.y - (computer.y + computer.h / 2)) / (computer.h / 2);
      const maxA = Math.PI/3;
      const ang = rel * maxA;
      ball.speed = Math.min(18, ball.speed + SPEED_INC);
      ball.vx = -Math.abs(ball.speed * Math.cos(ang));
      ball.vy = ball.speed * Math.sin(ang);
      ball.x = computer.x - ball.r - 0.5;
    }

    // Scoring (left/right out)
    if (ball.x - ball.r <= 0) {
      // computer scores
      pointScored('computer');
    } else if (ball.x + ball.r >= W) {
      // player scores
      pointScored('player');
    }
  }

  // Drawing
  function render() {
    // clear
    ctx.clearRect(0,0,W,H);

    // dark backdrop
    ctx.fillStyle = 'rgba(0,0,0,0.02)';
    ctx.fillRect(0,0,W,H);

    // bright walls (top & bottom glow)
    const gradTop = ctx.createLinearGradient(0, 0, 0, 64);
    gradTop.addColorStop(0, 'rgba(122,252,255,0.14)');
    gradTop.addColorStop(1, 'rgba(122,252,255,0.00)');
    ctx.fillStyle = gradTop;
    ctx.fillRect(0,0,W,12);

    const gradBot = ctx.createLinearGradient(0, H-64, 0, H);
    gradBot.addColorStop(0, 'rgba(122,252,255,0.00)');
    gradBot.addColorStop(1, 'rgba(122,252,255,0.14)');
    ctx.fillStyle = gradBot;
    ctx.fillRect(0,H-12,W,12);

    // center dashed line (glow)
    ctx.strokeStyle = 'rgba(122,252,255,0.12)';
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    ctx.moveTo(W/2, 6);
    ctx.lineTo(W/2, H-6);
    ctx.stroke();
    ctx.setLineDash([]);

    // paddles
    // player
    ctx.fillStyle = 'rgba(0,179,255,1)';
    roundRect(ctx, player.x, player.y, player.w, player.h, 8, true);
    // computer (bright white-blue)
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    roundRect(ctx, computer.x, computer.y, computer.w, computer.h, 8, true);

    // neon green ball with glow
    ctx.beginPath();
    ctx.fillStyle = '#00ff66';
    ctx.shadowColor = '#00ff66';
    ctx.shadowBlur = 20;
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI*2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // paused overlay
    if (paused && !finished) {
      ctx.fillStyle = 'rgba(0,0,0,0.36)';
      ctx.fillRect(W/2 - 220, H/2 - 44, 440, 88);
      ctx.fillStyle = '#ffffff';
      ctx.font = '18px Inter, system-ui';
      ctx.textAlign = 'center';
      ctx.fillText('Paused — press Space to resume', W/2, H/2 + 6);
    }
  }

  function roundRect(ctx, x, y, w, h, r, fill=true) {
    const rad = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
    if (fill) ctx.fill();
    else ctx.stroke();
  }

  // main loop: update + render
  function loop() {
    update();
    render();
    requestAnimationFrame(loop);
  }

  // start
  startServe('computer'); // send ball toward player initially
  render();
  requestAnimationFrame(loop);
})();