

document.addEventListener('DOMContentLoaded', async function() {
    console.log('DOM loaded, initializing app...');

    const authSection = document.getElementById('auth-section');
    const loginTab = document.getElementById('login-tab');
    const registerTab = document.getElementById('register-tab');

    // Initialize auth elements
    console.log('Initializing auth elements...');
    initializeAuthElements();

    // Initialize face recognition backend and load registered faces
    console.log('Initializing face recognition backend...');
    const modelsLoaded = await initializeFaceApi();
    registeredFaces = loadRegisteredFaces();

    if (!modelsLoaded) {
        console.error('Failed to initialize face recognition backend');
        showAuthMessage('Error initializing face recognition. Please refresh the page.', 'error');
        return;
    }

    console.log('Face recognition backend initialized successfully');

    // Check if user is already logged in
    const sessionId = localStorage.getItem('sessionId');
    console.log('Session ID:', sessionId);

    if (sessionId) {
        // Verify session with server
        try {
            const response = await fetch(`/api/auth/session/${sessionId}`);
            const sessionData = await response.json();
            if (sessionData.valid) {
                localStorage.setItem('isLoggedIn', 'true');
                localStorage.setItem('currentUser', JSON.stringify(sessionData.user));
                showCommentSection();
                await renderComments('comments-container');
            } else {
                // Clear invalid session
                localStorage.removeItem('sessionId');
                localStorage.removeItem('isLoggedIn');
                localStorage.removeItem('currentUser');
                showAuthSection();
            }
        } catch (error) {
            console.error('Session verification failed:', error);
            localStorage.removeItem('sessionId');
            localStorage.removeItem('isLoggedIn');
            localStorage.removeItem('currentUser');
            showAuthSection();
        }
    } else {
        showAuthSection();
    }

    // Auth tab event listeners
    authElements.loginTab.addEventListener('click', () => {
        console.log('Login tab clicked');
        setActiveTab('login');
    });
    authElements.registerTab.addEventListener('click', () => {
        console.log('Register tab clicked');
        setActiveTab('register');
    });

    // Face login/register buttons
    authElements.faceLoginBtn.addEventListener('click', () => {
        console.log('Face login button clicked');
        openFaceModal('login', 'Face Recognition Login');
    });

    authElements.faceRegisterBtn.addEventListener('click', () => {
        console.log('Face register button clicked');
        openFaceModal('register', 'Face Registration');
    });

    // Modal controls
    authElements.modalCloseBtn.addEventListener('click', closeFaceModal);
    authElements.modalCancelBtn.addEventListener('click', closeFaceModal);

    authElements.captureBtn.addEventListener('click', async () => {
        if (currentAuthMode === 'register') {
            await captureFaceForRegistration();
        } else if (currentAuthMode === 'login') {
            await captureFaceForLogin();
        }
    });

    // Logout button
    document.getElementById('logout-btn').addEventListener('click', async () => {
        await handleLogout();
    });

    // Comment form submission
    document.getElementById('comment-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const commentInput = document.getElementById('comment-input');
        const commentText = commentInput.value.trim();

        if (!commentText) {
            return;
        }

        const currentUser = JSON.parse(localStorage.getItem('currentUser') || '{}');
        const success = await saveComment(commentText, currentUser.name || 'Anonymous');

        if (success) {
            commentInput.value = '';
            await renderComments('comments-container');
        } else {
            showAuthMessage('Failed to post comment. Please try again.', 'error');
        }
    });

    console.log('App initialization complete');
});
