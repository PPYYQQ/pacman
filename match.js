document.addEventListener("DOMContentLoaded", () => {
    // DOM 元素 (保留需要的)
    const rulesModal = document.getElementById("rules-modal");
    const knowRulesButton = document.getElementById("know-rules");
    const closeRulesButton = document.getElementById("close-rules");
    const rulesLink = document.getElementById("rules-link");
    const gameContainer = document.getElementById("game-container");
    const matchButton = document.getElementById("matchButton");
    const loadingSpinnerContainer = document.getElementById("loading-spinner-container");
    
    // 游戏参数（这部分逻辑与显示无关，保持不变）
    const totalRounds = 10;
    const piecesPerImage = 50;
    const playerPiecesRatio = 0.5;
    const computerPiecesRatio = 0.5;
    const roundTimeLimit = 300;
    const computerSpeed = 1500;
    const computerCompletion = 0.7;
    const bonusThreshold = 20;

    let currentRound = 1;
    let totalScore = 0;
    let roundScore = 0;
    let timeLeft = roundTimeLimit;
    let timerInterval;

    // --- 【核心修改点】 开始 ---
    // 1. 页面加载时不再显示弹窗，而是直接显示游戏主界面
    gameContainer.style.display = "block";
    matchButton.style.display = "block";

    // 2. 保留“点击关闭按钮”的功能
    closeRulesButton.addEventListener("click", () => {
        rulesModal.style.display = "none";
    });

    // 3. 保留“点击导航栏规则”的功能，但不再显示“我已了解”按钮
    rulesLink.addEventListener("click", (e) => {
        e.preventDefault();
        rulesModal.style.display = "block";
        if (knowRulesButton) {
            knowRulesButton.style.display = "none";
        }
    });

    // 4. “我已了解”按钮的逻辑被简化，因为它不再是必须的流程
    // （这部分可以删除，但为保险起见，保留一个简单的关闭功能）
    knowRulesButton.addEventListener("click", () => {
        rulesModal.style.display = "none";
    });
    // --- 【核心修改点】 结束 ---


    // 点击“开始匹配队友”按钮后出现匹配进度条 (这部分逻辑不变)
    matchButton.addEventListener("click", () => {
        matchButton.style.display = "none";
        loadingSpinnerContainer.style.display = "block";
    
        const randomMatchTime = Math.random() * 5000 + 5000;
    
        console.log(`模拟匹配中... 将在 ${Math.round(randomMatchTime / 1000)} 秒后完成。`);

        setTimeout(() => {
            loadingSpinnerContainer.style.display = "none";
            document.getElementById("match-success").style.display = "block";
    
            setTimeout(() => {
                document.getElementById("match-success").style.display = "none";
                window.location.href = 'game.html';
            }, 2000);
        }, randomMatchTime);
    });

    // 初始化游戏（这部分逻辑与显示无关，保持不变）
    function initGame() {}
    function startRound() {}
    function updateTimer(timeLeft) {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;
        timerDisplay.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }
    function endRound() {}
    function simulateComputerBehavior() {}
    function checkCompletion() {}
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }
    
    initGame();
});

// 【删除】不再需要 jQUERY.js 中的 deadline 动画相关代码
// $(document).ready(function(){ ... });