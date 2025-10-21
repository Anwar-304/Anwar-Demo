// Simple Pong implementation
// Controls: Mouse moves left paddle. Arrow Up/Down also move it. Space to pause/resume.

(() => {
  const canvas = document.getElementById('pong');
  const ctx = canvas.getContext('2d');

  // UI elements
  const playerScoreEl = document.getElementById('playerScore');
  const computerScoreEl = document.getElementById('computerScore');

  // Game settings
  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const PADDLE_WIDTH = 12;
  const PADDLE_HEIGHT = 110;
  const PADDLE_SPEED = 6; // keyboard speed
  const CPU_SPEED = 4.0; // how fast CPU paddle can move
  const BALL_RADIUS = 9;
  const INITIAL_BALL_SPEED = 5;
  const BALL_SPEED_INC = 0.25; // speed increase on paddle hit
  const MAX_SCORE = 10;

  // State
  const player = {
    x: 20,
    y: (HEIGHT - PADDLE_HEIGHT) / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    score: 0
  };

  const computer = {
    x: WIDTH - 20 - PADDLE_WIDTH,
    y: (HEIGHT - PADDLE_HEIGHT) / 2,
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    score: 0
  };

  const ball = {
    x: WIDTH / 2,
    y: HEIGHT / 2,
    vx: INITIAL_BALL_SPEED,
    vy: 0,
    speed: INITIAL_BALL_SPEED,
    radius: BALL_RADIUS
  };

  let paused = false;
  let keys = { ArrowUp: false, ArrowDown: false };
  let mouseOverCanvas = false;
  let serveDelay = 0;
  let winning = false;

  // Helpers
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function resetPositions(servingTo = 'player') {
    player.y = (HEIGHT - PADDLE_HEIGHT) / 2;
    computer.y = (HEIGHT - PADDLE_HEIGHT) / 2;
    ball.x = WIDTH / 2;
    ball.y = HEIGHT / 2;
    ball.speed = INITIAL_BALL_SPEED;
    const angle = (Math.random() * Math.PI / 4) - (Math.PI / 8); // small random angle
    const direction = (servingTo === 'player') ? -1 : 1; // send ball toward named side
    ball.vx = direction * ball.speed * Math.cos(angle);
    ball.vy = ball.speed * Math.sin(angle);
    serveDelay = 40; // small pause (frames) before movement
  }

  function scoreAndReset(scoringSide) {
    if (scoringSide === 'player') {
      player.score++;
      playerScoreEl.textContent = player.score;
    } else {
      computer.score++;
      computerScoreEl.textContent = computer.score;
    }

    if (player.score >= MAX_SCORE || computer.score >= MAX_SCORE) {
      winning = true;
      paused = true;
      // Show a simple alert on win/lose
      setTimeout(() => {
        const msg = player.score > computer.score ? 'You win!' : 'Computer wins!';
        if (confirm(`${msg}\n\nPlay again?`)) {
          player.score = 0;
          computer.score = 0;
          playerScoreEl.textContent = '0';
          computerScoreEl.textContent = '0';
          winning = false;
          paused = false;
          resetPositions('computer');
        }
      }, 100);
    } else {
      // serve toward the side that conceded the point
      const serveTo = (scoringSide === 'player') ? 'computer' : 'player';
      resetPositions(serveTo);
    }
  }

  // Input
  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    // only update when mouse is over canvas
    mouseOverCanvas = true;
    player.y = clamp(y - player.height / 2, 0, HEIGHT - player.height);
  });

  canvas.addEventListener('mouseleave', () => { mouseOverCanvas = false; });

  window.addEventListener('keydown', e => {
    if (e.key === ' ' || e.code === 'Space') {
      // toggle pause
      paused = !paused;
      e.preventDefault();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      keys[e.key] = true;
      e.preventDefault();
    }
  });

  window.addEventListener('keyup', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      keys[e.key] = false;
      e.preventDefault();
    }
  });

  // Collision helpers
  function rectsIntersect(r1, r2) {
    return !(r2.left > r1.right || r2.right < r1.left || r2.top > r1.bottom || r2.bottom < r1.top);
  }

  function update() {
    if (paused || winning) {
      draw(); // still draw so UI updates
      requestAnimationFrame(update);
      return;
    }

    // keyboard moves (if user isn't moving mouse over canvas)
    if (!mouseOverCanvas) {
      if (keys.ArrowUp) player.y -= PADDLE_SPEED;
      if (keys.ArrowDown) player.y += PADDLE_SPEED;
      player.y = clamp(player.y, 0, HEIGHT - player.height);
    }

    // CPU paddle simple AI: follow ball with limited speed, adding a tiny "deadzone" for smoother play
    const cpuCenter = computer.y + computer.height / 2;
    const deadzone = 8;
    if (ball.y < cpuCenter - deadzone) {
      computer.y -= CPU_SPEED;
    } else if (ball.y > cpuCenter + deadzone) {
      computer.y += CPU_SPEED;
    }
    computer.y = clamp(computer.y, 0, HEIGHT - computer.height);

    // Ball movement with optional serve delay
    if (serveDelay > 0) {
      serveDelay--;
    } else {
      ball.x += ball.vx;
      ball.y += ball.vy;
    }

    // Wall collision
    if (ball.y - ball.radius <= 0) {
      ball.y = ball.radius;
      ball.vy *= -1;
    } else if (ball.y + ball.radius >= HEIGHT) {
      ball.y = HEIGHT - ball.radius;
      ball.vy *= -1;
    }

    // Paddle collisions
    const ballRect = {
      left: ball.x - ball.radius,
      right: ball.x + ball.radius,
      top: ball.y - ball.radius,
      bottom: ball.y + ball.radius
    };

    const playerRect = { left: player.x, right: player.x + player.width, top: player.y, bottom: player.y + player.height };
    const computerRect = { left: computer.x, right: computer.x + computer.width, top: computer.y, bottom: computer.y + computer.height };

    // Player paddle collision
    if (ball.vx < 0 && rectsIntersect(ballRect, playerRect)) {
      // compute hit position relative to paddle center, normalize to [-1,1]
      const relativeY = (ball.y - (player.y + player.height / 2)) / (player.height / 2);
      const maxBounce = Math.PI / 3; // maximum bounce angle (~60 degrees)
      const bounceAngle = relativeY * maxBounce;
      ball.speed += BALL_SPEED_INC;
      ball.vx = ball.speed * Math.cos(bounceAngle);
      ball.vy = ball.speed * Math.sin(bounceAngle);
      // ensure ball goes to the right after collision
      if (ball.vx < 0) ball.vx = -ball.vx;
      // nudge ball out to avoid multiple collisions
      ball.x = player.x + player.width + ball.radius + 0.5;
    }

    // Computer paddle collision
    if (ball.vx > 0 && rectsIntersect(ballRect, computerRect)) {
      const relativeY = (ball.y - (computer.y + computer.height / 2)) / (computer.height / 2);
      const maxBounce = Math.PI / 3;
      const bounceAngle = relativeY * maxBounce;
      ball.speed += BALL_SPEED_INC;
      ball.vx = -ball.speed * Math.cos(bounceAngle);
      ball.vy = ball.speed * Math.sin(bounceAngle);
      if (ball.vx > 0) ball.vx = -ball.vx;
      ball.x = computer.x - ball.radius - 0.5;
    }

    // Scoring
    if (ball.x - ball.radius <= 0) {
      // computer scores
      scoreAndReset('computer');
    } else if (ball.x + ball.radius >= WIDTH) {
      // player scores
      scoreAndReset('player');
    }

    draw();
    requestAnimationFrame(update);
  }

  // Rendering
  function draw() {
    // clear
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // background subtle center line
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // center dashed line
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 14]);
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, 0);
    ctx.lineTo(WIDTH / 2, HEIGHT);
    ctx.stroke();
    ctx.setLineDash([]);

    // paddles
    ctx.fillStyle = '#00d1ff';
    // player paddle
    roundRect(ctx, player.x, player.y, player.width, player.height, 6, true, false);
    // computer paddle (dimmed)
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    roundRect(ctx, computer.x, computer.y, computer.width, computer.height, 6, true, false);

    // ball
    ctx.beginPath();
    ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,209,255,0.18)';
    ctx.shadowBlur = 12;
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // scores (already in HTML), we can add small hint when paused
    if (paused && !winning) {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(WIDTH / 2 - 140, HEIGHT / 2 - 40, 280, 80);
      ctx.fillStyle = '#fff';
      ctx.font = '20px Inter, system-ui, -apple-system';
      ctx.textAlign = 'center';
      ctx.fillText('Paused — press Space to resume', WIDTH / 2, HEIGHT / 2 + 6);
    }
  }

  // simple rounded rect helper
  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
    ctx.fill();
  }

  // Kick off the game
  resetPositions('computer'); // start sending ball toward player
  draw();
  requestAnimationFrame(update);
})();