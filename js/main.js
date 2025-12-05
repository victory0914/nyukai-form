// js/main.js

// --- グローバル変数 ---
let currentStep = 'step-start';
const formDataStore = {};
let signaturePad = null;
let selectedTimes = [];
let selectedSubjects = [];
let recaptchaWidgetId = null; // reCAPTCHAのウィジェットID
let player; // YouTubeプレイヤー
let subjectTableListenerAttached = false; // 科目テーブルリスナー用フラグ

// --- 初期化処理 ---
document.addEventListener('DOMContentLoaded', () => {
    console.log("DOM loaded");

    // 学年変更イベント
    const gradeSelect = document.getElementById('child-grade');
    if (gradeSelect) {
        gradeSelect.addEventListener('change', updateCourseOptions);
    }

    // 時間割クリックイベント
    setupTimetableClickListeners();

    // スタート画面の制御
    const startCheckbox = document.getElementById('start-privacy-check');
    const startButton = document.getElementById('start-submit-button');
    if (startCheckbox && startButton) {
        // 初期状態
        startButton.disabled = !startCheckbox.checked;
        // 変更時
        startCheckbox.addEventListener('change', function () {
            startButton.disabled = !this.checked;
        });
    }
});

// --- ナビゲーション関数 ---

// 次のステップへ移動
function nextStep(nextStepId) {
    console.log(`Trying to move from ${currentStep} to ${nextStepId}`);

    // バリデーション実行
    if (!validateStep(currentStep)) {
        console.log("Validation failed for step:", currentStep);
        return;
    }

    // データを保存
    saveStepData(currentStep);

    // お子様情報入力完了時にコース選択肢を更新
    if (currentStep === 'step-child') {
        updateCourseOptions();
    }

    goToStep(nextStepId);
    window.scrollTo(0, 0);

    if (nextStepId === 'step-summary') {
        generateSummary();
    }
}

// 前のステップへ移動
function prevStep(prevStepId) {
    console.log(`Moving back from ${currentStep} to ${prevStepId}`);
    saveStepData(currentStep);
    goToStep(prevStepId);
    window.scrollTo(0, 0);

    if (prevStepId === 'step-child') {
        updateCourseOptions();
    }
}

// ステップ表示切り替え
function goToStep(stepId) {
    console.log("Navigating to step:", stepId);

    // コース画面に入る時は必ずオプションを更新
    if (stepId === 'step-course') {
        updateCourseOptions();
    }

    const progressBarContainer = document.querySelector('.progress-bar-container');
    const currentElement = document.getElementById(currentStep);
    const nextElement = document.getElementById(stepId);

    // プログレスバー表示制御
    if (stepId === 'step-start') {
        if (progressBarContainer) progressBarContainer.style.display = 'none';
    } else {
        if (progressBarContainer) progressBarContainer.style.display = 'flex';
    }

    // プログレスバーのハイライト更新
    const stepsOrder = ['step-child', 'step-parent', 'step-course', 'step-video', 'step-agreement', 'step-summary', 'step-completion'];
    const nextIndex = stepsOrder.indexOf(stepId);

    document.querySelectorAll('.progress-step').forEach(el => {
        el.classList.remove('current', 'completed');
    });

    if (nextIndex !== -1) {
        stepsOrder.forEach((step, index) => {
            const progressElement = document.getElementById(`progress-${step}`);
            if (progressElement) {
                if (index < nextIndex) {
                    progressElement.classList.add('completed');
                } else if (index === nextIndex) {
                    progressElement.classList.add('current');
                }
            }
        });
    }

    // 画面表示切り替え
    if (currentElement) currentElement.classList.remove('active');
    if (nextElement) nextElement.classList.add('active');
    else {
        console.error(`Element with ID ${stepId} not found!`);
        return;
    }

    currentStep = stepId;
}

// --- データ保存・バリデーション ---

function saveStepData(stepId) {
    const stepElement = document.getElementById(stepId);
    if (!stepElement) return;

    try {
        if (stepId === 'step-child') {
            formDataStore['child-sei'] = document.getElementById('child-sei')?.value || '';
            formDataStore['child-mei'] = document.getElementById('child-mei')?.value || '';
            formDataStore['child-furigana-sei'] = document.getElementById('child-furigana-sei')?.value || '';
            formDataStore['child-furigana-mei'] = document.getElementById('child-furigana-mei')?.value || '';
            formDataStore['child-grade'] = document.getElementById('child-grade')?.value || '';
            const genderRadio = stepElement.querySelector('input[name="child-gender"]:checked');
            formDataStore['child-gender'] = genderRadio ? genderRadio.value : '';
            formDataStore['child-school'] = document.getElementById('child-school')?.value || '';
        }
        else if (stepId === 'step-parent') {
            formDataStore['parent-sei'] = document.getElementById('parent-sei')?.value || '';
            formDataStore['parent-mei'] = document.getElementById('parent-mei')?.value || '';
            formDataStore['parent-furigana-sei'] = document.getElementById('parent-furigana-sei')?.value || '';
            formDataStore['parent-furigana-mei'] = document.getElementById('parent-furigana-mei')?.value || '';
            formDataStore['postal-code'] = document.getElementById('postal-code')?.value || '';
            formDataStore['parent-address-pref'] = document.getElementById('address-pref')?.value || '';
            formDataStore['parent-address-city'] = document.getElementById('address-city')?.value || '';
            formDataStore['parent-address-bldg'] = document.getElementById('address-bldg')?.value || '';
            
            const tel1 = document.getElementById('parent-tel1')?.value || '';
            const tel2 = document.getElementById('parent-tel2')?.value || '';
            const tel3 = document.getElementById('parent-tel3')?.value || '';
            formDataStore['parent-tel'] = (tel1 && tel2 && tel3) ? `${tel1}-${tel2}-${tel3}` : '';
            
            formDataStore['work-name'] = document.getElementById('work-name')?.value || '';
            formDataStore['work-address'] = document.getElementById('work-address')?.value || '';
            formDataStore['work-tel'] = document.getElementById('work-tel')?.value || '';
        }
        else if (stepId === 'step-course') {
            formDataStore['course-plan'] = document.getElementById('course-plan')?.value || '';
            formDataStore['course-freq'] = document.getElementById('course-freq')?.value || '';
            formDataStore['subjects'] = [...selectedSubjects];
            formDataStore['selectedTimes'] = [...selectedTimes];
        }
        else if (stepId === 'step-agreement') {
            formDataStore['agreement-check'] = document.getElementById('agreement-check')?.checked || false;
            if (signaturePad && !signaturePad.isEmpty()) {
                formDataStore['signature-data'] = signaturePad.toDataURL();
            } else {
                formDataStore['signature-data'] = null;
            }
        }
    } catch (error) {
        console.error(`Error saving data for step ${stepId}:`, error);
    }
}

function validateStep(stepId) {
    const stepElement = document.getElementById(stepId);
    if (!stepElement) return true;
    
    const inputs = stepElement.querySelectorAll('input[required], select[required], textarea[required]');
    let isValid = true;
    let firstInvalidInput = null;

    inputs.forEach(input => {
        let currentInputValid = true;
        if (input.type === 'checkbox' && input.name === 'agreement-check') {
            currentInputValid = input.checked;
            if (!currentInputValid) alert('規約への同意が必要です。');
        } else if (input.type === 'radio') {
             // ラジオボタンはグループでチェック
             const groupName = input.name;
             const checked = stepElement.querySelector(`input[name="${groupName}"]:checked`);
             if(!checked) currentInputValid = false;
        } else if (!input.value) {
            currentInputValid = false;
        }

        if (!currentInputValid && isValid) {
            isValid = false;
            firstInvalidInput = input;
        }
    });

    // コース選択の独自バリデーション
    if (stepId === 'step-course') {
        const freq = parseInt(document.getElementById('course-freq').value) || 0;
        if (freq === 0) {
            alert('週回数を選択してください。');
            return false;
        }
        if (selectedTimes.length === 0) {
            isValid = false;
            if (!firstInvalidInput) firstInvalidInput = document.querySelector('.timetable');
            alert('通塾時間を1コマ以上選択してください。');
        } else if (selectedTimes.length !== freq) {
            isValid = false;
            if (!firstInvalidInput) firstInvalidInput = document.querySelector('.timetable');
            alert(`週回数（${freq}コマ）と選択したコマ数（${selectedTimes.length}コマ）が一致しません。`);
        }
    }

    // 署名の独自バリデーション
    if (stepId === 'step-agreement') {
        if (!document.getElementById('agreement-check').checked) {
            isValid = false;
            if (!firstInvalidInput) firstInvalidInput = document.getElementById('agreement-check');
        } else if (signaturePad && signaturePad.isEmpty()) {
            isValid = false;
            if (!firstInvalidInput) firstInvalidInput = document.getElementById('open-signature-button'); // ボタンにフォーカス
            alert('署名が必要です。');
        }
    }

    if (!isValid && firstInvalidInput) {
        firstInvalidInput.focus();
    }
    return isValid;
}

// --- コース・時間割関連 ---

function updateCourseOptions() {
    const gradeInput = document.getElementById('child-grade');
    const grade = gradeInput ? gradeInput.value : '';
    console.log("Updating course options for grade:", grade);

    const freqSelect = document.getElementById('course-freq');
    const freqNote = document.getElementById('course-freq-note');
    const subjectsCheckboxContainer = document.getElementById('course-subjects-checkboxes');
    const subjectsTableContainerHS = document.getElementById('course-subjects-table-hs');
    const subjectsPlaceholder = document.getElementById('subjects-placeholder');
    const esContainer = document.getElementById('timetable-container-es');
    const hsContainer = document.getElementById('timetable-container-hs');

    // 初期化
    if (subjectsCheckboxContainer) subjectsCheckboxContainer.classList.add('hidden');
    if (subjectsTableContainerHS) subjectsTableContainerHS.classList.add('hidden');
    if (subjectsPlaceholder) subjectsPlaceholder.style.display = 'block';
    selectedSubjects = [];
    document.querySelectorAll('.subject-cell.selected').forEach(cell => cell.classList.remove('selected'));

    selectedTimes = [];
    document.querySelectorAll('.time-slot.selected').forEach(el => el.classList.remove('selected'));
    updateMaxSlots();

    if (esContainer) esContainer.classList.add('hidden');
    if (hsContainer) hsContainer.classList.add('hidden');
    if (freqNote) freqNote.textContent = "";

    if (!grade) {
        freqSelect.innerHTML = '<option value="">先に学年を選択してください</option>';
        return;
    }

    const isHighSchool = grade.startsWith('高') || grade === '高卒生';
    const isJuniorHigh = grade.startsWith('中');
    const isElementary = grade.startsWith('小');

    if (subjectsPlaceholder) subjectsPlaceholder.style.display = 'none';

    // 中高生
    if (isJuniorHigh || isHighSchool) {
        freqSelect.innerHTML = `
            <option value="">選択してください</option>
            <option value="1">40分週2回（80分授業 月4回）</option>
            <option value="2">40分週4回（80分授業 月8回）</option>
            <option value="3">40分週6回（80分授業 月12回）</option>
            <option value="4">40分週8回（80分授業 月16回）</option>
            <option value="5">40分週10回（80分授業 月20回）</option>
        `;
        if (freqNote) freqNote.textContent = "※中高生は80分コマ（40分×2コマ）での受講が必要です。";
        if (hsContainer) hsContainer.classList.remove('hidden');

        if (isJuniorHigh) {
            if (subjectsCheckboxContainer) {
                subjectsCheckboxContainer.classList.remove('hidden');
                subjectsCheckboxContainer.innerHTML = `
                    <label><input type="checkbox" name="subject" value="英語"> 英語</label>
                    <label><input type="checkbox" name="subject" value="数学"> 数学</label>
                    <label><input type="checkbox" name="subject" value="国語"> 国語</label>
                    <label><input type="checkbox" name="subject" value="理科"> 理科</label>
                    <label><input type="checkbox" name="subject" value="社会"> 社会</label>
                `;
                setupSubjectCheckboxListeners();
            }
        } else {
            if (subjectsTableContainerHS) {
                subjectsTableContainerHS.classList.remove('hidden');
                setupSubjectTableClickListener();
            }
        }
    }
    // 小学生
    else if (isElementary) {
        let options = '<option value="">選択してください</option>';
        for (let i = 1; i <= 10; i++) {
            options += `<option value="${i}">週${i}コマ</option>`;
        }
        freqSelect.innerHTML = options;
        if (freqNote) freqNote.textContent = "※小学生は1コマ40分授業となります。";
        if (esContainer) esContainer.classList.remove('hidden');

        if (subjectsCheckboxContainer) {
            subjectsCheckboxContainer.classList.remove('hidden');
            subjectsCheckboxContainer.innerHTML = `
                <label><input type="checkbox" name="subject" value="英語"> 英語</label>
                <label><input type="checkbox" name="subject" value="算数"> 算数</label>
                <label><input type="checkbox" name="subject" value="国語"> 国語</label>
                <label><input type="checkbox" name="subject" value="理科"> 理科</label>
                <label><input type="checkbox" name="subject" value="社会"> 社会</label>
            `;
            setupSubjectCheckboxListeners();
        }
    }
}

function updateMaxSlots() {
    const freqSelect = document.getElementById('course-freq');
    const maxSlotsSpan = document.getElementById('max-slots');
    const selectedCountSpan = document.getElementById('selected-slots-count');
    const timetableError = document.getElementById('timetable-error');

    const maxSlots = parseInt(freqSelect.value) || 0;
    maxSlotsSpan.textContent = maxSlots;

    selectedTimes = [];
    document.querySelectorAll('.time-slot.selected').forEach(el => el.classList.remove('selected'));
    if (selectedCountSpan) selectedCountSpan.textContent = 0;
    if (timetableError) timetableError.style.display = 'none';
}

function setupTimetableClickListeners() {
    const tables = document.querySelectorAll('.timetable');

    function handleTimetableClick(event) {
        if (!event.target.classList.contains('time-slot')) return;

        const clickedSlot = event.target;
        const slotId = `${clickedSlot.dataset.day}-${clickedSlot.dataset.time}`;

        const freqSelect = document.getElementById('course-freq');
        const maxSlots = parseInt(freqSelect.value) || 0;
        const selectedCountSpan = document.getElementById('selected-slots-count');
        const timetableError = document.getElementById('timetable-error');

        if (!freqSelect.value) {
            alert('先に週回数を選択してください。');
            return;
        }

        if (clickedSlot.classList.contains('selected')) {
            clickedSlot.classList.remove('selected');
            selectedTimes = selectedTimes.filter(item => item.id !== slotId);
        } else {
            if (selectedTimes.length >= maxSlots) {
                const isHS = document.getElementById('timetable-container-hs').classList.contains('hidden') === false;
                const unit = isHS ? '枠（80分授業）' : 'コマ';
                alert(`選択できるのは${maxSlots}${unit}までです。`);
                return;
            }
            clickedSlot.classList.add('selected');

            let timeLabel = clickedSlot.textContent;
            if (timeLabel === '○') {
                const row = clickedSlot.parentElement;
                const headerCell = row.cells[0];
                timeLabel = headerCell.innerText.replace(/\n/g, '');
            }

            const slotInfo = {
                id: slotId,
                day: clickedSlot.dataset.day,
                timeLabel: timeLabel
            };
            if (!selectedTimes.some(item => item.id === slotId)) {
                selectedTimes.push(slotInfo);
            }
        }

        if (selectedCountSpan) selectedCountSpan.textContent = selectedTimes.length;
        if (timetableError) timetableError.style.display = 'none';
    }

    tables.forEach(table => {
        table.removeEventListener('click', handleTimetableClick);
        table.addEventListener('click', handleTimetableClick);
    });
}

// --- 科目選択関連 ---

function handleSubjectCheckboxChange(event) {
    if (event.target.checked) {
        if (!selectedSubjects.includes(event.target.value)) {
            selectedSubjects.push(event.target.value);
        }
    } else {
        selectedSubjects = selectedSubjects.filter(sub => sub !== event.target.value);
    }
}

function setupSubjectCheckboxListeners() {
    const checkboxes = document.querySelectorAll('#course-subjects-checkboxes input[type="checkbox"]');
    checkboxes.forEach(cb => {
        cb.removeEventListener('change', handleSubjectCheckboxChange);
        cb.addEventListener('change', handleSubjectCheckboxChange);
    });
}

function handleSubjectTableClick(event) {
    if (!event.target.classList.contains('subject-cell')) return;
    const clickedCell = event.target;
    const subject = clickedCell.dataset.subject;
    clickedCell.classList.toggle('selected');
    if (clickedCell.classList.contains('selected')) {
        if (!selectedSubjects.includes(subject)) {
            selectedSubjects.push(subject);
        }
    } else {
        selectedSubjects = selectedSubjects.filter(sub => sub !== subject);
    }
}

function setupSubjectTableClickListener() {
    const subjectsTableContainerHS = document.getElementById('course-subjects-table-hs');
    if (!subjectTableListenerAttached && subjectsTableContainerHS) {
        const table = subjectsTableContainerHS.querySelector('.subject-table');
        if (table) {
            table.addEventListener('click', handleSubjectTableClick);
            subjectTableListenerAttached = true;
        }
    }
}

// --- 署名機能 ---

function resizeCanvas() {
    const canvas = document.getElementById('signature-pad');
    const wrapper = document.getElementById('signature-wrapper');
    if (!canvas || !wrapper) return;

    const rect = wrapper.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);

    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    
    if (signaturePad) signaturePad.clear();
}

function openSignatureModal() {
    const modal = document.getElementById('signature-modal');
    const canvas = document.getElementById('signature-pad');
    modal.style.display = 'flex';
    resizeCanvas();

    if (!signaturePad) {
        signaturePad = new SignaturePad(canvas, {
            backgroundColor: 'rgb(255, 255, 255)',
            penColor: 'rgb(0, 0, 0)',
            minWidth: 2,
            maxWidth: 4
        });
    } else {
        signaturePad.clear();
    }
    window.addEventListener('resize', resizeCanvas);
}

function closeSignatureModal() {
    document.getElementById('signature-modal').style.display = 'none';
    window.removeEventListener('resize', resizeCanvas);
}

function clearSignature() {
    if (signaturePad) signaturePad.clear();
}

function saveSignature() {
    if (!signaturePad || signaturePad.isEmpty()) {
        alert("署名が入力されていません。");
        return;
    }
    const dataUrl = signaturePad.toDataURL();
    document.getElementById('signature-data').value = dataUrl;
    formDataStore['signature-data'] = dataUrl;

    const preview = document.getElementById('signature-preview');
    preview.src = dataUrl;
    preview.style.display = 'block';

    const btn = document.getElementById('open-signature-button');
    btn.textContent = "署名を書き直す";
    btn.style.backgroundColor = "#EE6D00";

    checkAgreementStatus();
    closeSignatureModal();
}

function checkAgreementStatus() {
    const isChecked = document.getElementById('agreement-check').checked;
    const signatureVal = document.getElementById('signature-data').value;
    const hasSignature = signatureVal && signatureVal !== "";
    const signButton = document.getElementById('open-signature-button');
    const nextButton = document.getElementById('agreement-next-button');

    if (signButton) {
        signButton.disabled = !isChecked;
        signButton.style.backgroundColor = isChecked ? "#EE6D00" : "#6c757d";
    }
    if (isChecked && hasSignature) {
        nextButton.disabled = false;
    } else {
        nextButton.disabled = true;
    }
}

// --- 確認画面生成 ---

function generateSummary() {
    const summaryDiv = document.getElementById('summary-content');
    if (!summaryDiv) return;
    summaryDiv.innerHTML = '';
    const getVal = (key) => formDataStore[key] || '';

    const dayMap = { Mon: "月", Tue: "火", Wed: "水", Thu: "木", Fri: "金", Sat: "土" };
    let timesHtml = '<span>選択されていません</span>';
    if (formDataStore['selectedTimes'] && formDataStore['selectedTimes'].length > 0) {
        timesHtml = '';
        const groupedTimes = formDataStore['selectedTimes'].reduce((acc, time) => {
            const day = time?.day ? (dayMap[time.day] || time.day) : '不明';
            const label = time?.timeLabel || '不明';
            if (!acc[day]) acc[day] = [];
            acc[day].push(label);
            return acc;
        }, {});
        const sortedDays = Object.keys(groupedTimes).sort((a, b) => ["月", "火", "水", "木", "金", "土"].indexOf(a) - ["月", "火", "水", "木", "金", "土"].indexOf(b));
        sortedDays.forEach(day => {
            groupedTimes[day].sort();
            timesHtml += `<div class="time-entry"><strong>${day}:</strong> ${groupedTimes[day].join(', ')}</div>`;
        });
    }

    let subjectsHtml = '<span>選択されていません</span>';
    if (formDataStore['subjects'] && formDataStore['subjects'].length > 0) {
        subjectsHtml = formDataStore['subjects'].join(', ');
    }

    const agreementText = getVal('agreement-check') === true ? 'はい' : 'いいえ';
    const signatureImage = getVal('signature-data') ? `<img src="${getVal('signature-data')}" alt="署名">` : '<span>未署名</span>';

    summaryDiv.innerHTML += `
       <div class="summary-section">
           <h3><span>お子様情報</span> <button class="edit-button" onclick="goToStep('step-child')">編集</button></h3>
           <table class="summary-table">
               <tr><td class="label-cell">お名前</td><td class="value-cell"><span>${getVal('child-sei')} ${getVal('child-mei')}</span></td></tr>
               <tr><td class="label-cell">フリガナ</td><td class="value-cell"><span>${getVal('child-furigana-sei')} ${getVal('child-furigana-mei')}</span></td></tr>
               <tr><td class="label-cell">性別</td><td class="value-cell"><span>${getVal('child-gender')}</span></td></tr>
               <tr><td class="label-cell">学年</td><td class="value-cell"><span>${getVal('child-grade')}</span></td></tr>
               <tr><td class="label-cell">学校名</td><td class="value-cell"><span>${getVal('child-school')}</span></td></tr>
           </table>
       </div>
       <div class="summary-section">
           <h3><span>保護者様情報</span> <button class="edit-button" onclick="goToStep('step-parent')">編集</button></h3>
           <table class="summary-table">
               <tr><td class="label-cell">お名前</td><td class="value-cell"><span>${getVal('parent-sei')} ${getVal('parent-mei')}</span></td></tr>
               <tr><td class="label-cell">フリガナ</td><td class="value-cell"><span>${getVal('parent-furigana-sei')} ${getVal('parent-furigana-mei')}</span></td></tr>
               <tr><td class="label-cell">郵便番号</td><td class="value-cell"><span>${getVal('postal-code')}</span></td></tr>
               <tr><td class="label-cell">住所</td><td class="value-cell"><span>${getVal('parent-address-pref')}${getVal('parent-address-city')}${getVal('parent-address-bldg')}</span></td></tr>
               <tr><td class="label-cell">電話番号</td><td class="value-cell"><span>${getVal('parent-tel')}</span></td></tr>
           </table>
           <h4 style="margin-top:15px; margin-bottom:10px; font-size: 1em; color: #333;">お勤め先</h4>
            <table class="summary-table">
                <tr><td class="label-cell">名称</td><td class="value-cell"><span>${getVal('work-name')}</span></td></tr>
                <tr><td class="label-cell">住所</td><td class="value-cell"><span>${getVal('work-address')}</span></td></tr>
                <tr><td class="label-cell">電話番号</td><td class="value-cell"><span>${getVal('work-tel')}</span></td></tr>
            </table>
       </div>
       <div class="summary-section">
           <h3><span>コース・時間</span> <button class="edit-button" onclick="goToStep('step-course')">編集</button></h3>
           <table class="summary-table">
                <tr><td class="label-cell">通塾プラン</td><td class="value-cell"><span>${getVal('course-plan')}</span></td></tr>
                <tr><td class="label-cell">通塾科目</td><td class="value-cell"><span>${subjectsHtml}</span></td></tr>
                <tr><td class="label-cell">週回数</td><td class="value-cell"><span>${getVal('course-freq') ? (getVal('child-grade').startsWith('小') ? `週${getVal('course-freq')}コマ` : `40分週${getVal('course-freq') * 2}回（80分授業 月${getVal('course-freq') * 4}回）`) : ''}</span></td></tr>
                <tr><td class="label-cell">通塾時間</td><td class="value-cell">${timesHtml}</td></tr>
            </table>
       </div>
       <div class="summary-section">
            <h3><span>規約同意・署名</span> <button class="edit-button" onclick="goToStep('step-agreement')">編集</button></h3>
            <table class="summary-table">
                <tr><td class="label-cell">規約同意</td><td class="value-cell"><span>${agreementText}</span></td></tr>
                <tr><td class="label-cell">署名</td><td class="value-cell">${signatureImage}</td></tr>
            </table>
       </div>
    `;
}

// --- YouTube制御 ---

function onYouTubeIframeAPIReady() {
    player = new YT.Player('youtube-player', {
        height: '100%',
        width: '100%',
        videoId: 'rjfCDpiNgiQ', // 動画ID
        playerVars: { 'rel': 0, 'modestbranding': 1 },
        events: {
            'onStateChange': onPlayerStateChange
        }
    });
}

function onPlayerStateChange(event) {
    if (event.data == YT.PlayerState.ENDED) {
        player.stopVideo();
    }
}

// --- reCAPTCHAコールバック ---
function recaptchaLoaded() {
    console.log("reCAPTCHA library loaded.");
    // 確認画面の送信ボタン押下直前に execute を呼ぶ場合は、ここではレンダリングしません
    // もし v2 Checkbox を表示させたい場合は、ここで render を行います
    // 今回のフローでは submitForm 内でウィジェットを確認または実行します
    
    // Explicit render for v2 Checkbox in the popup
    const widgetEl = document.getElementById('recaptcha-widget');
    if(widgetEl && !recaptchaWidgetId) {
        recaptchaWidgetId = grecaptcha.render('recaptcha-widget', {
            'sitekey': RECAPTCHA_SITE_KEY, // config.jsから取得
            'callback': function(response) {
                // チェックが入ったときの処理（特になくてもOK、送信時に確認する）
                document.getElementById('recaptcha-error').style.display = 'none';
            }
        });
    }
}

// --- ★修正版 submitForm 関数 ---
async function submitForm() {
    console.log("Submission started...");

    // 1. エラー表示のリセット
    const serverError = document.getElementById('server-error');
    const loadingMessage = document.getElementById('loading-message');
    const recaptchaPopup = document.getElementById('recaptcha-popup');

    if (serverError) serverError.style.display = 'none';

    // 2. reCAPTCHAの表示制御
    // まだポップアップが出ていない場合（初回）
    if (!recaptchaPopup || recaptchaPopup.style.display === 'none') {
        if(recaptchaPopup) recaptchaPopup.style.display = 'flex';
        
        // ウィジェットが未描画なら描画
        if (recaptchaWidgetId === null) {
             recaptchaLoaded(); 
        } else {
             grecaptcha.reset(recaptchaWidgetId);
        }
        return; // 一旦ここで処理を止め、ユーザーのチェックを待つ
    }

    // ポップアップが表示されており、ユーザーがボタンを押した（またはチェックを入れた後の再呼び出し）想定
    // しかし、通常のフローでは「チェックを入れる」→「自動送信」ではないので、
    // ここでは「reCAPTCHAチェック済みか確認して送信」という流れにします。
    
    // 実際には、ポップアップ内のボタンで submitForm() を再度呼ぶか、
    // あるいは自動検知が必要ですが、シンプルな実装として
    // 「reCAPTCHAチェックが入っているか確認」→「入っていれば送信」とします。
    
    const token = grecaptcha.getResponse(recaptchaWidgetId);
    if (!token) {
        const recaptchaError = document.getElementById('recaptcha-error');
        if (recaptchaError) recaptchaError.style.display = 'block';
        return; // チェックが入っていない場合はここで停止
    }

    // 3. 送信処理開始（UI制御）
    if (recaptchaPopup) recaptchaPopup.style.display = 'none';
    if (loadingMessage) loadingMessage.style.display = 'flex';

    // 4. 送信データの構築
    const finalData = {
        'child-sei': document.getElementById('child-sei')?.value || '',
        'child-mei': document.getElementById('child-mei')?.value || '',
        'child-furigana-sei': document.getElementById('child-furigana-sei')?.value || '',
        'child-furigana-mei': document.getElementById('child-furigana-mei')?.value || '',
        'child-grade': document.getElementById('child-grade')?.value || '',
        'child-gender': document.querySelector('input[name="child-gender"]:checked')?.value || '',
        'child-school': document.getElementById('child-school')?.value || '',
        
        'parent-sei': document.getElementById('parent-sei')?.value || '',
        'parent-mei': document.getElementById('parent-mei')?.value || '',
        'parent-furigana-sei': document.getElementById('parent-furigana-sei')?.value || '',
        'parent-furigana-mei': document.getElementById('parent-furigana-mei')?.value || '',
        'postal-code': document.getElementById('postal-code')?.value || '',
        'parent-address-pref': document.getElementById('address-pref')?.value || '',
        'parent-address-city': document.getElementById('address-city')?.value || '',
        'parent-address-bldg': document.getElementById('address-bldg')?.value || '',
        'parent-tel': `${document.getElementById('parent-tel1')?.value || ''}-${document.getElementById('parent-tel2')?.value || ''}-${document.getElementById('parent-tel3')?.value || ''}`,
        
        'work-name': document.getElementById('work-name')?.value || '',
        'work-address': document.getElementById('work-address')?.value || '',
        'work-tel': document.getElementById('work-tel')?.value || '',
        
        'course-plan': document.getElementById('course-plan')?.value || '',
        'course-freq': document.getElementById('course-freq')?.value || '',
        'subjects': selectedSubjects || [],
        'selectedTimes': selectedTimes || [],
        
        'signature-data': formDataStore['signature-data'] || null,
        'recaptchaToken': token
    };

    try {
        const response = await fetch('/.netlify/functions/submit-form', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(finalData)
        });

        const result = await response.json();

        if (response.ok && result.success) {
            console.log("Submission successful!");
            window.location.href = '/completion.html';
        } else {
            throw new Error(result.message || 'サーバーエラーが発生しました。');
        }

    } catch (error) {
        console.error("Error submitting form:", error);
        if (loadingMessage) loadingMessage.style.display = 'none';
        
        grecaptcha.reset(recaptchaWidgetId);
        if (recaptchaPopup) recaptchaPopup.style.display = 'flex';

        if (serverError) {
            serverError.textContent = "送信エラー: " + error.message;
            serverError.style.display = 'block';
        } else {
            alert("送信エラー: " + error.message);
        }
    }
}