

let currentAuthMode = null;
let currentStream = null;

const authElements = {
    section: null,
    message: null,
    loginTab: null,
    registerTab: null,
    loginForm: null,
    registerForm: null,
    faceLoginBtn: null,
    faceRegisterBtn: null,
    registerNameInput: null,
    modal: null,
    modalTitle: null,
    modalCloseBtn: null,
    modalCancelBtn: null,
    video: null,
    faceStatus: null,
    captureBtn: null
};

function initializeAuthElements() {
    console.log('Initializing auth elements...');
    authElements.section = document.getElementById('auth-section');
    authElements.message = document.getElementById('auth-message');
    authElements.loginTab = document.getElementById('login-tab');
    authElements.registerTab = document.getElementById('register-tab');
    authElements.loginForm = document.getElementById('login-form');
    authElements.registerForm = document.getElementById('register-form');
    authElements.faceLoginBtn = document.getElementById('face-login-btn');
    authElements.faceRegisterBtn = document.getElementById('face-register-btn');
    authElements.registerNameInput = document.getElementById('register-name');
    authElements.modal = document.getElementById('face-modal');
    authElements.modalTitle = document.getElementById('modal-title');
    authElements.modalCloseBtn = document.getElementById('modal-close');
    authElements.modalCancelBtn = document.getElementById('modal-cancel-btn');
    authElements.video = document.getElementById('video');
    authElements.faceStatus = document.getElementById('face-status');
    authElements.captureBtn = document.getElementById('capture-face-btn');

    console.log('Auth elements initialized:', {
        section: !!authElements.section,
        faceLoginBtn: !!authElements.faceLoginBtn,
        modal: !!authElements.modal
    });
}

function showAuthSection() {
    authElements.section.classList.remove('hidden');
    document.getElementById('comment-section').classList.add('hidden');
}

async function showCommentSection() {
    authElements.section.classList.add('hidden');
    document.getElementById('comment-section').classList.remove('hidden');
    await renderComments('comments-container');
}

function setActiveTab(tab) {
    authElements.loginTab.classList.toggle('active', tab === 'login');
    authElements.registerTab.classList.toggle('active', tab === 'register');
    authElements.loginForm.classList.toggle('hidden', tab !== 'login');
    authElements.registerForm.classList.toggle('hidden', tab !== 'register');
    clearAuthMessage();
}

function showAuthMessage(text, type) {
    authElements.message.textContent = text;
    authElements.message.className = `auth-message ${type}`;
    authElements.message.classList.remove('hidden');
}

function clearAuthMessage() {
    authElements.message.textContent = '';
    authElements.message.className = 'auth-message hidden';
}

async function openFaceModal(mode, title) {
    if (!areFaceModelsReady()) {
        showAuthMessage('Face detection is still loading. Please try again.', 'error');
        return;
    }

    currentAuthMode = mode;
    authElements.modalTitle.textContent = title;
    authElements.modal.classList.remove('hidden');
    authElements.faceStatus.textContent = 'Requesting camera access...';
    authElements.captureBtn.disabled = false;

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480 }
        });
        currentStream = stream;
        authElements.video.srcObject = stream;
        authElements.video.play();
        authElements.faceStatus.textContent = 'Camera ready. Click "Capture Face" when ready.';
    } catch (error) {
        console.error('Error accessing camera:', error);
        authElements.faceStatus.textContent = 'Cannot access camera. Please check permissions.';
        authElements.captureBtn.disabled = true;
    }
}

function closeFaceModal() {
    authElements.modal.classList.add('hidden');
    if (currentStream) {
        currentStream.getTracks().forEach(track => track.stop());
        currentStream = null;
    }
    authElements.video.srcObject = null;
}

async function captureFaceForRegistration() {
    try {
        console.log('Starting face registration capture...');
        authElements.faceStatus.textContent = 'Analyzing face...';
        authElements.captureBtn.disabled = true;

        // Small delay to ensure video is ready
        await new Promise(resolve => setTimeout(resolve, 500));

        const result = await registerFace(authElements.video, authElements.registerNameInput.value);

        console.log('Registration result:', result);

        if (!result.success) {
            authElements.faceStatus.textContent = result.error;
            authElements.captureBtn.disabled = false;
            return;
        }

        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('sessionId', result.sessionId);
        localStorage.setItem('currentUser', JSON.stringify({
            name: result.name,
            faceId: result.faceId
        }));

        authElements.faceStatus.textContent = 'Face registered successfully with high quality!';
        showAuthMessage('Face registration successful! Welcome!', 'success');

        closeFaceModal();
        showCommentSection();
    } catch (error) {
        console.error('Error capturing face for registration:', error);
        authElements.faceStatus.textContent = 'Error analyzing face. Please try again.';
        authElements.captureBtn.disabled = false;
    }
}

async function captureFaceForLogin() {
    try {
        console.log('Starting face login capture...');
        authElements.faceStatus.textContent = 'Analyzing face...';
        authElements.captureBtn.disabled = true;

        // Small delay to ensure video is ready
        await new Promise(resolve => setTimeout(resolve, 500));

        const result = await recognizeFace(authElements.video);

        console.log('Login result:', result);

        if (!result.success) {
            authElements.faceStatus.textContent = result.error;
            showAuthMessage(result.error, 'error');
            authElements.captureBtn.disabled = false;
            return;
        }

        // Additional security check: ensure high confidence
        if (result.confidence && result.confidence < 70) {
            authElements.faceStatus.textContent = `Low confidence match (${result.confidence.toFixed(1)}%). Please try again.`;
            showAuthMessage('Face recognition confidence too low. Please try again.', 'error');
            authElements.captureBtn.disabled = false;
            return;
        }

        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('sessionId', result.sessionId);
        localStorage.setItem('currentUser', JSON.stringify({
            name: result.name,
            faceId: result.faceId
        }));

        const confidenceText = result.confidence ? ` (${result.confidence.toFixed(1)}% confidence)` : '';
        authElements.faceStatus.textContent = `Face recognized! Welcome back, ${result.name}!${confidenceText}`;
        showAuthMessage(`Face recognized! Welcome back, ${result.name}!`, 'success');

        closeFaceModal();
        showCommentSection();
    } catch (error) {
        console.error('Error capturing face for login:', error);
        authElements.faceStatus.textContent = 'Error analyzing face. Please try again.';
        authElements.captureBtn.disabled = false;
    }
}

async function handleLogout() {
    const sessionId = localStorage.getItem('sessionId');
    if (sessionId) {
        try {
            await fetch('/api/auth/logout', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ sessionId })
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
    }

    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('currentUser');
    localStorage.removeItem('sessionId');
    showAuthSection();
    setActiveTab('login');
    showAuthMessage('You have been logged out.', 'success');
}
