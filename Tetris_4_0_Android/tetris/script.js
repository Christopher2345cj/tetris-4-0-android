
const canvas = document.getElementById("tetris");
const ctx = canvas.getContext("2d");

const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");

const ROWS = 20;
const COLS = 10;
const SIZE = 30;

const WIN_LINES = 40;

const colors = [
    null,
    "#00ffff",
    "#0000ff",
    "#ff9900",
    "#ffff00",
    "#00ff00",
    "#9900ff",
    "#ff0000"
];

const pieces = [
    [],
    [[1, 1, 1, 1]],
    [[2, 0, 0], [2, 2, 2]],
    [[0, 0, 3], [3, 3, 3]],
    [[4, 4], [4, 4]],
    [[0, 5, 5], [5, 5, 0]],
    [[0, 6, 0], [6, 6, 6]],
    [[7, 7, 0], [0, 7, 7]]
];

const difficultySettings = {
    easy: 1200,
    normal: 800,
    hard: 450
};

let board;
let piece;
let nextPiece;

let score = 0;
let level = 1;
let lines = 0;

let best = Number(
    localStorage.getItem("tetrisBest")
) || 0;

let difficulty = "normal";

let dropCounter = 0;
let lastTime = 0;

let gameOver = false;
let paused = false;
let started = false;

let soundEnabled = true;

let animationTimer = 0;
let flashRows = [];

let audioContext = null;
let musicOscillators = [];
let musicGain = null;


// ==============================
// SISTEMA DE SONIDOS
// ==============================

function playSound(frequency = 400, duration = 0.08) {

    if (!soundEnabled) return;

    try {

        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextClass) return;

        if (!audioContext) {
            audioContext = new AudioContextClass();
        }

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.type = "square";
        oscillator.frequency.value = frequency;

        gain.gain.setValueAtTime(
            0.08,
            audioContext.currentTime
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start();

        oscillator.stop(
            audioContext.currentTime + duration
        );

    } catch (error) {
        console.log("Audio no disponible:", error);
    }
}


// ==============================
// MÚSICA DE FONDO
// ==============================

function startMusic() {

    if (!soundEnabled || musicOscillators.length > 0) {
        return;
    }

    const AudioContextClass =
        window.AudioContext ||
        window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContext) {
        audioContext = new AudioContextClass();
    }

    audioContext.resume();

    musicGain = audioContext.createGain();

    musicGain.gain.value = 0.025;

    musicGain.connect(audioContext.destination);

    const notes = [130.81, 164.81, 196, 164.81];

    notes.forEach((frequency, index) => {

        const oscillator = audioContext.createOscillator();

        oscillator.type = "triangle";

        oscillator.frequency.value = frequency;

        oscillator.detune.value = index * 3;

        oscillator.connect(musicGain);

        oscillator.start();

        musicOscillators.push(oscillator);
    });
}

function stopMusic() {

    musicOscillators.forEach(oscillator => {
        oscillator.stop();
    });

    musicOscillators = [];

    if (musicGain) {
        musicGain.disconnect();
        musicGain = null;
    }
}


// ==============================
// TABLERO
// ==============================

function createBoard() {

    return Array.from(
        { length: ROWS },
        () => Array(COLS).fill(0)
    );
}

function randomPiece() {

    const index = Math.floor(Math.random() * 7) + 1;

    return {
        matrix: pieces[index].map(row => [...row]),
        x: 3,
        y: 0
    };
}

function spawnPiece() {

    piece = nextPiece;

    piece.x = 3;
    piece.y = 0;

    nextPiece = randomPiece();

    if (collision()) {
        endGame(false);
    }
}


// ==============================
// DIBUJAR PIEZAS
// ==============================

function drawMatrix(
    matrix,
    offset,
    context = ctx,
    size = SIZE
) {

    matrix.forEach((row, y) => {

        row.forEach((value, x) => {

            if (value !== 0) {

                context.fillStyle = colors[value];

                context.shadowColor = colors[value];
                context.shadowBlur = 8;

                context.fillRect(
                    (x + offset.x) * size,
                    (y + offset.y) * size,
                    size - 2,
                    size - 2
                );

                context.shadowBlur = 0;

                context.strokeStyle = "#ffffff55";

                context.strokeRect(
                    (x + offset.x) * size,
                    (y + offset.y) * size,
                    size - 2,
                    size - 2
                );
            }
        });
    });
}

function drawGrid() {

    ctx.strokeStyle = "#ffffff10";

    for (let x = 0; x <= COLS; x++) {

        ctx.beginPath();

        ctx.moveTo(x * SIZE, 0);

        ctx.lineTo(x * SIZE, canvas.height);

        ctx.stroke();
    }

    for (let y = 0; y <= ROWS; y++) {

        ctx.beginPath();

        ctx.moveTo(0, y * SIZE);

        ctx.lineTo(canvas.width, y * SIZE);

        ctx.stroke();
    }
}

function drawNextPiece() {

    nextCtx.clearRect(
        0,
        0,
        nextCanvas.width,
        nextCanvas.height
    );

    if (!nextPiece) return;

    const matrix = nextPiece.matrix;

    const width = matrix[0].length;
    const height = matrix.length;

    drawMatrix(
        matrix,
        {
            x: (4 - width) / 2,
            y: (4 - height) / 2
        },
        nextCtx,
        25
    );
}

function draw() {

    ctx.fillStyle = "#080b16";

    ctx.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    drawGrid();

    if (board) {
        drawMatrix(board, { x: 0, y: 0 });
    }

    if (piece) {
        drawMatrix(piece.matrix, piece);
    }

    if (animationTimer > 0) {

        ctx.fillStyle = "#ffffff";

        flashRows.forEach(y => {

            ctx.fillRect(
                0,
                y * SIZE,
                canvas.width,
                SIZE
            );
        });
    }

    drawNextPiece();

    document.getElementById("score").textContent = score;
    document.getElementById("level").textContent = level;
    document.getElementById("lines").textContent = lines;
    document.getElementById("best").textContent = best;
}


// ==============================
// COLISIONES
// ==============================

function collision() {

    return piece.matrix.some((row, y) => {

        return row.some((value, x) => {

            if (value === 0) return false;

            const px = piece.x + x;
            const py = piece.y + y;

            return (
                px < 0 ||
                px >= COLS ||
                py >= ROWS ||
                (py >= 0 && board[py][px] !== 0)
            );
        });
    });
}


// ==============================
// UNIR PIEZAS
// ==============================

function merge() {

    piece.matrix.forEach((row, y) => {

        row.forEach((value, x) => {

            if (value !== 0) {

                board[piece.y + y][piece.x + x] = value;
            }
        });
    });
}


// ==============================
// ELIMINAR LÍNEAS
// ==============================

function clearLines() {

    let cleared = 0;

    flashRows = [];

    for (let y = ROWS - 1; y >= 0; y--) {

        if (board[y].every(value => value !== 0)) {

            flashRows.push(y);

            board.splice(y, 1);

            board.unshift(Array(COLS).fill(0));

            cleared++;

            y++;
        }
    }

    if (cleared > 0) {

        animationTimer = 150;

        const points = [0, 100, 300, 500, 800];

        score += points[cleared] * level;

        lines += cleared;

        level = Math.floor(lines / 5) + 1;

        playSound(700, 0.2);

        updateBest();

        if (lines >= WIN_LINES) {
            endGame(true);
        }
    }
}


// ==============================
// ROTACIÓN
// ==============================

function rotate() {

    const previous = piece.matrix;

    const rotated = previous[0].map((_, i) => {

        return previous.map(row => row[i]).reverse();

    });

    piece.matrix = rotated;

    if (collision()) {

        piece.matrix = previous;

    } else {

        playSound(500, 0.05);
    }
}


// ==============================
// MOVIMIENTO
// ==============================

function move(direction) {

    piece.x += direction;

    if (collision()) {

        piece.x -= direction;

    } else {

        playSound(250, 0.04);
    }
}

function drop() {

    piece.y++;

    if (collision()) {

        piece.y--;

        merge();

        clearLines();

        if (!gameOver) {
            spawnPiece();
        }
    }

    dropCounter = 0;
}

function hardDrop() {

    while (true) {

        piece.y++;

        if (collision()) {

            piece.y--;

            break;
        }
    }

    playSound(180, 0.1);

    drop();
}


// ==============================
// RÉCORD MÁXIMO
// ==============================

function updateBest() {

    if (score > best) {

        best = score;

        localStorage.setItem(
            "tetrisBest",
            best
        );
    }
}


// ==============================
// TABLA TOP 5
// ==============================

function getLeaderboard() {

    return JSON.parse(
        localStorage.getItem("tetrisLeaderboard") || "[]"
    );
}

function saveLeaderboard() {

    const leaderboard = getLeaderboard();

    leaderboard.push({
        score: score,
        date: new Date().toLocaleDateString("es-MX")
    });

    leaderboard.sort((a, b) => b.score - a.score);

    const topFive = leaderboard.slice(0, 5);

    localStorage.setItem(
        "tetrisLeaderboard",
        JSON.stringify(topFive)
    );

    renderLeaderboard();
}

function renderLeaderboard() {

    const leaderboard = getLeaderboard();

    const list = document.getElementById("leaderboard");

    list.innerHTML = "";

    if (leaderboard.length === 0) {

        list.innerHTML = "<li>Sin puntuaciones</li>";

        return;
    }

    leaderboard.forEach((record, index) => {

        const item = document.createElement("li");

        item.textContent =
            `${index + 1}. ${record.score} pts`;

        list.appendChild(item);
    });
}


// ==============================
// MENÚ
// ==============================

function showOverlay(
    title,
    message,
    showStart = true
) {

    document.getElementById("overlay-title").textContent =
        title;

    document.getElementById("overlay-message").textContent =
        message;

    document.getElementById("startBtn").style.display =
        showStart ? "block" : "none";

    document.getElementById("overlay").classList.remove(
        "hidden"
    );
}

function hideOverlay() {

    document.getElementById("overlay").classList.add(
        "hidden"
    );
}


// ==============================
// INICIAR PARTIDA
// ==============================

function startGame() {

    if (gameOver || !started) {

        resetGame();

    } else if (paused) {

        paused = false;

        hideOverlay();
    }

    document.getElementById("pauseBtn").textContent =
        "PAUSAR";

    playSound(600, 0.1);
}


// ==============================
// PAUSA
// ==============================

function togglePause() {

    if (!started || gameOver) return;

    paused = !paused;

    if (paused) {

        showOverlay(
            "PAUSA",
            "Juego detenido",
            true
        );

        document.getElementById("startBtn").textContent =
            "CONTINUAR";

    } else {

        hideOverlay();
    }

    document.getElementById("pauseBtn").textContent =
        paused ? "CONTINUAR" : "PAUSAR";
}


// ==============================
// FINAL DE PARTIDA
// ==============================

function endGame(won = false) {

    gameOver = true;

    updateBest();

    saveLeaderboard();

    showOverlay(
        won ? "¡VICTORIA!" : "GAME OVER",
        won
            ? "¡Has completado 40 líneas!"
            : "Tu puntuación fue: " + score,
        true
    );

    document.getElementById("startBtn").textContent =
        "JUGAR DE NUEVO";

    playSound(won ? 900 : 120, 0.5);
}


// ==============================
// REINICIAR
// ==============================

function resetGame() {

    difficulty =
        document.getElementById("difficulty").value;

    board = createBoard();

    score = 0;
    level = 1;
    lines = 0;

    dropCounter = 0;
    lastTime = 0;

    gameOver = false;
    paused = false;
    started = true;

    animationTimer = 0;
    flashRows = [];

    nextPiece = randomPiece();

    spawnPiece();

    hideOverlay();

    document.getElementById("startBtn").textContent =
        "JUGAR";

    document.getElementById("pauseBtn").textContent =
        "PAUSAR";

    draw();

    playSound(500, 0.1);
}


// ==============================
// MENÚ PRINCIPAL
// ==============================

function returnToMenu() {

    started = false;
    paused = false;
    gameOver = false;

    document.getElementById("pauseBtn").textContent =
        "PAUSAR";

    document.getElementById("startBtn").textContent =
        "JUGAR";

    showOverlay(
        "TETRIS 4.0",
        "¡Prepárate para jugar!",
        true
    );
}


// ==============================
// ACTUALIZACIÓN DEL JUEGO
// ==============================

function update(time = 0) {

    const delta = Math.min(time - lastTime, 100);

    lastTime = time;

    if (started && !paused && !gameOver) {

        if (animationTimer > 0) {

            animationTimer -= delta;

            if (animationTimer <= 0) {
                flashRows = [];
            }
        }

        dropCounter += delta;

        const baseSpeed = difficultySettings[difficulty];

        const speed = Math.max(
            80,
            baseSpeed - (level - 1) * 50
        );

        if (dropCounter > speed) {
            drop();
        }
    }

    draw();

    requestAnimationFrame(update);
}


// ==============================
// CONTROLES DE TECLADO
// ==============================

document.addEventListener("keydown", event => {

    if (
        event.code === "Space" ||
        event.key.startsWith("Arrow")
    ) {
        event.preventDefault();
    }

    if (event.key.toLowerCase() === "p") {

        togglePause();

        return;
    }

    if (!started || paused || gameOver) return;

    if (event.key === "ArrowLeft") {
        move(-1);
    }

    if (event.key === "ArrowRight") {
        move(1);
    }

    if (event.key === "ArrowDown") {
        drop();
    }

    if (event.key === "ArrowUp") {
        rotate();
    }

    if (event.code === "Space") {
        hardDrop();
    }

    draw();
});


// ==============================
// CONTROLES MÓVILES
// ==============================

function mobileAction(action) {

    if (!started || paused || gameOver) return;

    if (action === "left") {
        move(-1);
    }

    if (action === "right") {
        move(1);
    }

    if (action === "rotate") {
        rotate();
    }

    if (action === "down") {
        drop();
    }

    if (action === "hardDrop") {
        hardDrop();
    }

    draw();
}

document.getElementById("leftBtn").addEventListener(
    "click",
    () => mobileAction("left")
);

document.getElementById("rightBtn").addEventListener(
    "click",
    () => mobileAction("right")
);

document.getElementById("rotateBtn").addEventListener(
    "click",
    () => mobileAction("rotate")
);

document.getElementById("downBtn").addEventListener(
    "click",
    () => mobileAction("down")
);

document.getElementById("hardDropBtn").addEventListener(
    "click",
    () => mobileAction("hardDrop")
);


// ==============================
// BOTONES DEL JUEGO
// ==============================

document.getElementById("startBtn").addEventListener(
    "click",
    startGame
);

document.getElementById("pauseBtn").addEventListener(
    "click",
    togglePause
);

document.getElementById("restartBtn").addEventListener(
    "click",
    resetGame
);

document.getElementById("menuBtn").addEventListener(
    "click",
    returnToMenu
);


// ==============================
// ACTIVAR Y DESACTIVAR SONIDO
// ==============================

document.getElementById("soundBtn").addEventListener(
    "click",
    event => {

        soundEnabled = !soundEnabled;

        event.target.textContent =
            soundEnabled ? "SONIDO: ON" : "SONIDO: OFF";

        if (!soundEnabled) {

            stopMusic();

            document.getElementById("musicBtn").textContent =
                "MÚSICA: OFF";

        } else {

            playSound(500, 0.1);
        }
    }
);


// ==============================
// BOTÓN DE MÚSICA
// ==============================

document.getElementById("musicBtn").addEventListener(
    "click",
    event => {

        if (musicOscillators.length > 0) {

            stopMusic();

            event.target.textContent = "MÚSICA: OFF";

        } else {

            startMusic();

            event.target.textContent = "MÚSICA: ON";
        }
    }
);


// ==============================
// INICIO DEL PROGRAMA
// ==============================

board = createBoard();

nextPiece = randomPiece();

piece = randomPiece();

renderLeaderboard();

showOverlay(
    "TETRIS 4.0",
    "¡Prepárate para jugar!",
    true
);

requestAnimationFrame(update);
