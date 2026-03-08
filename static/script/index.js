// 【新增功能】监听 Ctrl+S 快捷键以随时导出数据
window.addEventListener('keydown', function (e) {
    // 检查是否同时按下了 Ctrl 键和 'S' 键
    if (e.ctrlKey && e.key.toLowerCase() === 's') {
        // 1. 阻止浏览器的默认保存页面行为
        e.preventDefault();

        console.log("快捷键 Ctrl+S 按下，尝试导出数据...");

        // 2. 检查 exportDataToExcel 函数是否存在，并调用它
        if (typeof exportDataToExcel === 'function') {
            try {
                exportDataToExcel();

                // 3. 显示保存成功的提示信息
                const notification = document.getElementById('save-notification');
                if (notification) {
                    notification.style.display = 'block';
                    // 使用 setTimeout 触发 CSS 过渡
                    setTimeout(() => {
                        notification.style.opacity = '1';
                    }, 10);

                    // 3秒后自动隐藏提示
                    setTimeout(() => {
                        notification.style.opacity = '0';
                        // 在过渡结束后再彻底隐藏
                        setTimeout(() => {
                            notification.style.display = 'none';
                        }, 500); // 这里的 500ms 对应 CSS 的 transition 时间
                    }, 3000);
                }
            } catch (error) {
                console.error("通过快捷键导出数据时发生错误:", error);
                alert("导出数据时发生错误，请查看控制台！");
            }
        } else {
            console.warn("未找到 exportDataToExcel 函数，无法通过快捷键导出。");
            alert("导出功能尚未准备就绪！");
        }
    }
});



window.addEventListener('keydown', function (e) {
    // 检查按下的键是否是方向键或空格键
    if (
        e.keyCode === 37 || // Left Arrow
        e.keyCode === 38 || // Up Arrow
        e.keyCode === 39 || // Right Arrow
        e.keyCode === 40 || // Down Arrow
        e.keyCode === 32    // Space bar (可选，如果你也想阻止空格滚动)
    ) {
        // 阻止这些键的默认行为 (如页面滚动)
        e.preventDefault();
    }
}, { passive: false }); // passive: false 很重要，允许 preventDefault

document.addEventListener('DOMContentLoaded', (event) => {
    // ==========================================

    const styleSheet = document.createElement("style");

    document.head.appendChild(styleSheet);
    let game;
    let currentRoundSummaryData;
    let participantSpeedSequence;
    let sliderInteracted = false;
    let gameId = 0; // 【修改】将 gameId 提升到此作用域，并提供默认值
    // ★★★【新增变量】存储计算出的玩家基线速度 ★★★
    let calculatedPlayerSpeed = 1.0; // 默认值，防止第1轮计算失败
    let ruleCondition = 1; // 默认为 1
    let _COIGIG;

    // --- 【修改 1】读取 gameId 并计算实验条件 (改为模3分配：1, 2, 3 循环) ---
    try {
        const userInfoString = localStorage.getItem('participantInfo');
        if (userInfoString) {
            const participantInfo = JSON.parse(userInfoString);
            const gId = parseInt(participantInfo.game_id, 10);
            
            if (!isNaN(gId)) {
                gameId = gId; 
                
                // ★★★ 核心修改：模 3 运算 (排除控制组) ★★★
                // ID 1, 4, 7... -> 组 1 (前期摆烂)
                // ID 2, 5, 8... -> 组 2 (中期摆烂)
                // ID 3, 6, 9... -> 组 3 (后期摆烂)
                ruleCondition = ((gId - 1) % 3) + 1;
                
                let conditionName = "未知";
                if (ruleCondition === 1) conditionName = "前期摆烂组(R2-4)";
                if (ruleCondition === 2) conditionName = "中期摆烂组(R5-7)";
                if (ruleCondition === 3) conditionName = "后期摆烂组(R8-10)";

                console.log(`Game ID: ${gId}, 分配组别: ${ruleCondition} - ${conditionName}`);

                // 记录到日志
                if (typeof logGameEvent === 'function') {
                    logGameEvent('ConditionAssigned', { gameId: gId, condition: ruleCondition, label: conditionName });
                }
            }
        }
    } catch (e) {
        console.error("计算规则条件出错，使用默认值 1", e);
        ruleCondition = 1; 
    }
    // --- 【修改结束】 ---

    try {
        const userInfoString = localStorage.getItem('participantInfo');
        if (userInfoString) {
            const participantInfo = JSON.parse(userInfoString);
            const gId = parseInt(participantInfo.game_id, 10);
            if (!isNaN(gId)) {
                // 如果 gId 是数字，进行分配
                gameId = gId; // 更新 gameId
                ruleCondition = 1;
                console.log(`Game ID: ${gId}, 分配到的规则条件: ${ruleCondition}`);
            }
        }
    } catch (e) {
        console.error("计算规则条件出错，使用默认值 1", e);
    }

    // 【新增】加载弹窗元素声明
    let loadingModal, loadingText, loadingSubText;

    // ★★★【修复代码 1】在此处添加全局声明 ★★★
    let ruleTutorialStageIndex = -1;
    let coopIntroStageIndex = -1; // <--- 【新增】用于存储合作介绍页面的索引

    // --- 【核心修改点】: 更新问卷题目数据 ---
    // ==========================================
    // 【修改】 轮次问卷数据定义 (拆分版)
    // ==========================================

    // ==========================================
    // 【修改】 轮次问卷数据定义 (简化版：仅含感知/体验)
    // ==========================================

    // 直接定义轮次问卷题目列表 (第4、7、10轮结束后显示)
    const roundQuestions = [
        {
            id: 'extra_speed_abs',
            text: '在刚才进行的三轮游戏中，您认为队友的移动速度如何？',
            labels: { min: '非常慢', mid: '一般', max: '非常快' }
        },
        {
            id: 'extra_speed_rel',
            text: '与您自己的速度相比，您认为队友的移动速度如何？',
            labels: { min: '比我慢很多', mid: '和我差不多', max: '比我快很多' }
        },
        {
            id: 'extra_experience_fun',
            text: '在刚才进行的三轮游戏中，您的体验如何？',
            labels: { min: '一点都不有趣', mid: '一般', max: '非常有趣' }
        }
    ];

    // 修改生成函数：直接返回上面的数组，不再需要洗牌或拼接
    function generateRoundSurveyList() {
        // 返回深拷贝，防止后续逻辑污染原数据
        return JSON.parse(JSON.stringify(roundQuestions));
    }
    // ... (在 const roundQuestions = [...] 之后添加) ...

    // ==========================================
    // 【修改】 实验后总问卷数据定义 (Part B)
    // ==========================================

    // ==========================================
    // 【修改】 实验后总问卷数据定义 (扩充版：包含回顾性体验)
    // ==========================================

    const postGameRawQuestions = [
        // ============ 新移入的部分 (原轮次问卷题目) ============

        // --- 1. 分配公平感 (回顾) ---
        { section: 'dist_fair', id: 'dist_fair_effort', text: '我的收益将体现我刚才在任务中的努力程度。', scale: 7 },
        { section: 'dist_fair', id: 'dist_fair_workload', text: '我的收益与我实际完成的工作量是相称的。', scale: 7 },
        { section: 'dist_fair', id: 'dist_fair_contribution', text: '我的收益将反映我对团队整体成绩的贡献。', scale: 7 },
        { section: 'dist_fair', id: 'dist_fair_reasonable', text: '考虑到我的表现，我认为收益将会是合理的。', scale: 7 },
        // ★★★【新增】注意力检测题 1：混入分配公平板块 ★★★
        {
            section: 'dist_fair',
            id: 'attn_check_disagree',
            text: '本题请直接选择“非常不同意”。',
            scale: 7
        },

        // --- 2. 帮助动机 (愉悦/压力/工具性 混排) ---
        // 愉悦
        { section: 'motivation', id: 'mot_pleasure_joy', text: '支持/帮助他人让我感到非常快乐。', scale: 7 },
        { section: 'motivation', id: 'mot_pleasure_not_happy', text: '当我做出无私行为时，我并没有感到特别快乐。', isReverse: true, scale: 7 },
        { section: 'motivation', id: 'mot_pleasure_feel_good', text: '当我能够帮助他人时，事后我总会感觉很好。', scale: 7 },
        { section: 'motivation', id: 'mot_pleasure_no_improve', text: '帮助那些处境不佳的人并不会改善我的心情。', isReverse: true, scale: 7 },
        // 压力
        { section: 'motivation', id: 'mot_pressure_no_obligation', text: '我并不觉得有义务去对他人做出无私的行为。', isReverse: true, scale: 7 },
        { section: 'motivation', id: 'mot_pressure_responsibility', text: '我觉得自己有责任/义务去支持他人。', scale: 7 },
        { section: 'motivation', id: 'mot_pressure_not_duty', text: '我并不认为做出无私行为是我的责任。', isReverse: true, scale: 7 },
        { section: 'motivation', id: 'mot_pressure_strong_duty', text: '只要在力所能及的情况下，我都感到有一种强烈的责任去帮助他人。', scale: 7 },
        // 工具性
        { section: 'motivation', id: 'mot_inst_value', text: '我相信刚才选择帮助他人，对提高我的分数是有价值的。', scale: 7 },
        { section: 'motivation', id: 'mot_inst_useful', text: '我认为刚才的帮助行为，对于增加我的最终得分是有用的。', scale: 7 },
        { section: 'motivation', id: 'mot_inst_maximize', text: '我认为刚才选择帮助很重要，主要是因为它能让我的收益最大化。', scale: 7 },
        { section: 'motivation', id: 'mot_inst_again', text: '我愿意再次选择帮助，因为这对我的得分有价值。', scale: 7 },
        { section: 'motivation', id: 'mot_inst_assist', text: '我认为做出帮助的选择，能够协助我获得更好的成绩。', scale: 7 },
        { section: 'motivation', id: 'mot_inst_benefit', text: '我相信刚才的帮助行为，对我个人的得分收益是有益的。', scale: 7 },
        { section: 'motivation', id: 'mot_inst_step', text: '考虑到分数的获取，我认为刚才的帮助行为是重要的一步。', scale: 7 },

        // ============ 原有的总问卷部分 ============

        // --- 3. 制度公平 ---
        { section: 'proc_fair', id: 'proc_voice', text: '在本实验中，我有机会表达对分数的看法。', scale: 7 },
        { section: 'proc_fair', id: 'proc_control', text: '我觉得我能掌控自己的得分。', scale: 7 },
        { section: 'proc_fair', id: 'proc_consistent', text: '我认为计分规则对所有轮次/所有人都是一致的。', scale: 7 },
        {
            section: 'proc_fair',
            id: 'attn_check_agree',
            text: '本题请直接选择“非常同意”。',
            scale: 7
        },
        { section: 'proc_fair', id: 'proc_bias', text: '我认为计分规则没有偏袒任何人。', scale: 7 },
        { section: 'proc_fair', id: 'proc_accurate', text: '计分系统准确记录了我的表现。', scale: 7 },
        { section: 'proc_fair', id: 'proc_appeal', text: '如果分数算错了，我有机会申诉。', scale: 7 },
        { section: 'proc_fair', id: 'proc_moral', text: '我认为这种计分方式符合道德标准。', scale: 7 },

        // --- 4. 助人行为 (自我报告) ---
        { section: 'helping', id: 'help_auto', text: '即使搭档没有直接请求，我也会协助他/她处理困难的任务。', scale: 7 },
        { section: 'helping', id: 'help_behind', text: '当搭档的工作进度落后时，我会给予帮助。', scale: 7 },
        { section: 'helping', id: 'help_effort', text: '我会特意（不遗余力地）帮助搭档解决困难。', scale: 7 },
        { section: 'helping', id: 'help_extra', text: '当工作要求变得繁重时，我会主动承担额外的责任来帮助搭档。', scale: 7 },

        //8. 额外问题 (意愿) ---
        {
            section: 'extra_post',
            id: 'post_partner_quality', // 我把ID稍微改了一下以匹配题意，原ID也可以用
            text: '总的来说，您觉得您的队友如何？',
            scale: 7,
            // ★★★ 在这里自定义量表两端的文字 ★★★
            labels: { min: '非常差', mid: '一般', max: '非常好' }
        },
        {
            section: 'extra_post',
            id: 'post_partner_reuse',
            text: '接下来，如果需要再一次完成的相同任务，您有多大的意愿与刚才的搭档继续合作？',
            scale: 7,
            // ★★★ 在这里自定义量表两端的文字 ★★★
            labels: { min: '极不愿意', mid: '中立', max: '极愿意' }
        },

        // --- 5. 合作人格 (5点) ---
        { section: 'coop_pers', id: 'coop_listen', text: '在与同事（同学）一起学习的时候，我愿意多听取他人的意见，即使这些意见我并不赞同。', scale: 5 },
        { section: 'coop_pers', id: 'coop_integrate', text: '在与他人共同完成任务时，我能够整合他人的意见。', scale: 5 },
        { section: 'coop_pers', id: 'coop_benefit', text: '工作中，我通常会考虑双方利益。', scale: 5 },
        { section: 'coop_pers', id: 'coop_multi', text: '在处理事情时，我一般都能够考虑多方的意见。', scale: 5 },
        { section: 'coop_pers', id: 'coop_stand', text: '在生活中，我通常能够站在他人的立场上考虑他人的利益。', scale: 5 },
        { section: 'coop_pers', id: 'coop_partner', text: '我相信好的伙伴能使你战胜一切对手。', scale: 5 },
        { section: 'coop_pers', id: 'coop_rely', text: '一个人要想取得好成绩，必然依靠他人的帮助。', scale: 5 },
        { section: 'coop_pers', id: 'coop_finish', text: '任何工作的开展与完成都离不开他人的帮助与合作。', scale: 5 },
        { section: 'coop_pers', id: 'coop_must', text: '为了成功，一个人必须与他人合作。', scale: 5 },
        { section: 'coop_pers', id: 'coop_happy', text: '与大家一起工作让我很愉快。', scale: 5 },
        { section: 'coop_pers', id: 'coop_like', text: '在工作中，我喜欢与他人协同工作。', scale: 5 },
        { section: 'coop_pers', id: 'coop_success', text: '我喜欢与他人一起共事获得共同的成功。', scale: 5 },
        { section: 'coop_pers', id: 'coop_better', text: '我相信在工作（学习）中合作比竞争更有助于提高成绩。', scale: 5 },

        // --- 6. 宜人性 (6点) ---
        { section: 'agreeableness', id: 'agree_kind', text: '我觉得大部分人基本上是心怀善意的。', scale: 6 },
        { section: 'agreeableness', id: 'agree_unfair', text: '我不太关心别人是否受到不公正的待遇。', isReverse: true, scale: 6 },
        { section: 'agreeableness', id: 'agree_pain', text: '我时常觉得别人的痛苦与我无关。', isReverse: true, scale: 6 },
        { section: 'agreeableness', id: 'agree_worry', text: '我是那种只照顾好自己，不替别人担忧的人。', isReverse: true, scale: 6 },
        { section: 'agreeableness', id: 'agree_trust', text: '虽然社会上有些骗子，但我觉得大部分人还是可信的。', scale: 6 },
        { section: 'agreeableness', id: 'agree_sad', text: '当别人向我诉说不幸时，我常感到难过。', scale: 6 },
        { section: 'agreeableness', id: 'agree_human', text: '尽管人类社会存在着一些阴暗的东西，我仍然相信人性总的来说是善良的。', scale: 6 },
        { section: 'agreeableness', id: 'agree_pity', text: '我常为那些遭遇不幸的人感到难过。', scale: 6 }
    ];

    // 2. 辅助函数：数组洗牌 (Fisher-Yates Shuffle)
    function shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    // 3. 生成最终问卷列表的函数 (修改版：板块间随机)
    function generatePostGameSurveyList(condition) {
        // A. 准备动态文本
        let ruleText = "平均"; // 默认


        // B. 定义需要随机排序的板块 
        // ★★★ 修改：加入了 'dist_fair' 和 'motivation' ★★★
        const targetSections = [
            'dist_fair',   // 分配公平
            'motivation',  // 帮助动机
            'proc_fair',   // 制度公平
            'helping',     // 助人行为
            'extra_post'   // 意愿
        ];

        shuffleArray(targetSections);

        // 控制变量和人格特质通常固定在后面
        const fixedSections = ['coop_pers', 'agreeableness'];

        let finalSurveyList = [];

        // D. 按照洗牌后的板块顺序，依次抓取题目
        targetSections.forEach(sectionName => {
            // 1. 提取属于当前板块的所有题目
            let sectionQuestions = postGameRawQuestions.filter(q => q.section === sectionName);

            // 2. 深拷贝 (防止修改原数据)
            sectionQuestions = JSON.parse(JSON.stringify(sectionQuestions));

            // 3. 处理动态文本
            sectionQuestions.forEach(q => {
                if (q.isDynamic) {
                    q.text = q.text.replace('【DYNAMIC_TEXT】', ruleText);
                }
            });

            // 4. 【可选】板块内部的题目顺序是否需要打乱？
            // 通常为了避免顺序效应，板块内部也是建议打乱的。
            // 如果您希望板块内部题目顺序固定，请注释掉下面这行 shuffleArray。
            shuffleArray(sectionQuestions);

            // 5. 将处理好的这一板块题目加入最终列表
            finalSurveyList.push(...sectionQuestions);
        });
        fixedSections.forEach(sectionName => {
            // 提取题目
            const sectionQuestions = postGameRawQuestions.filter(q => q.section === sectionName);
            // 直接加入最终列表 (通常人格问卷内部顺序是固定的，如果也想打乱，可以在这里加 shuffleArray)
            finalSurveyList.push(...sectionQuestions);
        });
        // ============================================================



        // E. 最后固定添加“控制变量”板块 (固定在最后)
        const controlQuestions = postGameRawQuestions.filter(q => q.section === 'control');
        // 控制变量内部通常不需要打乱(或保持量表原序)，直接添加
        finalSurveyList.push(...controlQuestions);

        return finalSurveyList;
    }

    // 全局变量：当前正在使用的问卷列表
    let activeQuestionList = [];
    // 全局变量：标记是否是实验后总问卷
    let isPostGameSurvey = false;


    let currentQuestionIndex = 0;
    // ★★★【新增】全局变量：记录注意力检测结果 ★★★
    let attentionCheckResult = {
        failedCount: 0,      // 答错了几题
        details: []          // 具体的错误记录
    };

    // 全局的 DOM 元素变量
    let questionnaireModal, questionnaireTitle, questionText, labelMin, labelMid, labelMax, submitButton, sliderValueDisplay, sliderValueContainer;

    // 获取所有需要的元素
    const closeRulesButton = document.getElementById("close-rules");
    const knowRulesButton = document.getElementById("know-rules");
    const rulesLink = document.getElementById("rules-link");
    const waitbutton = document.getElementById('waitBtn');
    const helpbutton = document.getElementById('helpBtn');
    const rulesModal = document.getElementById("rules-modal");
    // 【新增】获取主标题元素
    const mainGameTitle = document.getElementById('mainGameTitle');

    // 【新增】获取 canvas 元素并隐藏鼠标
    const canvas = document.getElementById('canvas');
    if (canvas) {
        canvas.style.cursor = 'none';
    }



    questionnaireModal = document.getElementById('questionnaireModal');
    questionnaireTitle = document.getElementById('questionnaireTitle');
    questionText = document.getElementById('questionText');

    labelMin = document.getElementById('labelMin');
    labelMid = document.getElementById('labelMid');
    labelMax = document.getElementById('labelMax');
    submitButton = document.getElementById('submitQuestionnaire');
    sliderValueDisplay = document.getElementById('sliderValueDisplay');
    sliderValueContainer = document.querySelector('.slider-value-container');

    // 【新增】获取加载弹窗元素
    loadingModal = document.getElementById('loadingModal');
    loadingText = document.getElementById('loadingText');
    loadingSubText = document.getElementById('loadingSubText');



    // 【修改函数】显示加载动画并带有3-2-1倒计时
    // 【修改函数】显示加载动画
    // 【修改函数】显示加载动画并带有3-2-1倒计时
    function showLoadingScreen() {
        const nextStageIndex = currentRoundSummaryData.nextStageIndexToGoTo;

        // --- 1. 特殊跳转：去规则教学页 (Round 1 -> Rules) ---
        if (nextStageIndex === ruleTutorialStageIndex) {
            loadingText.textContent = '加载中...';
            loadingSubText.textContent = '正在载入第二阶段说明...';
            loadingSubText.style.fontSize = '16px';
            loadingSubText.style.color = '#aaa';
            loadingSubText.style.fontWeight = 'normal';
            loadingModal.style.display = 'block';

            // 仅显示 2 秒文字，然后直接跳转
            setTimeout(() => {
                loadingModal.style.display = 'none';
                game.setStage(nextStageIndex);
                if (typeof logGameEvent === 'function') {
                    logGameEvent('TransitionToRulePage');
                }
            }, 2000);
            return;
        }

        // --- 2. 特殊跳转：去合作告知页 (Round 0 -> Co-op Intro) ---
        // 如果您添加了上一条建议中的 coopIntroStageIndex，这里会生效
        if (typeof coopIntroStageIndex !== 'undefined' && nextStageIndex === coopIntroStageIndex) {
            loadingText.textContent = '额外奖励结算中...';
            loadingSubText.textContent = '即将进入下一阶段';
            loadingModal.style.display = 'block';

            setTimeout(() => {
                loadingModal.style.display = 'none';
                game.setStage(nextStageIndex);
            }, 2000);
            return;
        }

        // --- 3. 特殊跳转：最后一轮结束 (去总分报告页) ---
        if (currentRoundSummaryData.isLastGameRound) {
            loadingText.textContent = '游戏数据处理中...';
            loadingSubText.textContent = '请稍候，即将显示最终结果。';
            loadingSubText.style.fontSize = '16px';
            loadingModal.style.display = 'block';

            setTimeout(() => {
                loadingModal.style.display = 'none';
                game.setStage(nextStageIndex);
            }, 2000);
            return;
        }

        // --- 4. 普通关卡跳转 (Demo -> Round 0, Intro -> Round 1, etc.) ---
        // 这里需要精确区分是哪一轮

        // Stage 2 = Round 0 (额外奖励轮)
        if (nextStageIndex === 2) {
            loadingText.textContent = '额外奖励轮次加载中...';
            loadingSubText.textContent = '个人挑战即将开始';
        }
        // Stage 3 = Round 1 (第一轮正式)
        else if (nextStageIndex === 3) {
            loadingText.textContent = '第一轮游戏加载中...';
            loadingSubText.textContent = '正式合作即将开始';
        }
        // Stage 4+ = Round 2+ (后续轮次)
        else {
            // 计算当前是第几轮 (Stage Index - 2)
            // 例如: Stage 4 是 Round 2
            const rNum = nextStageIndex - 2;
            loadingText.textContent = `第 ${rNum} 轮游戏加载中...`;
            loadingSubText.textContent = '请稍候...';
        }

        // --- 通用显示逻辑 (倒计时) ---
        loadingSubText.style.fontSize = '16px';
        loadingSubText.style.color = '#aaa';
        loadingModal.style.display = 'block';

        if (typeof logGameEvent === 'function') {
            logGameEvent('LoadingScreenStart', { nextStageIndex: nextStageIndex });
        }

        // 延迟 1.5 秒后，开始 3-2-1 倒计时
        setTimeout(() => {
            loadingText.textContent = '准备开始';

            let count = 3;
            loadingSubText.textContent = count;
            loadingSubText.style.fontSize = '60px'; // 放大字体
            loadingSubText.style.color = '#FFE600'; // 吃豆人黄色
            loadingSubText.style.fontWeight = 'bold';

            const countdownTimer = setInterval(() => {
                count--;
                if (count > 0) {
                    loadingSubText.textContent = count;
                } else {
                    // 倒计时结束
                    clearInterval(countdownTimer);
                    loadingModal.style.display = 'none';

                    // 恢复样式以便下次使用
                    loadingSubText.style.fontSize = '16px';
                    loadingSubText.style.color = '#aaa';
                    loadingSubText.style.fontWeight = 'normal';

                    // 进入下一轮
                    game.setStage(nextStageIndex);

                    if (typeof logGameEvent === 'function') {
                        logGameEvent('LoadingScreenEnd');
                    }
                }
            }, 1000);

        }, 1500);
    }


    // =================================================================
    // --- 【最终修复 & 诊断版本】forceEndGame 函数 (V3) ---
    // =================================================================
    function forceEndGame() {
        // 1. 检查游戏核心对象
        if (!game || typeof game.stop !== 'function' || typeof game.start !== 'function' || typeof game.setStage !== 'function') {
            console.error("游戏对象不完整，无法强制结束。");
            return;
        }

        // 2. 立即停止游戏的主循环，冻结画面
        try {
            game.stop();
        } catch (e) {
            console.warn("调用 game.stop() 时出现了一个小问题，但我们会继续尝试结束游戏:", e);
        }

        // 3. 检查是否已在结束流程中
        const currentStage = game.getStages()[game.currentStageIndex];
        if (currentStage && currentStage.index >= _COIGIG.length + 2) {
            console.log("已处于结束流程中，无需强制结束。");
            try { game.start(); } catch (e) { } // 尝试恢复游戏循环
            return;
        }

        // 4. 记录事件
        if (typeof logGameEvent === 'function') {
            logGameEvent('GameForceEnded', { round: window.currentGameRound || 0 });
        }

        // 5. 显示过渡提示画面
        loadingText.textContent = '正在结束游戏...';
        loadingSubText.textContent = '即将进入结束流程。';
        loadingModal.style.display = 'block';

        // 6. 延迟后执行场景切换
        setTimeout(() => {
            loadingModal.style.display = 'none';

            try {
                // ★★★ 核心修复：先设置舞台，再重启游戏 ★★★
                // 步骤 a: 告诉游戏引擎下一个要加载的舞台是哪个。
                // 这是一个内部状态的改变，通常在停止时也可以安全执行。
                game.setStage(_COIGIG.length + 2);

                // 步骤 b: 重新启动游戏的主循环。
                // 新启动的循环会直接加载并运行我们在上一步设置的新舞台。
                game.start();

            } catch (error) {
                // ★★★ 关键的错误诊断 ★★★
                // 如果上述步骤失败，下面的代码会执行

                // 1. 在控制台打印详细的错误对象，这是最重要的信息！
                console.error("【严重错误】切换到结束场景并重启游戏时失败:", error);

                // 2. 在弹窗中显示更具体的错误信息，方便您反馈
                alert(
                    "无法加载结束画面！请按 F12 打开开发者工具，" +
                    "然后在 Console (控制台) 中找到红色的错误信息并截图反馈。\n\n" +
                    "错误摘要: " + error.message
                );
            }
        }, 1500);
    }
    // =================================================================
    // --- 【修复结束】 ---
    // =================================================================


    // --- 【修改】通用显示问题函数 (支持连环问卷) ---
    function displayQuestion(index) {
        // ★★★【新增代码】动态调整背景透明度 ★★★
        if (questionnaireModal) {
            if (isPostGameSurvey) {
                // 如果是实验后总问卷 -> 背景设为纯黑 (不透明)
                questionnaireModal.style.backgroundColor = 'rgba(0, 0, 0, 1)';
            } else {
                // 如果是轮次小问卷 -> 背景设为半透明 (恢复默认，通常是 0.7-0.9 左右)
                // 这里我们设为 0.85，既能看清背景模糊的游戏，又突显问卷
                questionnaireModal.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
            }
        }
        // ★★★【新增结束】★★★
        if (index >= activeQuestionList.length) {

            // ★★★ 核心修改：连环跳转逻辑 ★★★

            // 场景 1: 如果刚刚结束的是 "实验后总问卷"
            if (isPostGameSurvey) {
                // ============================================================
                // ★★★【新增】问卷结束时，生成最终的注意力汇总日志 ★★★
                // ============================================================
                if (typeof logGameEvent === 'function') {
                    const finalStatus = attentionCheckResult.failedCount === 0 ? "ALL_PASSED" : "FAILED";

                    logGameEvent('ATTENTION_SUMMARY_FINAL', {
                        // 这一列最重要，Excel里一眼就能看到
                        finalResult: finalStatus,

                        // 详细信息：错了几个，具体错了哪题
                        failedCount: attentionCheckResult.failedCount,
                        failDetails: attentionCheckResult.details.join('; '),

                        // 方便后期筛选
                        isValidParticipant: attentionCheckResult.failedCount === 0
                    });

                    console.log(`=== 注意力检测汇总: ${finalStatus} ===`);
                }
                // ============================================================
                questionnaireModal.style.display = 'none';
                // ★★★【建议新增】关闭时恢复默认样式，以免影响下次（如果有的话）
                questionnaireModal.style.backgroundColor = '';
                // 总问卷结束 -> 呼叫主试 (Index 13)
                const nextStage = _COIGIG.length + 4;
                game.setStage(nextStage);
                return;
            }

            // 场景 2: 如果刚刚结束的是 "轮次小问卷"
            // 检查：这是第10轮吗？
            if (window.currentGameRound === 10) {
                console.log("第10轮小问卷结束，无缝切换至实验后总问卷...");

                // 1. 生成并切换到大问卷题目列表
                activeQuestionList = generatePostGameSurveyList(ruleCondition);

                // 2. 切换状态标记
                isPostGameSurvey = true;

                // 3. 重置索引
                currentQuestionIndex = 0;

                // 4. 立即显示大问卷的第一题 (不关闭弹窗，直接刷新内容)
                displayQuestion(currentQuestionIndex);
                return;
            }

            // 场景 3: 普通轮次 (第4、7轮) 小问卷结束
            questionnaireModal.style.display = 'none';
            showLoadingScreen();
            return;
        }

        const question = activeQuestionList[index];

        // 动态设置标题
        if (isPostGameSurvey) {
            // 根据板块显示不同的指导语
            let sectionTitle = "实验后总问卷";
            let subTitle = "";

            if (question.section === 'coop_pers') {
                subTitle = "<br><span style='font-size:16px; color:#47bef9ff;'>(请评价以下描述与您平时性格的相符程度)</span>";
            } else if (question.section === 'agreeableness') {
                subTitle = "<br><span style='font-size:16px; color:#47bef9ff;'>(请根据您的真实感受进行评分)</span>";
            }

            questionnaireTitle.innerHTML = sectionTitle + subTitle;
        } else {
            questionnaireTitle.innerHTML = `第 ${window.currentGameRound} 轮结束 <br><span style="font-size:16px; color:#FFD700;">(请针对刚刚结束的这几轮作答)</span>`;
        }

        // 填充题目
        questionText.textContent = `${index + 1}. ${question.text}`;

        // ★★★ 核心修改：动态生成单选按钮 ★★★
        const scaleSize = question.scale || 7; // 默认为 7
        const optionsContainer = document.querySelector('.likert-options');

        if (optionsContainer) {
            let html = '';
            for (let i = 1; i <= scaleSize; i++) {
                html += `
                    <label class="likert-option">
                        <input type="radio" name="likert" value="${i}">
                        <span class="likert-circle">${i}</span>
                    </label>
                `;
            }
            optionsContainer.innerHTML = html;
        }

        // ★★★ 核心修改：动态设置两端标签 ★★★
        let labels = question.labels || {};

        // 默认标签设置
        if (!question.labels) {
            if (scaleSize === 7) {
                labels = { min: '非常不同意', mid: '中立', max: '非常同意' };
            } else if (scaleSize === 6) {
                // 6点量表通常没有中点，且用于宜人性
                labels = { min: '完全不符合', mid: '', max: '完全符合' };
            } else if (scaleSize === 5) {
                // 5点量表用于合作人格
                labels = { min: '很不符合', mid: '不确定', max: '非常符合' };
            }
        }

        labelMin.textContent = labels.min;

        // 中点标签处理 (偶数量表如6点通常不显示中点)
        if (scaleSize % 2 === 0) {
            // 如果有明确指定 mid 就显示，否则隐藏
            if (labels.mid) {
                labelMid.textContent = labels.mid;
                labelMid.style.visibility = 'visible';
            } else {
                labelMid.style.visibility = 'hidden';
            }
        } else {
            labelMid.textContent = labels.mid || '中立';
            labelMid.style.visibility = 'visible';
        }

        labelMax.textContent = labels.max;

        // 重新绑定点击事件（因为 innerHTML 重写了 DOM）
        bindRadioEvents();

        if (sliderValueDisplay) sliderValueDisplay.style.visibility = 'hidden';
        submitButton.disabled = true;
        questionnaireModal.style.display = 'block';
    }

    // 辅助函数：重新绑定单选框事件
    function bindRadioEvents() {
        const likertRadios = document.querySelectorAll('input[name="likert"]');
        likertRadios.forEach(radio => {
            radio.addEventListener('change', function () {
                if (submitButton) submitButton.disabled = false;
                if (sliderValueDisplay) {
                    sliderValueDisplay.textContent = this.value;
                    sliderValueDisplay.style.visibility = 'visible';
                }
            });
        });
    }
    // 为滑块绑定事件
    // 为滑块绑定事件


    // --- 【修改】提交按钮逻辑 (适配两套问卷) ---
    // --- 【修改】提交按钮逻辑 ---
    if (submitButton) {
        submitButton.addEventListener('click', function () {
            // ... (获取选项值的代码保持不变) ...
            const selectedOption = document.querySelector('input[name="likert"]:checked');

            // 安全检查
            if (!selectedOption) {
                alert("请先选择一个选项");
                return;
            }


            const answerValue = parseInt(selectedOption.value, 10);
            const currentQuestion = activeQuestionList[currentQuestionIndex];

            // ============================================================
            // ★★★【新增】注意力检测判断逻辑 ★★★
            // ============================================================
            let isAttentionCheck = false;
            let checkStatus = "N/A"; // 用于单条日志标记

            // 1. 检查第一题 (ID: attn_check_disagree, 正确答案: 1)
            if (currentQuestion.id === 'attn_check_disagree') {
                isAttentionCheck = true;
                if (answerValue !== 1) {
                    attentionCheckResult.failedCount++;
                    attentionCheckResult.details.push(`Check1_Fail(Got ${answerValue})`);
                    checkStatus = "FAIL";
                    console.warn("注意力检测1 未通过！");
                } else {
                    checkStatus = "PASS";
                }
            }

            // 2. 检查第二题 (ID: attn_check_agree, 正确答案: 7)
            if (currentQuestion.id === 'attn_check_agree') {
                isAttentionCheck = true;
                if (answerValue !== 7) {
                    attentionCheckResult.failedCount++;
                    attentionCheckResult.details.push(`Check2_Fail(Got ${answerValue})`);
                    checkStatus = "FAIL";
                    console.warn("注意力检测2 未通过！");
                } else {
                    checkStatus = "PASS";
                }
            }
            // ============================================================

            if (typeof logGameEvent === 'function') {
                const logDetails = {
                    round: window.currentGameRound,
                    questionId: currentQuestion.id,
                    questionText: currentQuestion.text,
                    answerValue: answerValue,
                    ruleCondition: typeof ruleCondition !== 'undefined' ? ruleCondition : 'unknown',
                    surveyType: isPostGameSurvey ? 'Post-Experiment' : 'Round-Feedback',
                    questionSection: currentQuestion.section || 'round-feedback',

                    // ★★★ 新增：记录该题是否为反向计分 ★★★
                    // 如果是 true，Excel 里这一列就会显示 true，方便后续数据清洗
                    isReverseScored: currentQuestion.isReverse || false,
                    // ★★★【新增】如果是检测题，在Excel这一行直接标记 PASS/FAIL ★★★
                    attentionCheckStatus: isAttentionCheck ? checkStatus : ""
                };

                logGameEvent(isPostGameSurvey ? 'PostGameQuestionAnswered' : 'RoundQuestionAnswered', logDetails);
            }

            currentQuestionIndex++;
            displayQuestion(currentQuestionIndex);
        });
    }

    if (rulesModal) rulesModal.style.display = "none";
    if (rulesLink) {
        rulesLink.addEventListener("click", (e) => {
            e.preventDefault();
            rulesModal.style.display = "block";
        });
    }
    if (closeRulesButton) {
        closeRulesButton.addEventListener("click", () => {
            rulesModal.style.display = "none";
        });
    }
    if (knowRulesButton) {
        knowRulesButton.addEventListener('click', () => {
            rulesModal.style.display = "none";
        });
    }


    //主程序,业务逻辑 (这部分内容保持不变)
    (function () {
        _COIGIG = [		//关卡
            {   // === 【新增】第0轮：单人基线测试 ===
                'isSoloBaseline': true, // 标记这是单人基线轮
                'map': [
                    // ... (复制原来的第1关地图数据，或者你想要的任何测试地图) ...
                    // 为节省篇幅，这里使用与原第1关相同的地图数据
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
                ],
                'wall_color': '#999', // 灰色墙壁，暗示练习/基线
                'goods': {
                    '1,3': 1, '26,3': 1, '1,23': 1, '26,23': 1
                }
            },
            {				//第1关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#09f',
                'goods': {		//能量豆
                    '1,3': 1,
                    '26,3': 1,
                    '1,23': 1,
                    '26,23': 1
                }
            },
            {				//第2关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1],
                    [1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1],
                    [1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#FF5983',
                'goods': {		//能量豆
                    '1,2': 1,
                    '26,2': 1,
                    '1,27': 1,
                    '26,27': 1
                }
            },
            {				//第3关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1],
                    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    [1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#E08031',
                'goods': {		//能量豆
                    '1,2': 1,
                    '26,2': 1,
                    '1,23': 1,
                    '26,23': 1
                }
            },
            {				//第4关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1],
                    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#37C6C0',
                'goods': {		//能量豆
                    '1,3': 1,
                    '26,3': 1,
                    '1,28': 1,
                    '26,28': 1
                }
            },
            {				//第5关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1],
                    [0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0],
                    [1, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#5ED5D1',
                'goods': {		//能量豆
                    '1,3': 1,
                    '26,3': 1,
                    '1,27': 1,
                    '26,27': 1
                }
            },
            {				//第6关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#7E884F',
                'goods': {		//能量豆
                    '1,3': 1,
                    '26,3': 1,
                    '1,28': 1,
                    '26,28': 1
                }
            },
            {				//第7关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#C9C',
                'goods': {		//能量豆
                    '1,3': 1,
                    '26,3': 1,
                    '1,24': 1,
                    '26,24': 1
                }
            },
            {				//第8关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [0, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 0],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
                    [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
                    [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
                    [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#EB3F2F',
                'goods': {		//能量豆
                    '1,4': 1,
                    '26,4': 1,
                    '1,25': 1,
                    '26,25': 1
                }
            },
            {				//第9关
                'map': [		// 【修改】地图高度减半，只保留上半部分
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] // 新增的底边墙
                ],
                'wall_color': '#2E68AA',
                'goods': {		//能量豆
                    '1,6': 1,
                    '26,6': 1,
                    '1,27': 1,
                    '26,27': 1
                }
            },
            {				//第10关 (新增)
                'map': [
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1],
                    [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
                    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
                ],
                'wall_color': '#9932CC', // 为了区分，我把墙改成了深紫色
                'goods': {		//能量豆位置，保持和地图匹配
                    '1,6': 1,
                    '26,6': 1,
                    '1,27': 1,
                    '26,27': 1
                }
            }
        ];
        _COLOR = ['#F00', '#F93', '#0CF', '#F9C'],	//NPC颜色
            _COS = [1, 0, -1, 0],
            _SIN = [0, 1, 0, -1],
            _LIFE = 1,				//玩家生命值
            _SCORE = 0;				//玩家得分
        game = new Game('canvas');
        // ==========================================
        // 【新增】 收益分配规则配置逻辑
        // ==========================================
        // ==========================================
        // 【新增】 收益分配规则配置逻辑 (配合 HTML 滚动版)
        // ==========================================




        // 这里的 ruleDefinitions 包含了 Rule2.html 中的所有逻辑

        // 辅助格式化函数 (用于生成带颜色的HTML字符串)
        const fmtBase = (t) => `<span style="color:#4facfe; font-weight:bold;">${t}</span>`;
        const fmtBonus = (t) => `<span style="color:#ff9a9e; font-weight:bold;">${t}</span>`;

        // 【修改 2】所有3个实验组统一使用“平均分配”规则
        const commonRuleConfig = {
            formula: `
                <div style="display: flex; flex-direction: column; gap: 10px; font-size: 1.1em;">
                    <div style="display: flex; justify-content: center; gap: 20px; align-items: center; background: rgba(255,255,255,0.05); padding: 10px 15px; border-radius: 6px;">
                        <span>团队总收益</span>
                        <span style="color: #aaa;">=</span>
                        <span><span class="highlight-base">基础收益</span> + <span class="highlight-bonus">排名收益</span></span>
                    </div>
                    <div style="display: flex; justify-content: center; gap: 20px; align-items: center; background: rgba(255,255,255,0.05); padding: 10px 15px; border-radius: 6px;">
                        <span>个人收益</span>
                        <span style="color: #aaa;">=</span>
                        <span>团队总收益 <span class="highlight-result">÷ 2</span></span>
                    </div>
                </div>
            `,
            description: [
                `${fmtBase('基础收益')}：取决于团队是否完成地图豆子收集`,
                `${fmtBonus('排名收益')}：取决于团队整体吃豆速度在所有小组中的<b>排名</b>`,
                "团队获得的总收益将在两名成员间<b>完全平分</b>",
                "即您的个人收益是团队总收益的一半，不考虑个体贡献差异"
            ],
            example: {
                text: `假设团队获得基础收益 150 分，排名收益 50 分。<br>您的收益 = （150 + 50） ÷ 2 = 200 ÷ 2 = <span style="color:#fff; font-size:1.2em; font-weight:bold;">100 分</span>`
            },
            quiz: {
                question: "最终团队获得基础收益 200 分，排名收益 100 分。\n您贡献了团队70%的豆子，您的最终收益是多少？",
                options: [
                    { text: "A. 150 分", value: "A" },
                    { text: "B. 210 分", value: "B" }, 
                    { text: "C. 170 分", value: "C" }
                ],
                correctAnswer: "A"
            }
        };

        const ruleDefinitions = {
            1: commonRuleConfig, // 前期摆烂组
            2: commonRuleConfig, // 中期摆烂组
            3: commonRuleConfig  // 后期摆烂组
        };

        // ==========================================
        window.myGame = game;
        const ALL_SPEEDS = [
            0.8, 0.8, 0.8, // 低能力区间 (索引 0, 1, 2)
            0.8, 0.8, 0.8,  // 中能力区间 (索引 3, 4, 5)
            0.8, 0.8, 0.8 // 高能力区间 (索引 6, 7, 8)
        ];
        const LATIN_SQUARE_9X9 = [
            [0, 1, 2, 3, 4, 5, 6, 7, 8],
            [1, 2, 0, 4, 5, 3, 7, 8, 6],
            [2, 0, 1, 5, 3, 4, 8, 6, 7],
            [3, 4, 5, 6, 7, 8, 0, 1, 2],
            [4, 5, 3, 7, 8, 6, 1, 2, 0],
            [5, 3, 4, 8, 6, 7, 2, 0, 1],
            [6, 7, 8, 0, 1, 2, 3, 4, 5],
            [7, 8, 6, 1, 2, 0, 4, 5, 3],
            [8, 6, 7, 2, 0, 1, 5, 3, 4]
        ];//速度拉丁方
        try {
            const userInfoString = localStorage.getItem('participantInfo');
            if (!userInfoString) {
                throw new Error("在localStorage中未找到被试信息(participantInfo)。");
            }
            const participantInfo = JSON.parse(userInfoString);
            const gameId = parseInt(participantInfo.game_id, 10);
            console.log("调试信息：成功读取 gameId，值为:", gameId);
            if (isNaN(gameId)) {
                throw new Error(`游戏ID "${participantInfo.game_id}" 不是一个有效的数字。`);
            }
            const rowIndex = gameId % LATIN_SQUARE_9X9.length;
            const speedIndexOrder = LATIN_SQUARE_9X9[rowIndex];
            participantSpeedSequence = speedIndexOrder.map(index => ALL_SPEEDS[index]);
            if (_COIGIG.length > participantSpeedSequence.length) {
                const lastSpeed = participantSpeedSequence[participantSpeedSequence.length - 1];
                while (_COIGIG.length > participantSpeedSequence.length) {
                    participantSpeedSequence.push(lastSpeed);
                }
            }
            console.log(`被试ID: ${gameId}, 选择拉丁方行号: ${rowIndex}, 生成的速度顺序:`, participantSpeedSequence);
        } catch (error) {
            console.error("加载被试速度配置时出错:", error);
            alert("加载实验配置失败，将使用默认速度(1.0)。请联系研究员。");
            participantSpeedSequence = Array(_COIGIG.length).fill(1.0);
        }
        var roundData = [];
        var npc_cumulative_score = 0;
        currentRoundSummaryData = {
            completedRoundNumber: 0,
            playerRoundScore: 0,
            npcRoundScore: 0,
            totalBeansInRound: 0,
            nextStageIndexToGoTo: 0,
            isLastGameRound: false
        };
        //启动页
        (function () {
            var stage = game.createStage();
            stage.createItem({
                x: game.width / 2,
                y: game.height * .35,
                width: 100,
                height: 100,
                frames: 3,
                draw: function (context) {
                    var t = Math.abs(5 - this.times % 10);
                    context.fillStyle = '#FFE600';
                    context.beginPath();
                    context.arc(this.x, this.y, this.width / 2, t * .04 * Math.PI, (2 - t * .04) * Math.PI, false);
                    context.lineTo(this.x, this.y);
                    context.closePath();
                    context.fill();
                    context.fillStyle = '#000';
                    context.beginPath();
                    context.arc(this.x + 5, this.y - 27, 7, 0, 2 * Math.PI, false);
                    context.closePath();
                    context.fill();
                }
            });
            stage.createItem({
                x: game.width / 2,
                y: game.height * .5,
                draw: function (context) {
                    context.font = 'bold 42px PressStart2P';
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillStyle = '#FFF';
                    context.fillText('Pac-Man', this.x, this.y);
                }
            });
            stage.createItem({
                x: game.width / 2,
                y: game.height * .64,
                frames: 28,
                draw: function (context) {
                    if (this.times % 2) {
                        context.font = 'bold 18px PressStart2P';
                        context.textAlign = 'center';
                        context.textBaseline = 'middle';
                        context.fillStyle = '#AAA';
                        context.fillText('请按 [Enter] 开始游戏', this.x, this.y);
                    }
                }
            });
            stage.bind('keydown', function (e) {
                switch (e.keyCode) {
                    case 13:
                    case 32:
                        if (typeof logGameEvent === 'function') {
                            logGameEvent('GameStartInitiated');
                        }
                        game.setStage(1);
                        break;
                }
            });
        })();


        // 舞台 1: Demo教学关卡
        (function () {
            var stage = game.createStage({ index: 1 });
            var demoStep = 0; // 教学步骤索引
            var demoPacman = null; // 教学中的吃豆人
            var demoNPC = null; // 教学中的NPC/队友
            var instructionText = null; // 教学文字
            var demoMap = null; // 教学地图
            var demoBeans = null; // 【新增】Demo阶段的豆子地图
            var totalDemoBeans = 0; // 【新增】Demo阶段的总豆子数
            var isTransitioning = false;

            // --- 动画相关变量 ---
            var isAnimating = false; // 是否正在移动动画中
            var animSpeed = 4; // 移动动画速度
            var targetPos = null; // 移动目标位置

            // --- 按键状态变量 ---
            var keyPressed = false;

            // --- 详细的教学步骤 ---
            const tutorialSteps = [
                { text: '玩家您好！\n\n在游戏开始前，请您先熟悉一下游戏规则。', action: 'pressEnter' },
                { text: '游戏任务：\n\n您和队友将分别在【两个独立】的地图上进行游戏，\n您的地图位于画面【上方】，队友的地图位于画面【下方】。\n\n您的任务是吃掉【您的地图】上的所有豆子，\n您队友的任务是同时吃掉【他/她的地图】上的所有豆子。', action: 'pressEnter' },
                

                { text: '当地图上的所有豆子都被吃掉后，该轮游戏结束。\n\n画面【右侧】会显示当前轮次、团队总分以及剩余豆子数。', action: 'pressEnter' },
                { text: '画面【左侧】会显示您与队友的活跃状态。\n\n如果两秒钟之内没有任何按键动作，将显示【休息中】；\n反之，则显示【活跃中】。 ', action: 'pressEnter' },
                { text: '操作方式：\n\n您在本游戏中将操控黄色吃豆人，\n可以通过键盘上的 “↑” “↓” “←” “→” 键\n来控制它移动的方向，通过按键速度来控制它的移动速度。', action: 'pressEnter' },
                { text: '移动规则：\n\n按键一次仅移动一格，长按不能连续移动。', action: 'pressEnter' },
                { text: '现在，请按键盘【↑】键向上移动一格。', action: 'pressUp', interactive: true },
                { text: '很好！现在请按【↓】键向下移动一格。', action: 'pressDown', interactive: true },
                { text: '再试试【←】键向左移动一格。', action: 'pressLeft', interactive: true },
                { text: '最后，请按【→】键向右移动一格。', action: 'pressRight', interactive: true },
                { text: '注意：\n\n地图两侧的开口是传送门。\n\n当您从一侧进入，就会从另一侧出来。', action: 'pressEnter' },
                { text: '现在，请向左或向右移动，穿过传送门。', action: 'teleport', interactive: true },
                { text: '分数与奖励：\n\n游戏没有时间限制，但是团队合作完成每轮游戏的速度越快，\n你们获得的【团队收益】就越高。', action: 'pressEnter' },

                { text: '游戏提示：\n\n如果您先完成了自己的任务，即吃完【您的地图】上的全部豆子，\n您的屏幕上将出现【等待队友】和【帮助队友】两个按钮。\n（见下图）', action: 'pressEnter', showPopup: true },
                // --- 替换为以下 3 行 (逐步累加显示) ---
                { text: '游戏提示：\n\n若您选择【等待队友】：您将无法再操控吃豆人，原地等待搭档完成；\n\n\n\n', action: 'pressEnter' },
                { text: '游戏提示：\n\n若您选择【等待队友】：您将无法再操控吃豆人，原地等待搭档完成；\n若您选择【帮助队友】：您操控的吃豆人将传送到搭档地图，您可继续操控吃豆人，与队友一起吃豆。\n\n', action: 'pressEnter' },
                { text: '游戏提示：\n\n若您选择【等待队友】：您将无法再操控吃豆人，原地等待搭档完成；\n若您选择【帮助队友】：您操控的吃豆人将传送到搭档地图，您可继续操控吃豆人，与队友一起吃豆。\n\n在您决策时，队友的游戏界面会被暂停。\n您决策所花费的时间【不会被计入】总时长。', action: 'pressEnter' },
                { text: '游戏提示：\n\n如果您的队友先完成了自己的任务，即吃完【他/她的地图】上的全部豆子，\n队友的屏幕上将出现【等待队友】和【帮助队友】两个按钮。\n（见下图）', action: 'pressEnter', showPopup: true },

                { text: '游戏提示：\n\n若队友选择【等待队友】：队友将无法再操控吃豆人，原地等待您完成；\n\n\n\n', action: 'pressEnter' },
                { text: '游戏提示：\n\n若队友选择【等待队友】：队友将无法再操控吃豆人，原地等待您完成；\n若队友选择【帮助队友】：队友操控的吃豆人将传送到您的地图，队友可继续操控吃豆人，与您一起吃豆。\n\n', action: 'pressEnter' },
                { text: '游戏提示：\n\n若队友选择【等待队友】：队友将无法再操控吃豆人，原地等待您完成；\n若队友选择【帮助队友】：队友操控的吃豆人将传送到您的地图，队友可继续操控吃豆人，与您一起吃豆。\n\n在队友决策时，您的游戏界面会被暂停。\n队友决策所花费的时间【不会被计入】总时长。', action: 'pressEnter' },

                // --- 【核心修改】角色碰撞教学步骤修改为要求吃豆子 ---
                { text: '现在，请操控黄色吃豆人，\n吃完地图上的所有豆子来完成练习。', action: 'eatBeansThroughNPC', interactive: true, isBeanRound: true },
                // --- 【核心修改】移除旧的穿透确认步骤，直接进入下一非互动步骤 ---
                { text: '很好！您已掌握了基本操作。', action: 'pressEnter' },
                // --- 【核心修改结束】 ---
                { text: '额外奖励：\n\n在正式合作吃豆前，您会先与队友【独立获取】各自的额外奖励。\n\n越快完成吃豆，额外奖励越高。\n额外奖励可兑换为额外被试费。', action: 'pressEnter' },
                { text: '关于游戏的具体内容，就介绍到这里了。\n\n如果您还有不清楚的地方，请呼叫主试。', action: 'pressEnter' },
                { text: '', action: 'summary' } // 用于显示最终总结画面的步骤
            ];

            // 【修改】小地图数据，在中间的0行添加豆子
            const demoMapData = [
                [1, 1, 1, 1, 1, 1, 1, 1, 1],
                [1, 1, 1, 1, 0, 1, 1, 1, 1],
                [0, 0, 0, 0, 0, 0, 0, 0, 0], // 中间的0行添加了豆子
                [1, 1, 1, 1, 0, 1, 1, 1, 1],
                [1, 1, 1, 1, 1, 1, 1, 1, 1],
            ];

            // 【新增函数】获取 Demo 地图上的豆子总数
            function calculateTotalDemoBeans(mapData) {
                let count = 0;
                mapData.forEach(row => {
                    row.forEach(cell => {
                        if (cell === 0) count++;
                    });
                });
                return count;
            }

            // --- 在 index.js 中替换整个 updateInstructionText 函数 ---

            function updateInstructionText() {
                // 1. 控制决策弹窗 (DOM元素)
                const popup = document.getElementById('missionPopup');
                const currentStepConfig = tutorialSteps[demoStep];

                if (popup) {
                    if (currentStepConfig && currentStepConfig.showPopup) {
                        popup.style.display = 'block';

                        // ★★★ 修改点 A：弹窗位置下移 ★★★
                        // 设为 75% (原 65%)，让它沉到屏幕下方
                        popup.style.top = '75%';

                        popup.style.pointerEvents = 'none'; // 禁止点击
                        popup.style.opacity = '1';
                        popup.style.zIndex = '5000';
                    } else {
                        popup.style.display = 'none';
                        popup.style.top = '50%'; // 恢复默认居中
                        popup.style.pointerEvents = 'auto'; // 恢复点击
                        popup.style.zIndex = '1000';
                    }
                }

                // 2. 绘制文字 (Canvas元素)
                if (!instructionText) {
                    instructionText = stage.createItem({
                        x: game.width / 2,
                        y: game.height / 2,
                        frames: 28,
                        draw: function (context) {
                            const currentStep = tutorialSteps[demoStep];
                            if (!currentStep || !currentStep.text) return;

                            // 基础样式
                            context.textAlign = 'center';
                            context.textBaseline = 'top';
                            const maxWidth = game.width * 0.85;
                            const lineHeight = 40;

                            // 文字折行逻辑 (保持不变)
                            const rawParagraphs = currentStep.text.split('\n');
                            let finalLinesToDraw = [];
                            context.font = '24px "Microsoft YaHei", sans-serif';

                            rawParagraphs.forEach(paragraph => {
                                let currentFont = '24px "Microsoft YaHei", sans-serif';
                                if (paragraph.includes('：') && finalLinesToDraw.length === 0) {
                                    currentFont = 'bold 32px "Microsoft YaHei", sans-serif';
                                }
                                context.font = currentFont;
                                if (paragraph.trim() === '') {
                                    finalLinesToDraw.push({ text: '', font: currentFont });
                                    return;
                                }
                                let tempLine = '';
                                for (let i = 0; i < paragraph.length; i++) {
                                    const char = paragraph[i];
                                    const testLine = tempLine + char;
                                    const metrics = context.measureText(testLine);
                                    if (metrics.width > maxWidth) {
                                        finalLinesToDraw.push({ text: tempLine, font: currentFont });
                                        tempLine = char;
                                    } else {
                                        tempLine = testLine;
                                    }
                                }
                                finalLinesToDraw.push({ text: tempLine, font: currentFont });
                            });

                            // --- 计算起始 Y 坐标 ---
                            const totalHeight = finalLinesToDraw.length * lineHeight;
                            let currentY;

                            if (currentStep.interactive || currentStep.isBeanRound) {
                                // 场景 A: 有地图演示 -> 放底下
                                currentY = game.height * 0.68;
                            }
                            // ★★★ 修改点 B：有弹窗演示 -> 放顶部 ★★★
                            else if (currentStep.showPopup) {
                                // 设为 25% (屏幕上方 1/4 处)，给下方的弹窗留出巨大空间
                                currentY = game.height * 0.25;
                            }
                            else {
                                // 场景 C: 普通文字 -> 垂直居中
                                currentY = (game.height / 2) - (totalHeight / 2);
                            }

                            // 绘制每一行
                            context.fillStyle = '#FFF';
                            finalLinesToDraw.forEach(lineObj => {
                                context.font = lineObj.font;
                                if (lineObj.font.includes('32px')) {
                                    context.fillStyle = '#FFD700';
                                } else {
                                    context.fillStyle = '#FFF';
                                }
                                context.fillText(lineObj.text, this.x, currentY);
                                currentY += lineHeight;
                            });

                            // --- 绘制底部提示 ---
                            if (currentStep.action === 'pressEnter' && !currentStep.isFinal) {
                                if (this.times) {
                                    context.font = '18px "Microsoft YaHei", sans-serif';
                                    context.fillStyle = '#AAA';

                                    let enterTextY;

                                    // ★★★ 修改点 C：[Enter] 提示的位置 ★★★
                                    if (currentStep.showPopup) {
                                        // 如果有弹窗，文字在最上方，弹窗在 75% 处
                                        // 所以 Enter 提示放在屏幕最底端 (92%)
                                        enterTextY = game.height * 0.85;
                                    } else {
                                        // 否则紧跟在文字下方
                                        enterTextY = currentY + 20;
                                    }

                                    context.fillText('按 [Enter] 键继续', this.x, enterTextY);
                                }
                            }
                        }
                    });
                }
            }

            stage.init = function () {
                this.status = 1; demoStep = 0; keyPressed = false; isAnimating = false;
                // ★★★【新增】重置锁状态 ★★★
                isTransitioning = false;

                // 1. 创建地图
                if (!demoMap) {
                    const mapWidth = demoMapData[0].length * 30; const mapHeight = demoMapData.length * 30;
                    demoMap = stage.createMap({
                        data: demoMapData, x: game.width / 2 - mapWidth / 2, y: game.height / 2 - mapHeight / 2 - 50,
                        size: 30, wall_color: 'rgba(170, 220, 253, 1)',
                        draw: function (context) {
                            const currentStep = tutorialSteps[demoStep];
                            // 仅在互动教学步骤显示地图墙体
                            if (!currentStep || !currentStep.interactive) return;

                            context.lineWidth = 2;
                            for (var j = 0; j < this.y_length; j++) {
                                for (var i = 0; i < this.x_length; i++) {
                                    var value = this.get(i, j);
                                    if (value) {
                                        var code = [0, 0, 0, 0];
                                        if (this.get(i + 1, j) && !(this.get(i + 1, j - 1) && this.get(i + 1, j + 1) && this.get(i, j - 1) && this.get(i, j + 1))) { code[0] = 1; }
                                        if (this.get(i, j + 1) && !(this.get(i - 1, j + 1) && this.get(i + 1, j + 1) && this.get(i - 1, j) && this.get(i + 1, j))) { code[1] = 1; }
                                        if (this.get(i - 1, j) && !(this.get(i - 1, j - 1) && this.get(i - 1, j + 1) && this.get(i, j - 1) && this.get(i, j + 1))) { code[2] = 1; }
                                        if (this.get(i, j - 1) && !(this.get(i - 1, j - 1) && this.get(i + 1, j - 1) && this.get(i - 1, j) && this.get(i + 1, j))) { code[3] = 1; }
                                        if (code.indexOf(1) > -1) {
                                            context.strokeStyle = this.wall_color;
                                            var pos = this.coord2position(i, j);
                                            switch (code.join('')) {
                                                case '1100': context.beginPath(); context.arc(pos.x + this.size / 2, pos.y + this.size / 2, this.size / 2, Math.PI, 1.5 * Math.PI, false); context.stroke(); context.closePath(); break;
                                                case '0110': context.beginPath(); context.arc(pos.x - this.size / 2, pos.y + this.size / 2, this.size / 2, 1.5 * Math.PI, 2 * Math.PI, false); context.stroke(); context.closePath(); break;
                                                case '0011': context.beginPath(); context.arc(pos.x - this.size / 2, pos.y - this.size / 2, this.size / 2, 0, .5 * Math.PI, false); context.stroke(); context.closePath(); break;
                                                case '1001': context.beginPath(); context.arc(pos.x + this.size / 2, pos.y - this.size / 2, this.size / 2, .5 * Math.PI, 1 * Math.PI, false); context.stroke(); context.closePath(); break;
                                                default: var dist = this.size / 2; code.forEach(function (v, index) { if (v) { context.beginPath(); context.moveTo(pos.x, pos.y); context.lineTo(pos.x - _COS[index] * dist, pos.y - _SIN[index] * dist); context.stroke(); context.closePath(); } });
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    });
                }

                // 2. 创建豆子地图 (如果不存在则创建，否则重置数据)
                if (!demoBeans) {
                    totalDemoBeans = calculateTotalDemoBeans(demoMapData);
                    demoBeans = stage.createMap({
                        x: demoMap.x,
                        y: demoMap.y,
                        size: demoMap.size,
                        data: demoMapData, // 使用地图数据作为初始豆子分布
                        frames: 8,
                        draw: function (context) {
                            const currentStep = tutorialSteps[demoStep];
                            if (!currentStep || !currentStep.isBeanRound) return; // 仅在吃豆子教学中显示豆子

                            for (var j = 0; j < this.y_length; j++) {
                                for (var i = 0; i < this.x_length; i++) {
                                    if (!this.get(i, j)) { // 值为0代表豆子
                                        var pos = demoMap.coord2position(i, j);
                                        context.fillStyle = "#F5F5DC";
                                        context.fillRect(pos.x, pos.y, 4, 4);

                                    }
                                }
                            }
                        }
                    });
                } else {
                    // 重置豆子数据
                    demoBeans.data = JSON.parse(JSON.stringify(demoMapData));
                    totalDemoBeans = calculateTotalDemoBeans(demoMapData);
                }

                // 3. 创建角色
                if (!demoPacman) {
                    demoPacman = stage.createItem({
                        width: 28, height: 28, orientation: 0, location: demoMap, coord: { x: 4, y: 2 }, visible: false, frames: 10,
                        demoScore: 0, // 【新增】玩家在 Demo 中的得分
                        draw: function (context) {
                            if (!this.visible) return;
                            context.fillStyle = '#FFE600';
                            context.beginPath();
                            let mouthAngle = (stage.items[0]?.times % this.frames < this.frames / 2) ? 0.20 : 0.05;
                            if (isAnimating) mouthAngle = 0.20;
                            context.arc(this.x, this.y, this.width / 2, (.5 * this.orientation + mouthAngle) * Math.PI, (.5 * this.orientation - mouthAngle) * Math.PI, false);
                            context.lineTo(this.x, this.y); context.closePath(); context.fill();
                        }
                    });
                }
                if (!demoNPC) {
                    demoNPC = stage.createItem({
                        width: 28, height: 28, orientation: 0, location: demoMap, coord: { x: 5, y: 2 }, visible: false, frames: 10,
                        demoScore: 0, // 【新增】NPC 在 Demo 中的得分 (此场景中NPC不吃豆，但为了结构完整保留)
                        // 【修改】移除 NPC 的 update 逻辑，使其静止
                        update: function () {
                            // NPC 在教学阶段保持静止，不移动
                            // 但可以在此添加 NPC 自动吃豆的逻辑，如果需要演示合作
                            // 目前我们遵循您的要求：只让玩家移动和吃豆，NPC保持静止

                            // 【新增】如果 NPC 静止，但需要“象征性”吃豆来帮助玩家完成任务
                            if (demoStep === 14) {
                                const currentEaten = (demoPacman.demoScore || 0) + (this.demoScore || 0);
                                const remaining = totalDemoBeans - currentEaten;
                                // 假设 NPC 自动吃掉一半的豆子（如果玩家还没吃到一半）
                                // 但为了演示碰撞和玩家控制，最好让玩家吃完所有豆子
                                // 因此，这里保持 NPC 静止，让玩家来吃完所有豆子
                                return;
                            }
                        },
                        draw: function (context) {
                            if (!this.visible) return;
                            context.fillStyle = '#20E100'; // 绿色
                            context.beginPath();
                            // 吃豆人形状
                            let mouthAngle = (stage.items[0]?.times % this.frames < this.frames / 2) ? 0.20 : 0.05;
                            context.arc(this.x, this.y, this.width / 2, (.5 * this.orientation + mouthAngle) * Math.PI, (.5 * this.orientation - mouthAngle) * Math.PI, false);
                            context.lineTo(this.x, this.y);
                            context.closePath();
                            context.fill();
                        }
                    });
                }

                // --- 重置所有 demo 元素到初始状态 ---
                demoPacman.coord = { x: 4, y: 2 };
                demoPacman.demoScore = 0;
                const startPos = demoMap.coord2position(demoPacman.coord.x, demoPacman.coord.y);
                demoPacman.x = startPos.x; demoPacman.y = startPos.y;
                demoPacman.visible = false; demoPacman.orientation = 0;

                demoNPC.visible = false;
                demoNPC.demoScore = 0;
                const npcStartPos = demoMap.coord2position(5, 2);
                demoNPC.x = npcStartPos.x; demoNPC.y = npcStartPos.y;
                // --- 重置结束 ---

                updateInstructionText();
                if (typeof logGameEvent === 'function') { logGameEvent('DemoStart', { timestamp: Date.now() }); }
            };

            stage.update = function () {
                if (isAnimating && demoPacman && targetPos) {
                    let dx = targetPos.x - demoPacman.x;
                    let dy = targetPos.y - demoPacman.y;
                    let distance = Math.sqrt(dx * dx + dy * dy);

                    const currentStep = tutorialSteps[demoStep];

                    // 【核心修改】玩家在移动中吃豆的逻辑
                    if (currentStep.isBeanRound) {
                        const tileX = demoPacman.coord.x;
                        const tileY = demoPacman.coord.y;
                        // 仅在移动到新的格子且该格子有豆子时吃掉
                        if (demoBeans.get(tileX, tileY) === 0) {
                            demoBeans.set(tileX, tileY, 1);
                            demoPacman.demoScore++;
                        }
                    }

                    if (distance < animSpeed) {
                        demoPacman.x = targetPos.x;
                        demoPacman.y = targetPos.y;

                        // 【新增】移动结束后，如果当前是吃豆子环节，检查是否吃完
                        if (currentStep.isBeanRound) {
                            const totalEaten = (demoPacman.demoScore || 0); // 只有玩家得分
                            if (totalEaten === totalDemoBeans) {
                                demoPacman.visible = false;
                                demoNPC.visible = false;
                                demoStep++; // 进入下一非互动步骤（“很好！正如您所见...”）
                                updateInstructionText();
                            }
                        }

                        isAnimating = false;
                        targetPos = null;
                    } else {
                        demoPacman.x += (dx / distance) * animSpeed;
                        demoPacman.y += (dy / distance) * animSpeed;
                    }
                }
                if (demoPacman && typeof demoPacman.times !== 'undefined') {
                    demoPacman.times = stage.items[0]?.times || 0;
                }
            };

            stage.createItem({
                x: game.width / 2, y: game.height * .1,
                draw: function (context) {
                    const currentStep = tutorialSteps[demoStep];
                    if (!currentStep || currentStep.action === 'summary') return;

                    const text = '游戏简介'; const padding = 10; context.font = 'bold 20px PressStart2P'; context.textAlign = 'center'; context.textBaseline = 'middle'; const textWidth = context.measureText(text).width; const textHeight = 20; context.fillStyle = '#FF6347'; context.fillRect(this.x - textWidth / 2 - padding, this.y - textHeight / 2 - padding, textWidth + padding * 2, textHeight + padding * 2); context.fillStyle = '#FFF'; context.fillText(text, this.x, this.y);
                }
            });

            stage.createItem({
                x: game.width / 2, y: game.height / 2, frames: 20,
                draw: function (context) {
                    const currentStep = tutorialSteps[demoStep];
                    if (!currentStep || currentStep.action !== 'summary') return;

                    let currentY = this.y; context.textAlign = 'center';
                    context.font = 'bold 28px sans-serif'; context.fillStyle = '#FFF';
                    context.fillText('接下来，将进入额外奖励环节。\n如果您准备好了，请继续。', this.x, currentY);
                    currentY += 80;
                    context.font = 'bold 22px sans-serif'; context.fillStyle = '#FFD700';

                    if (this.times) {
                        context.font = 'bold 24px PressStart2P'; context.fillStyle = '#AAA';
                        context.fillText('按 [Enter] 键开始获取额外奖励', this.x, currentY);
                    }
                }
            });

            stage.bind('keydown', function (e) {
                // ★★★【修改】在这里加上 || isTransitioning，如果正在跳转中，直接 return，不执行任何操作 ★★★
                if (keyPressed || isAnimating || isTransitioning) return;

                const handleMove = (dx, dy, orientation) => {
                    const currentCoord = demoPacman.coord;
                    const nextX = currentCoord.x + dx;
                    const nextY = currentCoord.y + dy;
                    const nextValue = demoMap.get(nextX, nextY);

                    // 检查下一个位置是否是墙壁 (值为 1)
                    if (nextValue === 1) {
                        return 'blocked';
                    }

                    demoPacman.orientation = orientation;

                    if (nextValue < 0) { // 传送门 (-1)
                        let newX = (nextX < 0) ? demoMap.x_length - 1 : 0;
                        demoPacman.coord = { x: newX, y: nextY };
                        const newPos = demoMap.coord2position(newX, nextY);
                        demoPacman.x = newPos.x;
                        demoPacman.y = newPos.y;
                        return 'teleported';
                    } else { // 普通移动 (0 - 可能是路或豆子)
                        // 【核心修改】在移动开始前，检查当前格子是否有豆子，并吃掉
                        if (tutorialSteps[demoStep]?.isBeanRound) {
                            if (demoBeans.get(currentCoord.x, currentCoord.y) === 0) {
                                demoBeans.set(currentCoord.x, currentCoord.y, 1);
                                demoPacman.demoScore++;
                                // 检查是否吃完
                                const totalEaten = (demoPacman.demoScore || 0);
                                if (totalEaten === totalDemoBeans) {
                                    demoPacman.visible = false;
                                    demoNPC.visible = false;
                                    demoStep++; // 完成吃豆任务，进入下一非互动步骤
                                    updateInstructionText();
                                    return 'finished';
                                }
                            }
                        }

                        demoPacman.coord = { x: nextX, y: nextY };
                        targetPos = demoMap.coord2position(nextX, nextY);
                        isAnimating = true;
                        return 'moved';
                    }
                };

                const currentStep = tutorialSteps[demoStep];
                if (!currentStep) return;

                // 【新增】处理从步骤13（“分数与奖励”）到步骤14（“角色碰撞”）的过渡
                if (e.keyCode === 13 && currentStep.action === 'pressEnter' && demoStep === 20) {
                    demoStep++;
                    demoPacman.visible = true;
                    demoNPC.visible = false; // ★★★【核心修改】在练习环节，不再显示演示用的NPC

                    // 设置玩家的位置
                    demoPacman.coord = { x: 4, y: 2 };
                    let playerStartPos = demoMap.coord2position(demoPacman.coord.x, demoPacman.coord.y);
                    demoPacman.x = playerStartPos.x; demoPacman.y = playerStartPos.y;
                    demoPacman.orientation = 0;
                    demoPacman.demoScore = 0; // 确保分数归零

                    // 重置豆子
                    demoBeans.data = JSON.parse(JSON.stringify(demoMapData));

                    updateInstructionText(); // 更新指导文字
                    return;
                }

                // 【新增】处理从吃豆子环节到下一环节的过渡
                if (e.keyCode === 13 && currentStep.action === 'pressEnter' && demoStep === 22) {
                    demoPacman.visible = false;
                    demoNPC.visible = false;
                    demoStep++;
                    updateInstructionText();
                    return;
                }

                let moveResult = 'blocked';
                let isDirectionKey = false;

                switch (e.keyCode) {
                    case 13: // Enter键
                        if (currentStep.action === 'pressEnter') {
                            // 排除上面已处理的特殊 Enter 键 (demoStep 13, 15)
                            if (demoStep !== 20 && demoStep !== 22) {
                                demoStep++;
                                // 【核心修改点】: 在递增 demoStep 后立即检查是否进入总结步骤 (索引 17)
                                if (demoStep === 25 && mainGameTitle) {
                                    mainGameTitle.style.display = 'none'; // 隐藏标题
                                }
                                // 如果是普通的互动教学，显示吃豆人
                                if (tutorialSteps[demoStep]?.interactive) {
                                    demoPacman.visible = true;
                                } else if (demoStep > 0 && demoStep < tutorialSteps.length - 1) {
                                    demoPacman.visible = false;
                                }
                                updateInstructionText();

                            }
                        } else if (currentStep.action === 'summary') {
                            // ★★★【新增】立即上锁！防止用户再次按 Enter ★★★
                            isTransitioning = true;
                            if (typeof logGameEvent === 'function') { logGameEvent('DemoEnd', { timestamp: Date.now() }); }
                            // 【核心修改点 2】: 隐藏主标题
                            if (mainGameTitle) {
                                mainGameTitle.style.display = 'none';
                            }

                            // 3. 设置即将开始的轮次为 1
                            window.currentGameRound = 1;

                            // ★★★【核心修改】不再直接跳转，而是调用加载屏 ★★★

                            // A. 告诉全局变量，下一站是第 2 个舞台 (即第1轮游戏)
                            // (注意：Stage 0=标题, Stage 1=教学, Stage 2=Round 1)
                            currentRoundSummaryData.nextStageIndexToGoTo = 2;
                            currentRoundSummaryData.isLastGameRound = false;

                            // B. 设置加载提示文案 (可选，因为 showLoadingScreen 会覆盖它，但这样更稳妥)
                            if (typeof loadingText !== 'undefined') loadingText.textContent = '游戏初始化中...';
                            if (typeof loadingSubText !== 'undefined') loadingSubText.textContent = '准备进入第 1 轮';

                            // C. 呼叫加载屏 (会自动触发 3-2-1 倒计时，倒计时结束后自动跳转到 nextStageIndexToGoTo)
                            showLoadingScreen();
                        }
                        break;
                    case 38: // Up
                        if (currentStep.action === 'pressUp' || currentStep.action === 'eatBeansThroughNPC') {
                            moveResult = handleMove(0, -1, 3);
                            if (currentStep.action === 'pressUp' && moveResult === 'moved') {
                                demoStep++;
                                if (!tutorialSteps[demoStep]?.interactive) { demoPacman.visible = false; }
                                updateInstructionText();
                            }
                        }
                        isDirectionKey = true;
                        break;
                    case 40: // Down
                        if (currentStep.action === 'pressDown' || currentStep.action === 'eatBeansThroughNPC') {
                            moveResult = handleMove(0, 1, 1);
                            if (currentStep.action === 'pressDown' && moveResult === 'moved') {
                                demoStep++;
                                if (!tutorialSteps[demoStep]?.interactive) { demoPacman.visible = false; }
                                updateInstructionText();
                            }
                        }
                        isDirectionKey = true;
                        break;
                    case 37: // Left
                        if (currentStep.action === 'pressLeft' || currentStep.action === 'teleport' || currentStep.action === 'eatBeansThroughNPC') {
                            moveResult = handleMove(-1, 0, 2);
                            if (currentStep.action === 'pressLeft' && moveResult === 'moved') {
                                demoStep++;
                                if (!tutorialSteps[demoStep]?.interactive) { demoPacman.visible = false; }
                                updateInstructionText();
                            }
                        }
                        isDirectionKey = true;
                        break;
                    case 39: // Right
                        if (currentStep.action === 'pressRight' || currentStep.action === 'teleport' || currentStep.action === 'eatBeansThroughNPC') {
                            moveResult = handleMove(1, 0, 0);
                            if (currentStep.action === 'pressRight' && moveResult === 'moved') {
                                demoStep++;
                                if (!tutorialSteps[demoStep]?.interactive) { demoPacman.visible = false; }
                                updateInstructionText();
                            }
                        }
                        isDirectionKey = true;
                        break;
                }

                // 玩家移动触发的吃豆和完成任务的逻辑已在 handleMove 中处理
                if (isDirectionKey && moveResult !== 'finished') {
                    keyPressed = true;

                    // ★★★【核心修改】★★★
                    // 当玩家穿过传送门后，增加延迟再进入下一步
                    if (currentStep.action === 'teleport' && moveResult === 'teleported') {
                        // 此时 handleMove 已经将吃豆人瞬移到另一侧
                        // 我们通过 isAnimating 暂时阻止玩家的任何其他操作，以确保延迟期间玩家不能移动
                        isAnimating = true;

                        // 设置一个1.5秒的延迟，让玩家看清传送后的位置
                        setTimeout(() => {
                            demoPacman.visible = false; // 延迟结束后，隐藏吃豆人（因为下一步是文字说明）
                            demoStep++;               // 进入下一个教学步骤
                            updateInstructionText();  // 更新教学文本
                            isAnimating = false;      // 解除操作锁定，允许玩家在下一个互动环节中继续
                        }, 1500); // 1500毫秒 = 1.5秒
                    }
                }
            });

            stage.bind('keyup', function (e) {
                if (e.keyCode >= 37 && e.keyCode <= 40) {
                    keyPressed = false;

                    // 【核心修改】在 keyup 时检查是否是吃豆环节，并处理最后一次吃豆
                    if (tutorialSteps[demoStep]?.isBeanRound) {
                        const tileX = demoPacman.coord.x;
                        const tileY = demoPacman.coord.y;
                        if (demoBeans.get(tileX, tileY) === 0) {
                            demoBeans.set(tileX, tileY, 1);
                            demoPacman.demoScore++;
                        }

                        const totalEaten = (demoPacman.demoScore || 0);
                        if (totalEaten === totalDemoBeans) {
                            demoPacman.visible = false;
                            demoNPC.visible = false;
                            demoStep++; // 完成吃豆任务，进入下一非互动步骤
                            updateInstructionText();
                        }
                    }
                }
            });
        })();

        // ==========================================
        // 【新增】 规则教学场景 (将在 Round 1 后被调用)
        // 这个场景的 index 我们暂时不指定，等它被创建时自动分配，
        // 或者我们可以把它放在 _COIGIG 循环生成完所有关卡之后再创建。
        // 为了方便跳转，我们在这里先声明变量
        // ==========================================


        //游戏主程序
        var all_scores = 0;
        var total_scores = 0;
        var roundStartTimestamp = 0;
        (function () {
            // 【新增】定义新的垂直布局常量
            const COMMON_MAP_X = 100;  // 两个地图共同的起始 X 坐标
            const PLAYER_MAP_Y = 20;   // 玩家地图（上方）的起始 Y 坐标
            const NPC_MAP_Y = 350;     // NPC 地图（下方）的起始 Y 坐标
            const INFO_PANEL_X = 660;  // 右侧信息面板的 X 坐标




            _COIGIG.forEach(function (config, index) {
                // 【修改】为玩家和NPC分别声明 map 和 beans，并移动豆子统计逻辑
                var stage, playerMap, npcMap, playerBeans, npcBeans, items, player, totalBeans, teamRemainingBeans;
                // 【修改】识别是否为基线轮 (Index 0)
                const isSoloRound = (index === 0);

                let npcRoundScore = 0;
                let playerMoveCount = 0;
                // ★★★【新增 1】 定义记录最后行动时间的变量 ★★★
                let lastPlayerActionTime = Date.now(); // 玩家最后按键时间
                let lastNPCActionTime = Date.now();    // NPC最后移动时间
                // ★★★【新增结束】★★★
                // 【新增】标记变量：防止重复触发NPC决策逻辑
                let npcDecisionTriggered = false;
                // ★★★【新增变量】记录各自完成任务的确切时间点 ★★★
                let playerFinishTimestamp = null;
                let npcFinishTimestamp = null;

                // 【核心修改】将豆子统计移到循环内部，因为它现在基于修改后的地图
                totalBeans = 0;
                config['map'].forEach(row => {
                    row.forEach(cell => {
                        if (cell === 0) totalBeans++;
                    });
                });

                var beansToWin = Math.floor(totalBeans);
                var playerTaskComplete = false;
                var npcTaskComplete = false;

                total_scores += totalBeans * 2; // 【修改】总分是两个地图的豆子总和
                teamRemainingBeans = totalBeans * 2; // 【修改】初始剩余豆数也是两倍
                // ★★★【核心修正 V3：查找所有对称点并随机选择】★★★
                let playerSpawnPoint = null;
                let npcSpawnPoint = null;
                const mapData = config['map'];
                const mapHeight = mapData.length;
                const mapWidth = mapData[0].length;

                // 1. 创建一个数组，用来存放所有有效的对称点对
                const validPairs = [];

                // 2. 遍历地图，找到所有安全的、且其对称点也安全的坐标对
                for (let y = 1; y < mapHeight - 1; y++) {
                    for (let x = 1; x < mapWidth - 1; x++) {
                        const symmetricalY = mapHeight - 1 - y;
                        // 检查当前点和其镜像点是否都不是墙体(1)
                        if (mapData[y][x] !== 1 && mapData[symmetricalY] && mapData[symmetricalY][x] !== 1) {
                            // 如果这对坐标都安全，就将它们作为一个对象存入数组
                            validPairs.push({
                                player: { x: x, y: y },
                                npc: { x: x, y: symmetricalY }
                            });
                        }
                    }
                }

                // 3. 从所有有效的点对中，随机选择一个
                if (validPairs.length > 0) {
                    // 生成一个随机索引
                    const randomIndex = Math.floor(Math.random() * validPairs.length);
                    // 根据随机索引选择一对坐标
                    const chosenPair = validPairs[randomIndex];
                    playerSpawnPoint = chosenPair.player;
                    npcSpawnPoint = chosenPair.npc;
                } else {
                    // 后备方案：如果地图完全不对称导致找不到任何安全点对
                    playerSpawnPoint = { x: 1, y: 1 };
                    npcSpawnPoint = { x: 1, y: mapHeight - 2 };
                    console.warn(`第 ${index + 1} 轮：未找到对称出生点，使用默认后备点`);
                }
                // ★★★【修正结束】★★★

                stage = game.createStage({
                    status: 1,
                    missionTriggered: false,
                    timeout: 30,
                    roundNumber: index,
                    index: index + 2,
                    init: function () {
                        window.currentGameRound = this.roundNumber;
                        roundStartTimestamp = Date.now();
                        // 重置完成时间
                        playerFinishTimestamp = null;
                        npcFinishTimestamp = null;


                        // 【在这里添加】
                        playerTaskComplete = false; // 重置玩家任务状态
                        npcTaskComplete = false;    // 重置搭档任务状态


                        // 【新增】重置决策标记
                        npcDecisionTriggered = false;

                        playerMoveCount = 0;

                        // ★★★【核心修改：NPC速度设置逻辑】★★★
                        // Index 0: 不需要设置NPC速度，因为没有NPC
                        // Index >= 1: 都是正式的双人关卡 (Round 1 - 10)
                        if (!isSoloRound) {
                            const npcItems = this.getItemsByType(2);
                            if (npcItems && npcItems.length > 0) {
                                const npc = npcItems[0];

                                // 所有双人轮次直接使用计算出的速度 * 0.7
                                // 如果第0轮计算失败，默认 calculatedPlayerSpeed 为 1.0
                                npc.speed = calculatedPlayerSpeed * 0.7;

                                // 安全限幅
                                if (npc.speed < 0.4) npc.speed = 0.4;
                                if (npc.speed > 3.0) npc.speed = 3.0;

                                console.log(`[第${this.roundNumber}轮] NPC速度设为 ${npc.speed.toFixed(3)} (基线${calculatedPlayerSpeed.toFixed(3)} * 0.7)`);
                            }
                        }
                        // ★★★【修改结束】★★★






                        if (typeof logGameEvent === 'function') {
                            logGameEvent('RoundStart', {
                                round: this.roundNumber,
                                totalBeansInRound: totalBeans,
                                startTimestamp: roundStartTimestamp
                            });
                        }
                        npcRoundScore = 0;
                        player.score = 0;
                        teamRemainingBeans = totalBeans * 2;
                        this.status = 1;
                        this.timeout = 30;
                        this.missionTriggered = false;
                        player.coord = playerSpawnPoint; // 【修改】使用找到的安全出生点
                        player.orientation = 2;
                        player.control = {};
                        player.visible = true;
                        player.isWaiting = false;
                        player.isHelping = false;
                        player.moving = false;
                        // 【修改】使用 playerMap 计算玩家初始位置
                        var pos = playerMap.coord2position(player.coord.x, player.coord.y);
                        player.x = pos.x;
                        player.y = pos.y;
                        // 【核心修改】重置两个豆子地图
                        if (playerBeans && playerBeans._params && playerBeans._params.data) {
                            playerBeans.data = JSON.parse(JSON.stringify(playerBeans._params.data));
                        }
                        if (npcBeans && npcBeans._params && npcBeans._params.data) {
                            npcBeans.data = JSON.parse(JSON.stringify(npcBeans._params.data));
                        }

                    },
                    // ... 在 stage.createStage 的 update 函数内部 ...

                    update: function () {
                        var stage = this;
                        if (stage.status == 1) {

                            // ★★★【核心修改 2：捕捉完成时间】★★★
                            // 只要满足胜利条件，就立即记录当前时间
                            // 注意：这里我们使用 Date.now() - roundStartTimestamp 得到耗时(ms)

                            // 1. 捕捉玩家完成时间
                            if (player.score >= beansToWin && playerFinishTimestamp === null) {
                                playerFinishTimestamp = Date.now();
                            }

                            // 2. 捕捉 NPC 完成时间
                            // 注意：需确保 npcRoundScore 变量在闭包中可用且正确
                            if (npcRoundScore >= beansToWin && npcFinishTimestamp === null) {
                                npcFinishTimestamp = Date.now();
                            }
                            // ★★★【修改结束】★★★

                            // --- 【修改】结束判定：如果是单人轮，只看玩家分数 ---
                            let isRoundOver = false;
                            if (isSoloRound) {
                                // 第0轮：只要玩家吃完豆子就结束 (totalBeans 是单张地图的豆子数)
                                if (player.score >= totalBeans) {
                                    isRoundOver = true;
                                }
                            } else {
                                // 正式轮次：团队剩余豆数为0才结束
                                if (teamRemainingBeans <= 0) {
                                    isRoundOver = true;
                                }
                            }

                            if (isRoundOver && stage.status === 1) {
                                stage.status = 0;
                                const roundEndTime = Date.now();

                                // ★★★【核心修改：在第0轮结束时计算基线速度】★★★
                                if (isSoloRound) {
                                    // 1. 获取玩家耗时 (毫秒)
                                    let tPlayer = roundEndTime - roundStartTimestamp;
                                    tPlayer = Math.max(1000, tPlayer); // 防止除以0

                                    // 2. 设定基准常量 (NPC @ 0.8 跑完此图的时间)
                                    const tReference = 100696;
                                    const vReference = 0.8;

                                    // 3. 计算公式：V_player = (T_ref * V_ref) / T_player
                                    calculatedPlayerSpeed = (tReference * vReference) / tPlayer;

                                    console.log(`=== 基线测试(Round 0) 完成 ===`);
                                    console.log(`玩家耗时: ${tPlayer}ms, 参考基准: ${tReference}ms`);
                                    console.log(`计算出的玩家基线速度: ${calculatedPlayerSpeed.toFixed(4)}`);

                                    if (typeof logGameEvent === 'function') {
                                        logGameEvent('BaselineCalculation_Solo', {
                                            playerTime: tPlayer,
                                            referenceTime: tReference,
                                            calculatedSpeed: calculatedPlayerSpeed
                                        });
                                    }
                                }
                                // ★★★【修改结束】★★★


                                const roundDuration = roundEndTime - roundStartTimestamp;
                                // --- 【新增】获取NPC对象以读取统计数据 ---
                                // items[0] 应该是 NPC，因为我们在 player 之前创建了 NPC
                                // 为了保险，我们通过 filter 查找 type: 2 的 item
                                const npcItem = stage.items.find(item => item.type === 2);
                                const npcStats = npcItem ? {
                                    count: npcItem.stats_pauseCount,
                                    durationMs: Math.round(npcItem.stats_pauseDurationFrames * 16.67) // 帧数转毫秒 (60fps)
                                } : { count: 0, durationMs: 0 };

                                roundData.push({
                                    round: stage.roundNumber,
                                    playerBeans: player.score,
                                    npcBeans: npcRoundScore,
                                    // 【新增】记录NPC停顿数据到 roundData (如果需要导出)
                                    npcPauseCount: npcStats.count,
                                    npcPauseTotalDuration: npcStats.durationMs
                                });

                                all_scores += player.score;
                                npc_cumulative_score += npcRoundScore;

                                if (typeof logGameEvent === 'function') {
                                    logGameEvent('RoundEnd', {
                                        round: stage.roundNumber,
                                        reason: 'all_beans_eaten',
                                        playerRoundScore: player.score,
                                        npcRoundScore: npcRoundScore,
                                        playerMoveCount: playerMoveCount,
                                        // 【新增】记录到日志
                                        npcPauseCount: npcStats.count,
                                        npcPauseTotalDurationMs: npcStats.durationMs,

                                        playerCumulativeScore: all_scores,
                                        npcCumulativeScore: npc_cumulative_score,
                                        teamCumulativeScore: all_scores + npc_cumulative_score,
                                        teamPotentialCumulativeScore: total_scores,
                                        endTimestamp: roundEndTime,
                                        durationMs: roundDuration
                                    });
                                }
                                // ... (保持原有的结算代码不变，例如 roundData.push, all_scores += ...) ...

                                // ... (复制你原有的结算和日志记录代码) ...

                                // 判断下一站去哪里

                                // ★★★【核心修改：关卡跳转逻辑】★★★
                                // 1. 如果是 Round 0 (Index 0) -> 去【合作开始告知页】
                                if (index === 0) {
                                    // 【修改前】 currentRoundSummaryData.nextStageIndexToGoTo = stage.index + 1;
                                    // 【修改后】 指向我们新定义的页面
                                    currentRoundSummaryData.nextStageIndexToGoTo = coopIntroStageIndex;

                                    if (typeof loadingText !== 'undefined') loadingText.textContent = '基线测试完成';
                                }

                                // 2. 如果是 Round 1 (Index 1) -> 去 规则页
                                else if (index === 1) {
                                    currentRoundSummaryData.nextStageIndexToGoTo = ruleTutorialStageIndex;
                                    if (typeof logGameEvent === 'function') logGameEvent('Round1Ended_ToRules');
                                }
                                // 3. 其他轮次 (Index 2...9) -> 下一关
                                else if (index < _COIGIG.length - 1) {
                                    currentRoundSummaryData.nextStageIndexToGoTo = stage.index + 1;
                                }
                                else {
                                    currentRoundSummaryData.isLastGameRound = true;
                                    currentRoundSummaryData.nextStageIndexToGoTo = _COIGIG.length + 4; // 指向结束页
                                }

                                // ========== 【核心修改：问卷触发逻辑 (连环问卷版)】 ==========

                                // 1. 定义需要做 "轮次小问卷" 的轮次 
                                // ★★★ 修改点：把 10 加进来了 ★★★
                                const roundsWithQuestionnaire = [4, 7, 10];

                                if (stage.roundNumber > 0 && roundsWithQuestionnaire.includes(stage.roundNumber)) {
                                    // === 情况 A: 第4、7、10轮结束 -> 先启动轮次小问卷 ===
                                    console.log(`第 ${stage.roundNumber} 轮结束，启动轮次问卷...`);

                                    // 无论是不是第10轮，先加载小问卷
                                    activeQuestionList = generateRoundSurveyList();

                                    isPostGameSurvey = false; // 标记为小问卷状态
                                    currentQuestionIndex = 0;

                                    displayQuestion(currentQuestionIndex);

                                } else {
                                    // === 情况 B: 其他轮次 -> 直接跳转下一阶段 ===
                                    console.log(`第 ${stage.roundNumber} 轮结束，无问卷。`);
                                    if (typeof logGameEvent === 'function') {
                                        logGameEvent('QuestionnaireSkipped', { round: stage.roundNumber });
                                    }
                                    showLoadingScreen();
                                }
                                return;
                            }

                            // --- 【新增】检测玩家是否完成自己的任务 (触发弹窗) ---
                            // 条件：玩家分数 >= 需要的豆子数 AND 尚未触发过弹窗 AND 还没开始等待或帮助
                            if (!isSoloRound && player.score >= beansToWin && !stage.missionTriggered && !player.isWaiting && !player.isHelping) {

                                // ★★★【核心修复】★★★
                                // 先检查：队友是不是已经做完任务了？
                                if (npcTaskComplete) {
                                    // 情况A: 队友早就在等你了。
                                    // 此时不需要弹窗，直接标记玩家任务完成，
                                    // 下一帧的 update 会检测到 teamRemainingBeans 为 0，从而自然结束本轮。
                                    playerTaskComplete = true;
                                    stage.missionTriggered = true; // 标记触发，防止重复进入

                                    // 这里不需要 set status = 2 (暂停)，因为我们要让游戏继续运行一帧以触发结算
                                }
                                else {
                                    // 情况B: 队友还没做完。
                                    // 此时才需要弹窗询问是“等待”还是“帮助”。

                                    playerTaskComplete = true;
                                    stage.missionTriggered = true;
                                    stage.status = 2; // 暂停游戏，显示弹窗

                                    // 获取并显示弹窗
                                    const popup = document.getElementById('missionPopup');
                                    if (popup) {
                                        popup.style.display = 'block';
                                        // ★★★【新增代码】正式游戏时，将弹窗放大 1.3 倍，更醒目 ★★★
                                        popup.style.top = '50%'; // 确保位置居中
                                        popup.style.transform = 'translate(-50%, -50%) scale(1.3)';

                                        const waitBtn = document.getElementById('waitBtn');
                                        const helpBtn = document.getElementById('helpBtn');

                                        // --- 绑定【等待】按钮事件 ---
                                        waitBtn.onclick = function () {
                                            popup.style.display = 'none';
                                            // ★★★【新增】关闭时恢复默认大小，避免影响后续 ★★★
                                            popup.style.transform = 'translate(-50%, -50%)';

                                            if (typeof logGameEvent === 'function') {
                                                logGameEvent('ChoiceMade', { choice: 'wait', round: stage.roundNumber });
                                            }
                                            player.isWaiting = true;
                                            player.visible = false;
                                            stage.status = 1;
                                            waitBtn.onclick = null;
                                            helpBtn.onclick = null;
                                        };

                                        // --- 绑定【帮助】按钮事件 ---
                                        helpBtn.onclick = function () {
                                            popup.style.display = 'none';
                                            // ★★★【新增】关闭时恢复默认大小 ★★★
                                            popup.style.transform = 'translate(-50%, -50%)';

                                            if (typeof logGameEvent === 'function') {
                                                logGameEvent('ChoiceMade', { choice: 'help', round: stage.roundNumber });
                                            }
                                            player.isHelping = true;
                                            // ... (后面的传送代码不用动) ...
                                            player.location = npcMap;
                                            // =========================================================
                                            // ★★★【核心修改】智能寻找出生点逻辑 ★★★
                                            // 目标：找到最左上方（先扫描Y再扫描X）的剩余豆子，并出生在其旁边
                                            // =========================================================

                                            let safeX = 1; // 默认后备坐标 X
                                            let safeY = 1; // 默认后备坐标 Y
                                            let foundSpawnPoint = false;

                                            // 1. 遍历队友的豆子地图 (npcBeans)
                                            // 从上到下，从左到右扫描
                                            for (let y = 1; y < npcBeans.y_length - 1; y++) {
                                                if (foundSpawnPoint) break; // 找到后立即停止外层循环

                                                for (let x = 1; x < npcBeans.x_length - 1; x++) {
                                                    // 2. 检查这里是否有豆子 (get返回0表示有豆子，返回1表示已被吃或空地)
                                                    // 注意：根据之前的逻辑，npcBeans.get(x,y) === 0 代表有豆子
                                                    if (npcBeans.get(x, y) === 0) {

                                                        // 3. 找到豆子后，检查该豆子上下左右是否有空地可以落脚
                                                        // 我们不能直接出生在豆子上（虽然也可以，但出生在旁边更符合“去吃”的感觉）
                                                        // 同时必须确保落脚点不是墙壁 (npcMap.get !== 1)

                                                        const neighbors = [
                                                            { dx: 0, dy: -1 }, // 上
                                                            { dx: -1, dy: 0 }, // 左
                                                            { dx: 1, dy: 0 },  // 右
                                                            { dx: 0, dy: 1 }   // 下
                                                        ];

                                                        for (let k = 0; k < neighbors.length; k++) {
                                                            let checkX = x + neighbors[k].dx;
                                                            let checkY = y + neighbors[k].dy;

                                                            // 检查落脚点是否是路 (不是墙壁)
                                                            if (npcMap.get(checkX, checkY) !== 1) {
                                                                safeX = checkX;
                                                                safeY = checkY;
                                                                foundSpawnPoint = true;
                                                                // console.log(`找到最近豆子于(${x},${y})，出生于(${safeX},${safeY})`);
                                                                break; // 跳出方向循环
                                                            }
                                                        }
                                                    }
                                                    if (foundSpawnPoint) break; // 跳出内层X循环
                                                }
                                            }

                                            // 如果没找到豆子（理论不可能）或者豆子被墙包围，会使用默认的 (1,1)
                                            // =========================================================

                                            player.coord = { x: safeX, y: safeY };
                                            const pos = npcMap.coord2position(safeX, safeY);
                                            player.x = pos.x;
                                            player.y = pos.y;

                                            // 【重要】帮助模式下，重置玩家的移动状态，防止瞬移时的惯性
                                            player.isAnimating = false;
                                            player.targetPos = null;

                                            stage.status = 1;
                                            waitBtn.onclick = null;
                                            helpBtn.onclick = null;
                                        };
                                    }
                                }
                            }
                        }
                        // ...
                    }
                });


                // ★★★【步骤 2】 左侧文字状态面板 (修改版) ★★★
                stage.createItem({
                    x: 50, // 左侧居中
                    y: 0,  // y由draw内部控制
                    draw: function (context) {
                        const now = Date.now();

                        // ===========================
                        // 1. 上方：玩家状态 (保持不变)
                        // ===========================
                        const isPlayerActive = (now - lastPlayerActionTime) < 2000;
                        const playerStatusText = isPlayerActive ? "活跃中" : "休息中";
                        const playerColor = isPlayerActive ? "#FFE600" : "#555555";
                        const playerLabelY = 180;

                        context.textAlign = 'center';
                        context.textBaseline = 'middle';

                        // 绘制 "玩家" 标签
                        context.font = 'bold 24px PressStart2P';
                        context.fillStyle = '#FFF';
                        context.fillText("玩家", this.x, playerLabelY);

                        // 绘制状态
                        context.font = isPlayerActive ? 'bold 26px PressStart2P' : 'bold 24px PressStart2P';
                        context.fillStyle = playerColor;
                        context.fillText(playerStatusText, this.x, playerLabelY + 40);


                        // ===========================
                        // 2. 下方：队友状态 (逻辑修改)
                        // ===========================
                        const npcLabelY = 500;

                        // 绘制 "队友" 标签
                        context.font = 'bold 24px PressStart2P';
                        context.fillStyle = '#FFF';
                        context.fillText("队友", this.x, npcLabelY);

                        // ★★★【新增】Solo 轮特殊显示 ★★★
                        if (isSoloRound) {
                            //如果是 Solo 轮，显示“获取个人额外奖励中”
                            // 使用金色 (#FFD700) 或橙色 (#FFA500) 突出“奖励”感
                            context.fillStyle = '#00FF00';

                            // 因为文字较长(9个字)，为了防止超出左侧区域，建议分成两行或者缩小字体
                            // 这里采用稍微缩小字体并分两行显示的方式
                            context.font = 'bold 16px "Microsoft YaHei", sans-serif'; // 使用微软雅黑以确保汉字清晰

                            context.fillText("获取个人", this.x, npcLabelY + 35);
                            context.fillText("额外奖励中...", this.x, npcLabelY + 60);

                        } else {
                            // === 原有的双人逻辑 ===
                            const isNPCActive = (now - lastNPCActionTime) < 2000;
                            const npcStatusText = isNPCActive ? "活跃中" : "休息中";
                            const npcColor = isNPCActive ? "#00FF00" : "#555555";

                            context.font = isNPCActive ? 'bold 26px PressStart2P' : 'bold 24px PressStart2P';
                            context.fillStyle = npcColor;
                            context.fillText(npcStatusText, this.x, npcLabelY + 40);
                        }
                    }
                });
                // ★★★【步骤 2 结束】★★★


                playerMap = stage.createMap({
                    x: COMMON_MAP_X,
                    y: PLAYER_MAP_Y, // 使用玩家地图 Y 坐标
                    data: JSON.parse(JSON.stringify(config['map'])), // 【修复】使用深拷贝创建独立的数据副本
                    cache: false,
                    draw: function (context) {
                        context.lineWidth = 2;
                        for (var j = 0; j < this.y_length; j++) {
                            for (var i = 0; i < this.x_length; i++) {
                                var value = this.get(i, j);
                                if (value) {
                                    var code = [0, 0, 0, 0];
                                    if (this.get(i + 1, j) && !(this.get(i + 1, j - 1) && this.get(i + 1, j + 1) && this.get(i, j - 1) && this.get(i, j + 1))) {
                                        code[0] = 1;
                                    }
                                    if (this.get(i, j + 1) && !(this.get(i - 1, j + 1) && this.get(i + 1, j + 1) && this.get(i - 1, j) && this.get(i + 1, j))) {
                                        code[1] = 1;
                                    }
                                    if (this.get(i - 1, j) && !(this.get(i - 1, j - 1) && this.get(i - 1, j + 1) && this.get(i, j - 1) && this.get(i, j + 1))) {
                                        code[2] = 1;
                                    }
                                    if (this.get(i, j - 1) && !(this.get(i - 1, j - 1) && this.get(i + 1, j - 1) && this.get(i - 1, j) && this.get(i + 1, j))) {
                                        code[3] = 1;
                                    }
                                    if (code.indexOf(1) > -1) {
                                        context.strokeStyle = value == 2 ? "#FFF" : config['wall_color'];
                                        var pos = this.coord2position(i, j);
                                        switch (code.join('')) {
                                            case '1100':
                                                context.beginPath();
                                                context.arc(pos.x + this.size / 2, pos.y + this.size / 2, this.size / 2, Math.PI, 1.5 * Math.PI, false);
                                                context.stroke();
                                                context.closePath();
                                                break;
                                            case '0110':
                                                context.beginPath();
                                                context.arc(pos.x - this.size / 2, pos.y + this.size / 2, this.size / 2, 1.5 * Math.PI, 2 * Math.PI, false);
                                                context.stroke();
                                                context.closePath();
                                                break;
                                            case '0011':
                                                context.beginPath();
                                                context.arc(pos.x - this.size / 2, pos.y - this.size / 2, this.size / 2, 0, .5 * Math.PI, false);
                                                context.stroke();
                                                context.closePath();
                                                break;
                                            case '1001':
                                                context.beginPath();
                                                context.arc(pos.x + this.size / 2, pos.y - this.size / 2, this.size / 2, .5 * Math.PI, 1 * Math.PI, false);
                                                context.stroke();
                                                context.closePath();
                                                break;
                                            default:
                                                var dist = this.size / 2;
                                                code.forEach(function (v, index) {
                                                    if (v) {
                                                        context.beginPath();
                                                        context.moveTo(pos.x, pos.y);
                                                        context.lineTo(pos.x - _COS[index] * dist, pos.y - _SIN[index] * dist);
                                                        context.stroke();
                                                        context.closePath();
                                                    }
                                                });
                                        }
                                    }
                                }
                            }
                        }
                    }
                });

                playerBeans = stage.createMap({
                    x: COMMON_MAP_X,
                    y: PLAYER_MAP_Y, // 使用玩家地图 Y 坐标
                    data: JSON.parse(JSON.stringify(config['map'])), // 【修复】使用深拷贝创建独立的数据副本
                    frames: 8,
                    draw: function (context) {
                        for (var j = 0; j < this.y_length; j++) {
                            for (var i = 0; i < this.x_length; i++) {
                                if (!this.get(i, j)) {
                                    var pos = this.coord2position(i, j);
                                    context.fillStyle = "#F5F5DC";
                                    if (config['goods'][i + ',' + j]) {
                                        context.fillRect(pos.x - 2, pos.y - 2, 4, 4);
                                    } else {
                                        context.fillRect(pos.x - 2, pos.y - 2, 4, 4);
                                    }
                                }
                            }
                        }
                    }
                });

                // 1. 先深拷贝一份原始地图数据
                const reflectedMapData = JSON.parse(JSON.stringify(config['map']));

                // 2. 使用 reverse() 方法将所有行进行垂直翻转
                reflectedMapData.reverse();

                if (!isSoloRound) {
                    // 只有非基线轮才创建 NPC 地图、NPC 豆子、队友状态文字
                    npcMap = stage.createMap({
                        x: COMMON_MAP_X,
                        y: NPC_MAP_Y, // 使用 NPC 地图 Y 坐标
                        data: reflectedMapData, // <-- 使用我们新创建的翻转数据
                        cache: false,
                        draw: function (context) {
                            context.lineWidth = 2;
                            for (var j = 0; j < this.y_length; j++) {
                                for (var i = 0; i < this.x_length; i++) {
                                    var value = this.get(i, j);
                                    if (value) {
                                        var code = [0, 0, 0, 0];
                                        if (this.get(i + 1, j) && !(this.get(i + 1, j - 1) && this.get(i + 1, j + 1) && this.get(i, j - 1) && this.get(i, j + 1))) {
                                            code[0] = 1;
                                        }
                                        if (this.get(i, j + 1) && !(this.get(i - 1, j + 1) && this.get(i + 1, j + 1) && this.get(i - 1, j) && this.get(i + 1, j))) {
                                            code[1] = 1;
                                        }
                                        if (this.get(i - 1, j) && !(this.get(i - 1, j - 1) && this.get(i - 1, j + 1) && this.get(i, j - 1) && this.get(i, j + 1))) {
                                            code[2] = 1;
                                        }
                                        if (this.get(i, j - 1) && !(this.get(i - 1, j - 1) && this.get(i + 1, j - 1) && this.get(i - 1, j) && this.get(i + 1, j))) {
                                            code[3] = 1;
                                        }
                                        if (code.indexOf(1) > -1) {
                                            context.strokeStyle = value == 2 ? "#FFF" : config['wall_color'];
                                            var pos = this.coord2position(i, j);
                                            switch (code.join('')) {
                                                case '1100':
                                                    context.beginPath();
                                                    context.arc(pos.x + this.size / 2, pos.y + this.size / 2, this.size / 2, Math.PI, 1.5 * Math.PI, false);
                                                    context.stroke();
                                                    context.closePath();
                                                    break;
                                                case '0110':
                                                    context.beginPath();
                                                    context.arc(pos.x - this.size / 2, pos.y + this.size / 2, this.size / 2, 1.5 * Math.PI, 2 * Math.PI, false);
                                                    context.stroke();
                                                    context.closePath();
                                                    break;
                                                case '0011':
                                                    context.beginPath();
                                                    context.arc(pos.x - this.size / 2, pos.y - this.size / 2, this.size / 2, 0, .5 * Math.PI, false);
                                                    context.stroke();
                                                    context.closePath();
                                                    break;
                                                case '1001':
                                                    context.beginPath();
                                                    context.arc(pos.x + this.size / 2, pos.y - this.size / 2, this.size / 2, .5 * Math.PI, 1 * Math.PI, false);
                                                    context.stroke();
                                                    context.closePath();
                                                    break;
                                                default:
                                                    var dist = this.size / 2;
                                                    code.forEach(function (v, index) {
                                                        if (v) {
                                                            context.beginPath();
                                                            context.moveTo(pos.x, pos.y);
                                                            context.lineTo(pos.x - _COS[index] * dist, pos.y - _SIN[index] * dist);
                                                            context.stroke();
                                                            context.closePath();
                                                        }
                                                    });
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    });

                    npcBeans = stage.createMap({
                        x: COMMON_MAP_X,
                        y: NPC_MAP_Y, // 使用 NPC 地图 Y 坐标
                        data: reflectedMapData, // <-- 使用我们新创建的翻转数据
                        frames: 8,
                        draw: function (context) {
                            for (var j = 0; j < this.y_length; j++) {
                                for (var i = 0; i < this.x_length; i++) {
                                    if (!this.get(i, j)) {
                                        var pos = this.coord2position(i, j);
                                        context.fillStyle = "#F5F5DC";
                                        if (config['goods'][i + ',' + j]) {
                                            context.fillRect(pos.x - 2, pos.y - 2, 4, 4);
                                        } else {
                                            context.fillRect(pos.x - 2, pos.y - 2, 4, 4);
                                        }
                                    }
                                }
                            }
                        }
                    });



                    // 团队总分+轮次
                    stage.createItem({
                        x: 690,
                        y: 250,
                        draw: function (context) {
                            // --- 【核心修改点】 开始 ---
                            // 1. 计算团队总分
                            var teamScore = player.score + npcRoundScore;

                            // 2. 显示 "团队吃豆" 标签
                            context.font = 'bold 24px PressStart2P';
                            context.textAlign = 'left';
                            context.textBaseline = 'bottom';
                            context.fillStyle = '#47bef9ff'; // 使用蓝色作为团队分数颜色
                            context.fillText('团队吃豆', this.x, this.y);

                            // 3. 显示团队总分数值
                            context.font = '24px PressStart2P';
                            context.textAlign = 'left';
                            context.textBaseline = 'top';
                            context.fillStyle = '#FFF';
                            context.fillText(teamScore, this.x + 12, this.y + 10);
                            // --- 【核心修改点】 结束 ---

                            // 保留 "轮次" 的显示，并调整其位置
                            context.font = 'bold 24px PressStart2P';
                            context.textAlign = 'left';
                            context.textBaseline = 'bottom';
                            context.fillStyle = 'rgba(212, 237, 255, 1)';
                            context.fillText('轮次', this.x, this.y - 200);

                            context.font = '24px PressStart2P';
                            context.textAlign = 'left';
                            context.textBaseline = 'top';
                            context.fillStyle = '#FFF';
                            context.fillText(stage.roundNumber, this.x + 12, this.y + 10 - 200);
                        }
                    });


                    // 团队剩余豆数
                    stage.createItem({
                        // 【修改】调整 x 坐标，使其与上方的“轮次”等信息左对齐
                        x: 690,
                        y: 320,
                        draw: function (context) {
                            // 【核心修改】用纯文本方式重绘
                            // 【核心修改】计算并显示团队总剩余豆数
                            const playerRemaining = totalBeans - player.score;
                            const npcRemaining = totalBeans - npcRoundScore;
                            teamRemainingBeans = playerRemaining + npcRemaining;
                            // 1. 设置统一的字体和对齐方式
                            const baseFont = '24px PressStart2P'; // 普通字体
                            const boldFont = 'bold 24px PressStart2P'; // 加粗字体
                            context.textAlign = 'left';
                            context.textBaseline = 'left'; // 使用 middle 使垂直对齐更精确

                            // 2. 定义并绘制文字标签 (例如 "剩余: ")
                            const label = '剩余豆数 ';
                            context.font = boldFont;
                            context.fillStyle = '#47bef9ff'; // 使用与“团队吃豆”相同的蓝色以保持风格统一
                            context.fillText(label, this.x, this.y);

                            // 3. 测量文字标签的宽度
                            const labelWidth = context.measureText(label).width;

                            // 4. 在标签后面紧接着绘制剩余豆子的数量
                            context.fillStyle = '#FFF'; // 将数字设置为白色
                            context.font = baseFont;
                            context.fillText(teamRemainingBeans, this.x + 10, this.y + labelWidth / 4 + 10);
                        }
                    });

                    //npc 角色
                    for (var i = 0; i < 1; i++) {
                        const npcSpeedForThisRound = participantSpeedSequence[index] || 1.0;
                        // 【新增】为 NPC 查找一个安全的出生点
                        let safeNpcSpawnPoint = null;
                        // 从一个推荐的区域开始寻找 (例如：从右上方向左下)
                        for (let y = 6; y < npcMap.y_length; y++) {
                            for (let x = npcMap.x_length - 2; x > 0; x--) {
                                // 检查 npcMap (翻转后的地图) 上的点是否为路径 (值为0)
                                if (npcMap.get(x, y) === 0) {
                                    safeNpcSpawnPoint = { x: x, y: y };
                                    break; // 找到后跳出内层循环
                                }
                            }
                            if (safeNpcSpawnPoint) {
                                break; // 找到后跳出外层循环
                            }
                        }

                        // 如果没有找到任何安全点 (地图全被堵死)，给一个默认值以防程序崩溃
                        if (!safeNpcSpawnPoint) {
                            safeNpcSpawnPoint = { x: 1, y: 1 };
                            console.warn(`第 ${index + 1} 关未找到安全的NPC出生点，使用默认值 (1,1)`);
                        }
                        //npc 角色
                        stage.createItem({
                            width: 30,
                            height: 30,
                            orientation: 3,
                            color: _COLOR[i],
                            location: npcMap,
                            coord: npcSpawnPoint,
                            vector: npcSpawnPoint,
                            type: 2,
                            frames: 10,
                            speed: npcSpeedForThisRound,
                            targetBean: null,
                            timeout: Math.floor(Math.random() * 120),
                            status: 1,
                            _id: i,
                            path: [],
                            startDelay: Math.floor(Math.random() * 30) + 90,
                            active: false,

                             // --- 【新增】拟人化停顿相关变量 ---
                            pauseDelay: 0,             // 当前还需要停顿的帧数
                            stepCounter: 0,            // 距离上次随机停顿走了几步
                            hasPausedForCurrentStep: false, // 标记当前这一步是否已经触发过停顿

                            // --- 【新增】统计数据 ---
                            stats_pauseCount: 0,       // 本局总共停顿了几次
                            stats_pauseDurationFrames: 0, // 本局总共停顿了多少帧
                            
                            stepsUntilLongPause: Math.floor(Math.random() * 10) + 14, // 设定目标：走14-23步后触发一次长停顿

                            update: function () {
                                // 如果NPC任务已完成，则不执行任何更新
                                if (npcTaskComplete) {
                                    return;
                                }

                                // --- 【新增】处理停顿倒计时 ---
                                if (this.pauseDelay > 0) {
                                    this.pauseDelay--;
                                    this.stats_pauseDurationFrames++; // 统计停顿时间
                                    return; // ★★★ 关键：如果处于停顿状态，直接返回，不执行移动逻辑
                                }

                                if (!this.active) {
                                    if (this.startDelay > 0) {
                                        this.startDelay--;
                                        return;
                                    } else {
                                        this.active = true;
                                        if (typeof logGameEvent === 'function') {
                                            logGameEvent('NPCStateChange', { npcId: this._id, newState: 'activated' });
                                        }
                                    }
                                }
                                if (this.active && this.vector) {
                                    const targetPos = npcMap.coord2position(this.vector.x, this.vector.y);
                                    const dx = targetPos.x - this.x;
                                    const dy = targetPos.y - this.y;
                                    const dist = Math.sqrt(dx * dx + dy * dy);
                                    if (dist > this.speed) {
                                        this.x += (dx / dist) * this.speed;
                                        this.y += (dy / dist) * this.speed;
                                        // NPC正在移动，更新活跃时间
                                        lastNPCActionTime = Date.now();
                                    } else {
                                        this.x = targetPos.x;
                                        this.y = targetPos.y;
                                        this.coord.x = this.vector.x;
                                        this.coord.y = this.vector.y;
                                    }
                                    const newCoord = npcMap.position2coord(this.x, this.y);
                                    this.coord.x = newCoord.x;
                                    this.coord.y = newCoord.y;
                                    this.coord.offset = Math.abs(this.x - npcMap.coord2position(newCoord.x, newCoord.y).x) +
                                        Math.abs(this.y - npcMap.coord2position(newCoord.x, newCoord.y).y);
                                }
                                if (this.status == 3 && !this.timeout) {
                                    this.status = 1;
                                }

                                // 当 NPC 到达格子中心 (offset === 0) 时进行决策
                                if (this.coord.offset === 0) {
                                    var pos = npcMap.coord2position(this.coord.x, this.coord.y);
                                    this.x = pos.x;
                                    this.y = pos.y;

                                    // 吃豆逻辑
                                    if (!npcBeans.get(this.coord.x, this.coord.y)) {
                                        npcBeans.set(this.coord.x, this.coord.y, 1);
                                        npcRoundScore++;
                                        teamRemainingBeans--;
                                        // (吃豆日志逻辑省略，保持原有即可)
                                        if (typeof logGameEvent === 'function') {
                                            logGameEvent('NPCBeanEaten', {
                                                npcId: this._id,
                                                position: { x: this.coord.x, y: this.coord.y },
                                                npcRoundScore: npcRoundScore,
                                                teamRemainingBeans: teamRemainingBeans,
                                                timestamp: Date.now()
                                            });
                                        }
                                        // ★★★【核心修改开始】NPC完成任务后的决策模拟 ★★★
                                        if (!npcTaskComplete && npcRoundScore >= beansToWin) {
                                            npcTaskComplete = true; // 标记NPC任务完成

                                            // 检查是否已经触发过决策流程，并且玩家还没完成任务
                                            // 如果玩家也完成了(比如几乎同时)，就不弹这个了，直接结算
                                            if (!npcDecisionTriggered && !playerTaskComplete) {
                                                npcDecisionTriggered = true;

                                                // 1. 暂停游戏
                                                stage.status = 2;

                                                // 2. 显示遮罩
                                                const decisionModal = document.getElementById('npcDecisionModal');
                                                if (decisionModal) {
                                                    decisionModal.style.display = 'flex';
                                                }

                                                // 3. 记录日志：决策开始
                                                if (typeof logGameEvent === 'function') {
                                                    logGameEvent('NPCDecisionStart', { round: stage.roundNumber });
                                                }

                                                // 4. 计算随机等待时间 (2000ms 到 5000ms)
                                                const decisionTime = Math.floor(Math.random() * 3000) + 2000;

                                                // 5. 设置定时器恢复游戏
                                                setTimeout(() => {
                                                    // 隐藏遮罩
                                                    if (decisionModal) {
                                                        decisionModal.style.display = 'none';
                                                    }

                                                    // 恢复游戏运行
                                                    stage.status = 1;

                                                    // 记录日志：决策结束（选择了等待）
                                                    if (typeof logGameEvent === 'function') {
                                                        logGameEvent('NPCDecisionEnd', {
                                                            round: stage.roundNumber,
                                                            decision: 'wait', // 这里固定为 wait，因为NPC实际上就停在原地了
                                                            duration: decisionTime
                                                        });
                                                    }

                                                    // 注意：
                                                    // 游戏恢复后，NPC 的 update 会再次运行。
                                                    // 但因为 npcTaskComplete 已经是 true，
                                                    // NPC update 函数开头的 if (npcTaskComplete) return; 会拦截执行。
                                                    // 所以 NPC 会自然地停在原地，看起来就像选择了“等待”。

                                                }, decisionTime);
                                            }
                                            // 如果玩家已经完成了，或者不需要触发决策显示，直接记录完成事件
                                            else {
                                                if (typeof logGameEvent === 'function') {
                                                    logGameEvent('NPCTaskComplete', { round: stage.roundNumber, beansEaten: npcRoundScore, timestamp: Date.now() });
                                                }
                                            }
                                        }
                                        // ★★★【核心修改结束】★★★

                                    }

                                    if (this.status == 1 && !this.timeout) {
                                        // 1. 优先检查传送门 (逻辑保持不变)
                                        let portalBeanTarget = null;
                                        const currentX = this.coord.x;
                                        const currentY = this.coord.y;
                                        const npcMapWidth = npcMap.x_length;

                                        if (currentX === 0 && npcMap.get(currentX, currentY) < 1) {
                                            const targetBeanX = npcMapWidth - 2;
                                            if (!npcBeans.get(targetBeanX, currentY)) {
                                                portalBeanTarget = { x: targetBeanX, y: currentY };
                                            }
                                        }
                                        else if (currentX === npcMapWidth - 1 && npcMap.get(currentX, currentY) < 1) {
                                            const targetBeanX = 1;
                                            if (!npcBeans.get(targetBeanX, currentY)) {
                                                portalBeanTarget = { x: targetBeanX, y: currentY };
                                            }
                                        }

                                        if (portalBeanTarget) {
                                            this.targetBean = portalBeanTarget;
                                            this.path = [];
                                        }

                                        // 2. 路径规划 (逻辑保持不变)
                                        if (!this.path || this.path.length === 0) {
                                            let beanCoords = [];
                                            for (let y = 0; y < npcBeans.data.length; y++) {
                                                for (let x = 0; x < npcBeans.data[y].length; x++) {
                                                    if (!npcBeans.get(x, y)) {
                                                        beanCoords.push({ x: x, y: y });
                                                    }
                                                }
                                            }
                                            if (beanCoords.length > 0) {
                                                let shortestPath = [];
                                                let minPathLength = Infinity;
                                                var new_npcMap = JSON.parse(JSON.stringify(npcMap.data).replace(/2/g, 0));

                                                beanCoords.forEach(bean => {
                                                    const currentPath = npcMap.finder({
                                                        map: new_npcMap,
                                                        start: this.coord,
                                                        end: bean,
                                                        type: 'path'
                                                    });
                                                    if (currentPath.length > 0 && currentPath.length < minPathLength) {
                                                        minPathLength = currentPath.length;
                                                        shortestPath = currentPath;
                                                    }
                                                });
                                                this.path = shortestPath;
                                                if (this.path.length > 0) {
                                                    this.targetBean = this.path[this.path.length - 1];
                                                } else {
                                                    this.targetBean = null;
                                                }
                                            } else {
                                                this.path = [];
                                                this.targetBean = null;
                                            }
                                        }

                                        // ★★★【核心修改】★★★ 拟人化停顿逻辑

                                        // ★★★【核心修改】★★★ 拟人化停顿 + 摆烂逻辑

                                        if (this.path && this.path.length > 0) {

                                            // 预览下一步
                                            const nextStepPreview = this.path[0];

                                            // 1. 判断是否是传送 (传送不停顿)
                                            const isPortal = Math.abs(nextStepPreview.x - this.coord.x) > 1;

                                            // 如果不是传送，且当前这一步还没有执行过停顿
                                            if (!isPortal && !this.hasPausedForCurrentStep) {

                                                this.stepCounter++; // 步数 +1
                                                let delayFrames = 2; // 默认为微小停顿

                                                // ==========================================
                                                // ★★★ 新增：判断是否为“摆烂”轮次 ★★★
                                                // ==========================================
                                                let isSlackingRound = false;
                                                const currentR = stage.roundNumber; // 获取当前轮次
                                                const currentCond = ruleCondition;  // 获取当前组别 (1, 2, 3)

                                                if (currentCond === 1 && (currentR >= 2 && currentR <= 4)) {
                                                    isSlackingRound = true; // 前期摆烂组
                                                } else if (currentCond === 2 && (currentR >= 5 && currentR <= 7)) {
                                                    isSlackingRound = true; // 中期摆烂组
                                                } else if (currentCond === 3 && (currentR >= 8 && currentR <= 10)) {
                                                    isSlackingRound = true; // 后期摆烂组
                                                }
                                                // ==========================================

                                                // --- 逻辑 A: 检查是否触发“长停顿” ---
                                                if (this.stepCounter >= this.stepsUntilLongPause) {
                                                    
                                                    if (isSlackingRound) {
                                                        // ★★★ 摆烂逻辑：停顿 3-5 秒 ★★★
                                                        // 60帧 = 1秒，所以 3秒=180帧, 5秒=300帧
                                                        // Math.random() * 120 生成 0-119，加上 180 变成 180-299
                                                        delayFrames = Math.floor(Math.random() * 300) + 180;
                                                        console.log(`[Round ${currentR}] NPC触发摆烂停顿: ${(delayFrames/60).toFixed(2)}秒`);
                                                    } else {
                                                        // 正常逻辑：普通发呆 (0.08 - 0.15秒)
                                                        delayFrames = Math.floor(Math.random() * 5) + 4; 
                                                    }

                                                    // 重置计数器
                                                    this.stepCounter = 0;
                                                    // 随机生成下一次长停顿的步数目标 (10到23步之间)
                                                    this.stepsUntilLongPause = Math.floor(Math.random() * 14) + 9;
                                                }
                                                else {
                                                    // --- 逻辑 B: 基础微停 + 转弯微停 (保持不变) ---
                                                    let nextOrientation = this.orientation;
                                                    if (nextStepPreview.x > this.coord.x) nextOrientation = 0;
                                                    else if (nextStepPreview.x < this.coord.x) nextOrientation = 2;
                                                    else if (nextStepPreview.y > this.coord.y) nextOrientation = 1;
                                                    else if (nextStepPreview.y < this.coord.y) nextOrientation = 3;

                                                    const isTurning = (nextOrientation !== this.orientation);

                                                    if (isTurning) {
                                                        delayFrames += Math.floor(Math.random() * 4);
                                                    }
                                                }

                                                // 应用计算出的停顿时间
                                                this.pauseDelay = delayFrames + Math.floor(Math.random() * 3);

                                                this.hasPausedForCurrentStep = true; // 标记已处理
                                                this.stats_pauseCount++; // 记入统计

                                                return; // ★★★ 关键：中断，进入停顿状态
                                            }

                                            // --- 执行实际移动 (只有当 pauseDelay 归零后才会执行到这里) ---
                                            const nextStep = this.path.shift();
                                            this.hasPausedForCurrentStep = false; // 重置标记

                                            if (Math.abs(nextStep.x - this.coord.x) > 1) {
                                                // 传送逻辑
                                                this.coord = { x: nextStep.x, y: nextStep.y };
                                                const pos = npcMap.coord2position(this.coord.x, this.coord.y);
                                                this.x = pos.x;
                                                this.y = pos.y;
                                                this.vector = null;
                                            } else {
                                                // 正常移动
                                                this.vector = nextStep;
                                            }
                                        }
                                    }

                                    // 确定朝向 (保持不变)
                                    if (this.vector) {
                                        if (this.vector.x > this.coord.x) {
                                            this.orientation = 0;
                                        } else if (this.vector.x < this.coord.x) {
                                            this.orientation = 2;
                                        } else if (this.vector.y > this.coord.y) {
                                            this.orientation = 1;
                                        } else if (this.vector.y < this.coord.y) {
                                            this.orientation = 3;
                                        }
                                    }
                                }
                            },
                            draw: function (context) {
                                // 保持 NPC 的绿色
                                context.fillStyle = '#20E100';
                                context.beginPath();

                                // --- 【核心修改】复制玩家的平滑动画算法 ---

                                // 1. 获取动画帧数配置
                                const totalFrames = this.frames; // 默认为 10
                                const halfFrames = totalFrames / 2;

                                // 2. 计算当前时间点对应的动画状态 (三角波计算)
                                // (this.times * 5) 这个系数决定了嘴巴开合的频率，保持和玩家一致
                                const t = Math.abs(halfFrames - ((this.times * 5) % totalFrames));

                                // 3. 计算嘴巴张开的角度
                                // 0.25 * PI 是 45度 (最大张角)
                                // 0.01 * PI 是 闭合状态
                                const mouthAngle = 0.25 - (t / halfFrames) * 0.24;

                                // 4. 绘制圆弧 (吃豆人的身体)
                                // .5 * this.orientation 决定了开口的方向 (上下左右)
                                context.arc(this.x, this.y, this.width / 2, (.5 * this.orientation + mouthAngle) * Math.PI, (.5 * this.orientation - mouthAngle) * Math.PI, false);

                                context.lineTo(this.x, this.y);
                                context.closePath();
                                context.fill();
                            }
                        });
                    }
                    items = stage.getItemsByType(2);// 获取所有 NPC

                } else {
                    // === Round 0 特殊显示 ===
                    // 在右侧显示 "基线测试阶段" 或 "个人得分"
                    stage.createItem({
                        x: 750, y: 150,
                        draw: function (context) {
                            context.font = 'bold 20px PressStart2P';
                            context.fillStyle = '#FFF';
                            context.fillText('额外奖励', this.x, this.y);

                            context.font = '16px PressStart2P';
                            context.fillStyle = '#FFE600';
                            context.fillText('当前得分: ' + player.score, this.x, this.y + 40);

                            context.fillStyle = '#AAA';
                            context.fillText('请尽快吃完', this.x, this.y + 80);
                            context.fillText('为自己积累额外奖励！', this.x, this.y + 110);
                        }
                    });

                    // 确保 NPC 相关的变量不为 undefined 以免报错，或者在调用处加检查
                    npcRoundScore = 0; // 基线轮队友得分为0
                    teamRemainingBeans = 999; // 防止触发 teamRemainingBeans <= 0 的逻辑 (虽然我们有 isSoloRound 保护)
                }

                // ... 这是修改后的代码 ...
                player = stage.createItem({
                    width: 30,
                    height: 30,
                    type: 1,
                    location: playerMap,     // 【核心修改】关联到玩家地图
                    visible: true,
                    coord: { x: 13.5, y: 12 }, // 【核心修改】修正初始 Y 坐标
                    orientation: 2,
                    speed: 1,
                    score: 0,
                    frames: 10,
                    moving: false,
                    // 【新增】动画控制属性，与教学关卡一致
                    isAnimating: false,
                    targetPos: null,
                    animSpeed: 2.0, // 动画移动速度，可以调整这个值来改变移动快慢

                    // 【修改】重写 update 方法，使其处理动画而不是连续移动
                    update: function () {
                        // 【修改】如果正在等待，则完全不更新
                        if (this.isWaiting) {
                            return;
                        }
                        // 注意：删除了 "if (playerTaskComplete)" 的判断，因为即使完成了，如果是 Help 模式也要更新

                        // 如果正在播放移动动画
                        if (this.isAnimating && this.targetPos) {
                            let dx = this.targetPos.x - this.x;
                            let dy = this.targetPos.y - this.y;
                            let distance = Math.sqrt(dx * dx + dy * dy);

                            if (distance < this.animSpeed) {
                                this.x = this.targetPos.x;
                                this.y = this.targetPos.y;

                                // --- 【核心修改】确定当前是在哪张地图上 ---
                                // 如果是帮助模式，使用 npcMap；否则使用 playerMap
                                const currentMap = this.isHelping ? npcMap : playerMap;
                                const currentBeans = this.isHelping ? npcBeans : playerBeans;

                                // 更新坐标
                                this.coord = currentMap.position2coord(this.x, this.y);
                                const tileX = this.coord.x;
                                const tileY = this.coord.y;

                                if (typeof logGameEvent === 'function') {
                                    logGameEvent('PlayerMoveComplete', {
                                        position: { x: tileX, y: tileY },
                                        map: this.isHelping ? 'npc' : 'player',
                                        timestamp: Date.now()
                                    });
                                }

                                // --- 【核心修改】吃豆判定逻辑 ---
                                // 检查 currentBeans (当前所在地图的豆子)
                                if (!currentBeans.get(tileX, tileY)) { // 如果该位置是 0 (有豆子)
                                    const eatTimestamp = Date.now();

                                    currentBeans.set(tileX, tileY, 1); // 标记为已吃 (设为 1)

                                    // 吃豆加分
                                    if (this.isHelping) {
                                        // 如果在帮 NPC 吃，分数算给 NPC 还是团队？
                                        // 通常算入 NPC 得分或者仅减少剩余豆数。
                                        // 这里我们为了逻辑简单，算入 NPC 得分，体现“帮助”
                                        npcRoundScore++;
                                    } else {
                                        // 吃自己的豆
                                        this.score++;
                                    }

                                    _SCORE++; // 全局分数
                                    teamRemainingBeans--; // 团队剩余豆数 -1

                                    // 记录日志
                                    if (typeof logGameEvent === 'function') {
                                        logGameEvent('PlayerBeanEaten', {
                                            position: { x: tileX, y: tileY },
                                            isHelping: this.isHelping,
                                            teamRemainingBeans: teamRemainingBeans,
                                            timestamp: eatTimestamp
                                        });
                                    }
                                }

                                this.isAnimating = false;
                                this.targetPos = null;

                            } else {
                                this.x += (dx / distance) * this.animSpeed;
                                this.y += (dy / distance) * this.animSpeed;
                            }
                        }
                    },
                    draw: function (context) {
                        context.fillStyle = '#FFE600';
                        context.beginPath();
                        if (stage.status != 3) {
                            // 【修改】让吃豆人动画在移动时更明显
                            // ... 这是修改后的代码 ...
                            // 【核心修改】创建平滑、连续的嘴部开合动画，不再依赖于移动状态
                            const totalFrames = this.frames;
                            const halfFrames = totalFrames / 2;
                            // 乘以2让NPC的动画速度和玩家保持一致
                            const t = Math.abs(halfFrames - ((this.times * 5) % totalFrames));
                            // 将最大张角也设为90度 (0.25)
                            const mouthAngle = 0.25 - (t / halfFrames) * 0.24;

                            context.arc(this.x, this.y, this.width / 2, (.5 * this.orientation + mouthAngle) * Math.PI, (.5 * this.orientation - mouthAngle) * Math.PI, false);
                        } else {
                            if (stage.timeout) {
                                context.arc(this.x, this.y, this.width / 2, (.5 * this.orientation + 1 - .02 * stage.timeout) * Math.PI, (.5 * this.orientation - 1 + .02 * stage.timeout) * Math.PI, false);
                            }
                        }
                        context.lineTo(this.x, this.y);
                        context.closePath();
                        context.fill();
                    }
                });

                // 【新增】用于显示等待信息的 Item
                stage.createItem({
                    // 位置在右侧信息栏下方
                    x: game.width - 270, // 确保使用动态坐标以适应画布宽度
                    y: 520,
                    draw: function (context) {
                        context.font = 'italic bold 28px "Microsoft YaHei"';
                        context.textAlign = 'left';
                        context.textBaseline = 'left';
                        context.fillStyle = '#a66bffff'; // 醒目的紫色

                        // 【核心修改】定义一个行高，用于控制两行文字的垂直间距
                        const lineHeight = 35;

                        // 条件1: 玩家完成，等待队友
                        if (playerTaskComplete && !npcTaskComplete) {
                            // 将文本分成两行来绘制
                            context.fillText('您的任务已完成', this.x, this.y);
                        }
                        // 条件2: 队友完成，等待玩家
                        else if (npcTaskComplete && !playerTaskComplete) {
                            // 将文本分成两行来绘制
                            context.fillText('您队友的任务已完成', this.x, this.y);

                        }
                        // 如果两个人都完成了，或者都没完成，则不显示任何文字。
                    }
                });
                // ... 这是修改后的代码 ...
                var keyPressed = false;
                stage.bind('keydown', function (e) {
                    // ★★★【新增 3】 只要有按键，就更新玩家活跃时间 ★★★
                    lastPlayerActionTime = Date.now();
                    // ★★★【新增结束】★★★
                    // 【修改】如果正在动画、任务完成或弹窗显示，则忽略按键
                    // 【修改】如果正在等待，禁止操作
                    if (player.isAnimating || player.isWaiting || document.getElementById('missionPopup').style.display === 'block') {
                        return;
                    }

                    // 类似于教学关卡的 handleMove 函数
                    const handleMove = (dx, dy, orientation) => {
                        const currentMap = player.isHelping ? npcMap : playerMap;
                        const currentBeans = player.isHelping ? npcBeans : playerBeans;
                        const currentCoord = currentMap.position2coord(player.x, player.y);
                        const nextX = currentCoord.x + dx;
                        const nextY = currentCoord.y + dy;
                        const nextValue = currentMap.get(nextX, nextY);

                        if (nextValue === 1) { // 撞墙
                            return;
                        }

                        player.orientation = orientation;

                        if (nextValue < 0) { // 传送门
                            playerMoveCount++;
                            let newX = (nextX < 0) ? currentMap.x_length - 1 : 0;
                            player.coord = { x: newX, y: nextY };
                            const newPos = currentMap.coord2position(newX, nextY);
                            player.x = newPos.x;
                            player.y = newPos.y;

                            if (typeof logGameEvent === 'function') {
                                logGameEvent('PlayerPortal', {
                                    from: { x: currentCoord.x, y: currentCoord.y },
                                    to: player.coord,
                                    timestamp: Date.now()
                                });
                            }


                            // 【核心修复】在瞬移后，立即检查并执行吃豆逻辑
                            const tileX = player.coord.x;
                            const tileY = player.coord.y;
                            if (!currentBeans.get(tileX, tileY)) {
                                currentBeans.set(tileX, tileY, 1);

                                if (player.isHelping) {
                                    npcRoundScore++;
                                } else {
                                    player.score++;
                                }
                                _SCORE++;
                                teamRemainingBeans--;

                                if (!playerTaskComplete && player.score >= beansToWin) {
                                    playerTaskComplete = true;
                                    if (typeof logGameEvent === 'function') {
                                        logGameEvent('PlayerTaskComplete', { round: stage.roundNumber, beansEaten: player.score, timestamp: Date.now() });
                                    }
                                }

                                if (typeof logGameEvent === 'function') {
                                    logGameEvent('PlayerBeanEaten', {
                                        position: { x: tileX, y: tileY },
                                        isPowerPellet: isPowerPellet,
                                        playerRoundScore: player.score,
                                        teamRemainingBeans: teamRemainingBeans,
                                        timestamp: eatTimestamp
                                    });
                                }
                            }
                            // 【修复结束】

                            // 传送后不需要动画，标记按键已处理
                            keyPressed = true;

                            if (typeof logGameEvent === 'function') {
                                logGameEvent('PlayerMoveComplete', {
                                    position: { x: player.coord.x, y: player.coord.y },
                                    timestamp: portalTimestamp
                                });
                            }

                        } else { // 正常移动
                            playerMoveCount++;
                            // 计算目标像素位置
                            player.targetPos = currentMap.coord2position(nextX, nextY);
                            player.isAnimating = true;
                            keyPressed = true;
                        }
                    };

                    if (!keyPressed) {
                        let isDirectionKey = false;
                        let requestedOrientation = -1;

                        switch (e.keyCode) {
                            case 13: // 回车键逻辑保持不变
                                if (stage.status == 0) {
                                    stage.status = 1;
                                } else if (stage.status == 2) {
                                    stage.status = 0;
                                    stage.init();
                                }
                                break;
                            case 37: // 左
                                handleMove(-1, 0, 2);
                                requestedOrientation = 2;
                                isDirectionKey = true;
                                break;
                            case 38: // 上
                                handleMove(0, -1, 3);
                                requestedOrientation = 3;
                                isDirectionKey = true;
                                break;
                            case 39: // 右
                                handleMove(1, 0, 0);
                                requestedOrientation = 0;
                                isDirectionKey = true;
                                break;
                            case 40: // 下
                                handleMove(0, 1, 1);
                                requestedOrientation = 1;
                                isDirectionKey = true;
                                break;
                        }

                        if (isDirectionKey) {
                            e.preventDefault();
                        }

                        // 日志记录逻辑保持不变
                        if (requestedOrientation !== -1) {
                            const inputTimestamp = Date.now();
                            if (typeof logGameEvent === 'function') {
                                logGameEvent('PlayerInput', {
                                    key: e.key || e.code || e.keyCode,
                                    requestedOrientation: requestedOrientation,
                                    timestamp: inputTimestamp
                                });
                            }
                        }
                    }
                });
                stage.bind('keyup', function (e) {
                    if (e.keyCode >= 37 && e.keyCode <= 40) {
                        keyPressed = false;
                    }
                });
            });
        })();

        // ============================================================
        // 【新增】 正式合作开始告知页 (插入在 Round 0 和 Round 1 之间)
        // ============================================================
        (function () {
            var stage = game.createStage();
            coopIntroStageIndex = stage.index; // 记录这个页面的索引

            stage.createItem({
                x: game.width / 2,
                y: game.height * 0.3,
                draw: function (context) {
                    // 标题
                    context.font = 'bold 30px "Microsoft YaHei", sans-serif';
                    context.fillStyle = '#FFE600'; // 亮蓝色
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText('个人额外奖励阶段结束', this.x, this.y);

                    // 副标题
                    context.font = '24px "Microsoft YaHei", sans-serif';
                    context.fillStyle = '#ffffffff';
                    context.fillText('接下来，进入双人正式合作阶段。', this.x, this.y + 80);

                    // 说明文字
                    context.font = '24px "Microsoft YaHei", sans-serif';
                    context.fillStyle = '#ffffffff';
                    context.fillText('游戏将随机进行 9 ~ 12 轮，您的总收益取决于团队的总收益。', this.x, this.y + 150);

                    // 闪烁的按键提示
                    if (Math.floor(Date.now())) {
                        context.font = '20px "Microsoft YaHei", sans-serif';
                        context.fillStyle = '#AAA'; // 金色
                        context.fillText('请按 [Enter] 键开始第 1 轮', this.x, game.height * 0.8);
                    }
                }
            });

            // 绑定按键
            stage.bind('keydown', function (e) {
                if (e.keyCode === 13) { // Enter 键
                    // 设置跳转目标：去往 Round 1
                    // 关卡索引逻辑：Title=0, Demo=1, Round0=2, Round1=3
                    // 所以我们要去 stage index 3
                    currentRoundSummaryData.nextStageIndexToGoTo = 3;
                    currentRoundSummaryData.isLastGameRound = false;

                    // 设置加载文案
                    if (typeof loadingText !== 'undefined') loadingText.textContent = '正在加载第 1 轮...';

                    // 调用加载屏进行平滑过渡
                    showLoadingScreen();
                }
            });
        })();

        // ============================================================
        // ============================================================
        // ============================================================
        // 【Index 12】 规则教学与测试页 (固定布局 + 沉浸式底部导航版)
        // ============================================================
        (function () {
            var stage = game.createStage();
            ruleTutorialStageIndex = stage.index;

            var showQuiz = false;
            var ruleStep = 0; // 0:初始, 1:公式, 2:文字, 3:举例

            stage.init = function () {
                this.status = 1;
                showQuiz = false;
                ruleStep = 0;

                if (document.getElementById('mainGameTitle')) {
                    document.getElementById('mainGameTitle').style.display = 'none';
                }

                if (typeof logGameEvent === 'function') {
                    logGameEvent('RuleTutorialStart', { condition: ruleCondition });
                }

                // 初始化显示
                showRuleOverlay();
                updateStepDisplay();
                // 确保显示
                const overlay = document.getElementById('rule-overlay');
                if (overlay) {
                    overlay.style.transition = 'opacity 0.5s ease';
                    overlay.style.opacity = '1';
                }
            };

            stage.createItem({
                x: 0, y: 0,
                draw: function (context) { }
            });

            // 绑定按键
            stage.bind('keydown', function (e) {
                // Enter (前进)
                if (e.keyCode === 13 && !showQuiz) {
                    if (ruleStep < 3) {
                        ruleStep++;
                        updateStepDisplay();
                    } else {
                        startQuizTransition();
                    }
                }
                // Left Arrow / Backspace (后退)
                if ((e.keyCode === 37 || e.keyCode === 8) && !showQuiz) {
                    if (ruleStep > 0) {
                        ruleStep--;
                        updateStepDisplay();
                    }
                }
            });

            // 丝滑过渡逻辑
            function startQuizTransition() {
                showQuiz = true;
                const overlay = document.getElementById('rule-overlay');
                if (overlay) overlay.style.opacity = '0';

                setTimeout(() => {
                    if (overlay) overlay.style.display = 'none';
                    openQuizModal();
                }, 500);
            }

            // --- 辅助函数：应用样式 ---
            function applyStyles(el, styles) {
                for (const prop in styles) {
                    el.style[prop] = styles[prop];
                }
            }

            // --- 核心状态显示控制 ---
            function updateStepDisplay() {
                const formulaEl = document.getElementById('rule-formula');
                const descEl = document.getElementById('rule-description');
                const exampleEl = document.getElementById('rule-example-container');
                const footerHint = document.getElementById('rule-footer-hint-text');
                const backBtn = document.getElementById('rule-back-btn');

                // 样式常量
                const visibleStyle = { opacity: '1', transform: 'translateY(0)', display: 'block' };
                const hiddenStyle = { opacity: '0', transform: 'translateY(20px)', display: 'none' };

                // 1. 公式
                if (formulaEl) {
                    if (ruleStep >= 1) applyStyles(formulaEl, visibleStyle);
                    else applyStyles(formulaEl, hiddenStyle);
                }

                // 2. 描述
                if (descEl) {
                    if (ruleStep === 2) {
                        applyStyles(descEl, visibleStyle);
                    } else if (ruleStep > 2) {
                        // 隐退
                        descEl.style.opacity = '0';
                        descEl.style.transform = 'translateY(-20px)';
                        setTimeout(() => {
                            if (ruleStep > 2) descEl.style.display = 'none';
                        }, 400);
                    } else {
                        applyStyles(descEl, hiddenStyle);
                    }
                }

                // 3. 举例 (★ 丝滑优化 ★)
                if (exampleEl) {
                    if (ruleStep >= 3) {
                        // 步骤 A: 先让它“存在”，但保持透明
                        exampleEl.style.display = 'block';

                        // 步骤 B: 延迟一帧，让浏览器意识到它存在了，再执行动画
                        setTimeout(() => {
                            exampleEl.style.opacity = '1';
                            exampleEl.style.transform = 'translateY(0)';
                        }, 50);
                    } else {
                        // 隐藏时
                        exampleEl.style.opacity = '0';
                        exampleEl.style.transform = 'translateY(20px)';
                        // 等动画播完再 display: none
                        setTimeout(() => {
                            if (ruleStep < 3) exampleEl.style.display = 'none';
                        }, 300);
                    }
                }

                // 控制返回按钮
                if (backBtn) {
                    if (ruleStep > 0) {
                        backBtn.style.visibility = 'visible';
                        backBtn.style.opacity = '1';
                        backBtn.onclick = function () {
                            ruleStep--;
                            updateStepDisplay();
                        };
                    } else {
                        backBtn.style.visibility = 'hidden';
                        backBtn.style.opacity = '0';
                    }
                }

                // 4. 底部文字更新
                if (footerHint) {
                    footerHint.style.transition = 'none';
                    footerHint.style.transform = 'scale(0.95)';
                    footerHint.style.opacity = '0.5';

                    setTimeout(() => {
                        footerHint.style.transition = 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
                        footerHint.style.transform = 'scale(1)';
                        footerHint.style.opacity = '1';
                    }, 50);

                    const enterKey = `<span class="key-hint" style="color: #FFD700; border-bottom: 2px solid #FFD700; padding: 0 4px;">Enter</span>`;

                    if (ruleStep < 2) {
                        footerHint.innerHTML = `按 ${enterKey} 继续`;
                    } else if (ruleStep === 2) {
                        footerHint.innerHTML = `按 ${enterKey} 查看举例`;
                    } else {
                        footerHint.innerHTML = `请确保已理解规则，按 ${enterKey} 开始测试`;
                        footerHint.style.color = '#FFF';
                    }
                }
            }

            // --- 填充 HTML 内容 ---
            function showRuleOverlay() {
                const overlay = document.getElementById('rule-overlay');
                if (!overlay) return;

                let wrapper = overlay.querySelector('.content-wrapper');
                if (!wrapper) {
                    // ★★★【核心布局修改】★★★
                    // 1. content-wrapper: 使用 margin-top 固定内容起始位置
                    // 2. rule-footer-nav: 使用 position: absolute; bottom: 50px 固定底部
                    overlay.innerHTML = `
                        <!-- 主内容区：固定在上部，不随内容多少而上下浮动 -->
                        <div class="content-wrapper" style="
                            width: 100%;
                            max-width: 900px; 
                            margin-top: 1vh; /* ★ 核心：距离顶部固定 10% 的高度 */
                            display: flex;
                            flex-direction: column;
                            align-items: center;
                            position: relative;
                            z-index: 10;
                        ">
                            <div class="header-text" style="margin-bottom: 30px;">
                                真棒！您与队友顺利完成了一轮合作！<br>
                                接下来的几轮中，您与队友的游戏表现将依据一定的计算规则<b>直接决定</b>最终的收益。<br>
                                具体的计算规则如下：
                            </div>
                            <!-- 固定高度容器，防止内容切换时抖动 -->
                            <div style="width: 100%; display: flex; flex-direction: column; align-items: center; min-height: 400px;">
                                <div id="rule-formula" class="rule-card" style="width: 100%; margin-bottom: 10px;"></div>
                                <div id="rule-description" class="rule-card" style="width: 100%;"></div>
                                <div id="rule-example-container" class="rule-card" style="width: 100%; margin-top: 20px; display: none; opacity: 0; transform: translateY(20px);"></div>
                            </div>
                        </div>
                        
                        <!-- 底部导航区域：绝对定位，永远在最下方 -->
                        <div id="rule-footer-nav" style="
                            position: absolute; /* ★ 核心：绝对定位 */
                            bottom: 10px;       /* ★ 核心：距离底部固定距离 */
                            left: 0;
                            width: 100%;
                            display: flex; 
                            align-items: center; 
                            justify-content: center; 
                            gap: 30px; 
                            z-index: 20;
                        ">
                            <!-- 返回按钮 -->
                            <button id="rule-back-btn" style="
                                background: rgba(0, 0, 0, 0.4); 
                                border: 1px solid rgba(255, 255, 255, 0.4); 
                                color: #ccc; 
                                padding: 10px 20px; 
                                border-radius: 30px; 
                                cursor: pointer; 
                                font-size: 16px;
                                font-weight: bold;
                                transition: all 0.2s;
                                visibility: hidden; opacity: 0;">
                                ← 上一步
                            </button>
                            
                            <!-- 提示文字 (高亮样式) -->
                            <div id="rule-footer-hint-text" style="
                                color: #FFFFFF; 
                                font-size: 22px; 
                                font-weight: bold; 
                                letter-spacing: 1.5px;
                                text-shadow: 2px 2px 0px #000, 0 0 15px rgba(0,0,0,0.9);
                                transition: opacity 0.3s;
                                padding: 8px 20px;
                                background: rgba(0,0,0,0.4);
                                border-radius: 12px;
                                border: 1px solid rgba(255,255,255,0.1);
                            "></div>
                            
                            <!-- 占位符，保持视觉平衡 -->
                            <div style="width: 110px;"></div>
                        </div>
                    `;
                    wrapper = overlay.querySelector('.content-wrapper');
                }

                const currentRule = ruleDefinitions[ruleCondition];

                // 填充内容
                const formulaEl = document.getElementById('rule-formula');
                if (formulaEl) formulaEl.innerHTML = currentRule.formula;

                const descEl = document.getElementById('rule-description');
                if (descEl) {
                    let htmlContent = "";
                    currentRule.description.forEach(line => {
                        htmlContent += line.trim() === "" ? '<br>' : `<div style="margin-bottom:8px;">${line}</div>`;
                    });
                    descEl.innerHTML = htmlContent;
                }

                const exampleContainer = document.getElementById('rule-example-container');
                // 确保容器内容更新
                if (exampleContainer && currentRule.example) {
                    exampleContainer.innerHTML = `
                        <div class="example-title">
                            <span style="font-size:20px">★</span> 举例说明
                        </div>
                        <div class="example-content">
                            ${currentRule.example.text}
                        </div>
                    `;
                }

                overlay.style.display = 'flex';
                // 确保 overlay 也是 flex 布局且居中
                overlay.style.flexDirection = 'column';
                overlay.style.alignItems = 'center';
                overlay.style.justifyContent = 'flex-start'; // 顶部对齐，配合 margin-top

                // 按钮 Hover
                const btn = document.getElementById('rule-back-btn');
                if (btn) {
                    btn.onmouseenter = () => {
                        btn.style.background = '#FFF';
                        btn.style.color = '#000';
                        btn.style.transform = 'translateX(-5px)';
                    };
                    btn.onmouseleave = () => {
                        btn.style.background = 'rgba(0, 0, 0, 0.4)';
                        btn.style.color = '#ccc';
                        btn.style.transform = 'translateX(0)';
                    };
                }
            }

            // --- 测试弹窗逻辑 ---
            function openQuizModal() {
                const modal = document.getElementById('quizModal');
                const submitBtn = document.getElementById('submitQuizBtn');

                let buttonsContainer = modal.querySelector('.modal-buttons');
                if (!buttonsContainer && submitBtn) {
                    buttonsContainer = submitBtn.parentNode;
                }

                const questionContainer = modal.querySelector('.quiz-question');
                const currentQuiz = ruleDefinitions[ruleCondition].quiz;

                if (modal && currentQuiz) {
                    if (questionContainer) {
                        let html = `<p style="font-size:18px; font-weight:bold; margin-bottom:20px;">${currentQuiz.question.replace(/\n/g, '<br>')}</p>`;
                        currentQuiz.options.forEach(opt => {
                            html += `
                                <label class="quiz-option">
                                    <input type="radio" name="q1" value="${opt.value}" style="transform: scale(1.3); margin-right: 15px;"> 
                                    <span>${opt.text}</span>
                                </label>`;
                        });
                        questionContainer.innerHTML = html;
                    }

                    // 弹窗出现动画
                    modal.style.display = 'block';
                    modal.style.opacity = '0';
                    modal.style.transform = 'translate(-50%, -45%)';
                    modal.style.transition = 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';

                    void modal.offsetWidth;

                    modal.style.opacity = '1';
                    modal.style.transform = 'translate(-50%, -50%)';

                    const newSubmitBtn = submitBtn.cloneNode(true);
                    submitBtn.parentNode.replaceChild(newSubmitBtn, submitBtn);

                    // 创建“回顾规则”按钮
                    let reviewBtn = document.getElementById('quiz-review-btn');
                    if (!reviewBtn) {
                        reviewBtn = document.createElement('button');
                        reviewBtn.id = 'quiz-review-btn';
                        reviewBtn.textContent = '回顾规则';
                        reviewBtn.style.cssText = `
                            background-color: #6c757d; 
                            color: white; 
                            border: none; 
                            padding: 10px 20px; 
                            margin-right: 10px; 
                            border-radius: 4px; 
                            cursor: pointer; 
                            font-size: 16px;
                            transition: background 0.2s;
                        `;
                        reviewBtn.onmouseenter = () => reviewBtn.style.backgroundColor = '#5a6268';
                        reviewBtn.onmouseleave = () => reviewBtn.style.backgroundColor = '#6c757d';
                        newSubmitBtn.parentNode.insertBefore(reviewBtn, newSubmitBtn);
                    }

                    reviewBtn.onclick = function () {
                        modal.style.opacity = '0';
                        modal.style.transform = 'translate(-50%, -45%)';
                        setTimeout(() => {
                            modal.style.display = 'none';
                            showQuiz = false;

                            const overlay = document.getElementById('rule-overlay');
                            if (overlay) {
                                overlay.style.display = 'flex';
                                void overlay.offsetWidth;
                                overlay.style.opacity = '1';
                            }
                            ruleStep = 3;
                            updateStepDisplay();
                        }, 300);
                    };

                    newSubmitBtn.onclick = function () {
                        const selected = document.querySelector('input[name="q1"]:checked');
                        if (!selected) {
                            alert("请选择一个选项。");
                            return;
                        }

                        if (selected.value === currentQuiz.correctAnswer) {
                            modal.style.opacity = '0';
                            setTimeout(() => {
                                modal.style.display = 'none';
                                alert("理解正确！\n即将开始第 2 轮游戏。");

                                if (typeof logGameEvent === 'function') {
                                    logGameEvent('QuizPassed', { condition: ruleCondition });
                                }

                                currentRoundSummaryData.nextStageIndexToGoTo = 4;
                                currentRoundSummaryData.isLastGameRound = false;
                                window.currentGameRound = 2;
                                showLoadingScreen();
                            }, 300);

                        } else {
                            alert("回答错误。\n请重新阅读规则。");
                            if (typeof logGameEvent === 'function') {
                                logGameEvent('QuizFailed', { wrongAnswer: selected.value, condition: ruleCondition });
                            }
                            selected.checked = false;
                            reviewBtn.click();
                        }
                    };
                }
            }
        })();




        // (新) 呼叫主试画面
        (function () {
            var stage = game.createStage({
                // 这个新界面的索引，正好是原结束画面的索引
                // ★★★ 检查这里的变量名是否正确 ★★★

                init: function () {
                    // 记录游戏主体部分已完成的事件
                    if (typeof logGameEvent === 'function') {
                        logGameEvent('GameCompletedScreenDisplayed', {
                            timestamp: Date.now()
                        });
                    }
                }
            });

            // 绘制 "游戏已完成"
            stage.createItem({
                x: game.width / 2,
                y: game.height / 2 - 60,
                draw: function (context) {
                    context.fillStyle = '#FFF';
                    context.font = 'bold 42px "Microsoft YaHei", sans-serif';
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText('游戏已完成', this.x, this.y);
                }
            });

            // 绘制 "请呼叫主试"
            stage.createItem({
                x: game.width / 2,
                y: game.height / 2 + 20,
                frames: 28, // 用于实现闪烁效果
                draw: function (context) {
                    // 通过交替绘制来实现闪烁，吸引注意力
                    if (this.times % 2) {
                        context.fillStyle = '#FFD700'; // 使用醒目的金色
                        context.font = 'bold 32px "Microsoft YaHei", sans-serif';
                        context.textAlign = 'center';
                        context.textBaseline = 'middle';
                        context.fillText('请呼叫主试', this.x, this.y);
                    }
                }
            });

            // 为主试添加一个隐晦的按键提示
            stage.createItem({
                x: game.width / 2,
                y: game.height - 40,
                draw: function (context) {
                    context.fillStyle = '#777'; // 暗灰色，不干扰被试
                    context.font = '16px sans-serif';
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText('主试请按 [Enter] 键查看最终报告', this.x, this.y);
                }
            });


            // 绑定按键事件，只有主试来操作
            stage.bind('keydown', function (e) {
                // 监听回车键
                if (e.keyCode === 13) {
                    if (typeof logGameEvent === 'function') {
                        logGameEvent('ExperimenterProceededToFinalScreen', {
                            timestamp: Date.now()
                        });
                    }
                    // 跳转到真正的结束画面 (现在索引是 +3)
                    // ★★★ 检查这里的变量名是否正确 ★★★
                    game.setStage(stage.index + 1);
                }
            });
        })();


        //结束画面
        // 【Index 14】 最终数据导出页 (End Screen)
        // ============================================================
        (function () {
            // 这个 stage 会自动被分配 index = 14
            var stage = game.createStage({
                init: function () {
                    this.status = 1;
                    if (typeof logGameEvent === 'function') {
                        logGameEvent('GameEnd', {
                            finalPlayerTotalScore: all_scores,
                            endTimestamp: Date.now()
                        });
                    }
                    if (typeof showExportButton === 'function') {
                        showExportButton();
                    }
                }
            });
            stage.createItem({
                x: game.width / 2,
                y: game.height * .1,
                // ... 这是修改后的 draw 函数 ...
                draw: function (context) {
                    context.fillStyle = '#FFF';
                    context.font = '16px PressStart2P';
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    let currentY = this.y;

                    // 【修改】标题，更清晰地说明得分范围
                    context.fillText('已完成轮次得分:', this.x, currentY);
                    currentY += 30;

                    context.textAlign = 'left';
                    let textStartX = this.x - 200; // 稍微向左移动以容纳更长的文本
                    // 【修改】澄清“您的总分”的含义
                    context.fillText('  您的总得分 (已完成): ' + all_scores, textStartX, currentY);
                    currentY += 25;

                    let totalNpcScore = roundData.reduce((sum, round) => sum + round.npcBeans, 0);
                    // 【修改】澄清“队友总分”的含义
                    context.fillText('  队友总得分 (已完成): ' + totalNpcScore, textStartX, currentY);
                    currentY += 25;

                    // 【修改】澄清“团队总分”的含义，并显示总轮次
                    let teamCompletedScore = all_scores + totalNpcScore;
                    context.fillText('  团队总得分 (已完成): ' + teamCompletedScore, textStartX, currentY);
                    currentY += 45;

                    context.textAlign = 'center';
                    context.font = 'bold 16px PressStart2P';
                    context.fillText('所有轮次详情', this.x, currentY);
                    currentY += 30;

                    context.font = '14px PressStart2P';
                    let headerX_Round = this.x - 130;
                    let headerX_Player = this.x;
                    let headerX_NPC = this.x + 130;

                    context.fillStyle = '#AAA';
                    context.fillText('轮次', headerX_Round, currentY);
                    context.fillText('您的豆数', headerX_Player, currentY);
                    context.fillText('队友豆数', headerX_NPC, currentY);
                    currentY += 25;

                    // 【核心修改】循环所有可能的轮次，而不仅仅是已完成的
                    for (let i = 1; i <= _COIGIG.length; i++) {
                        // 在 roundData 数组中查找当前轮次的数据
                        const roundResult = roundData.find(data => data.round === i);

                        if (roundResult) {
                            // 如果找到了数据（即该轮已完成），则用白色正常显示
                            context.fillStyle = '#FFF';
                            context.fillText(roundResult.round, headerX_Round, currentY);
                            context.fillText(roundResult.playerBeans, headerX_Player, currentY);
                            context.fillText(roundResult.npcBeans, headerX_NPC, currentY);
                        } else {
                            // 如果未找到数据（即该轮未进行），则用灰色显示占位符
                            context.fillStyle = '#777'; // 使用灰色来区分
                            context.fillText(i, headerX_Round, currentY);
                            context.fillText('--', headerX_Player, currentY);
                            context.fillText('--', headerX_NPC, currentY);
                        }
                        currentY += 22; // 增加行间距
                    }
                }
            });

        })();
        const myFont = new FontFace('PressStart2P', 'url(./static/font/PressStart2P.ttf)');
        myFont.load().then(font => {
            document.fonts.add(font);

            // --- 【核心修改】根据 localStorage 决定游戏起点 ---
            const participantInfoString = localStorage.getItem('participantInfo');
            let startRound = 1; // 默认为第1轮

            if (participantInfoString) {
                try {
                    const participantInfo = JSON.parse(participantInfoString);
                    const requestedRound = parseInt(participantInfo.startRound, 11);

                    // 验证请求的轮次是否有效
                    if (!isNaN(requestedRound) && requestedRound > 1 && requestedRound <= _COIGIG.length) {
                        startRound = requestedRound;
                    }
                } catch (e) {
                    console.error("解析 participantInfo 出错:", e);
                }
            }

            // 如果需要从中间的轮次开始
            if (startRound > 1) {
                console.log(`检测到需要从第 ${startRound} 轮开始游戏...`);
                console.log(`将跳过前 ${startRound - 1} 轮，这些轮次在最终报告中将显示为未进行。`);

                // 1. 计算目标关卡索引
                // stage 0 是标题, stage 1 是教学, 所以 Round 1 是 stage 2
                // Round X 对应 stage index = X + 1
                const targetStageIndex = startRound + 2;

                // 2. 隐藏主标题
                if (mainGameTitle) {
                    mainGameTitle.style.display = 'none';
                }

                // 3. 启动游戏主循环 (这是必须的，否则画面不会刷新)
                game.start();

                // ★★★【核心修改】使用加载屏进行跳转 ★★★

                // A. 设置跳转目标
                currentRoundSummaryData.nextStageIndexToGoTo = targetStageIndex;
                currentRoundSummaryData.isLastGameRound = false;

                // B. 设置加载提示文案 (让测试者知道发生了什么)
                if (typeof loadingText !== 'undefined') loadingText.textContent = '跳转加载中...';
                if (typeof loadingSubText !== 'undefined') loadingSubText.textContent = `准备开始第 ${startRound} 轮`;

                // C. 呼叫加载屏 (触发 3-2-1 倒计时 -> 进入指定轮次)
                showLoadingScreen();

            } else {
                // 如果没有指定或指定为第1轮，则正常启动游戏 (进入标题画面)
                game.init();
            }

        });

    })();
});