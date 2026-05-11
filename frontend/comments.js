

async function getComments() {
    try {
        const response = await fetch('/api/comments');
        if (!response.ok) {
            throw new Error('Failed to load comments');
        }
        return await response.json();
    } catch (error) {
        console.error('Error loading comments:', error);
        return [];
    }
}

async function saveComment(text, author = 'Anonymous') {
    try {
        const sessionId = localStorage.getItem('sessionId');
        if (!sessionId) {
            throw new Error('Not authenticated');
        }

        const response = await fetch('/api/comments', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                text,
                sessionId
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to save comment');
        }

        const result = await response.json();
        return result.success;
    } catch (error) {
        console.error('Error saving comment:', error);
        return false;
    }
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

async function renderComments(containerId) {
    const container = document.getElementById(containerId);
    if (!container) {
        console.error('Container not found:', containerId);
        return;
    }

    try {
        const comments = await getComments();
        container.innerHTML = '';

        if (comments.length === 0) {
            container.innerHTML = '<p class="empty-state">No comments yet. Be the first to post!</p>';
            return;
        }

        comments.forEach(comment => {
            const commentDiv = document.createElement('div');
            commentDiv.className = 'comment';
            commentDiv.innerHTML = `
                <p class="comment-text">${escapeHtml(comment.text)}</p>
                <p class="comment-meta">${escapeHtml(comment.author)} · ${formatDate(comment.date)}</p>
            `;
            container.appendChild(commentDiv);
        });
    } catch (error) {
        container.innerHTML = '<p class="error-state">Failed to load comments. Please try again.</p>';
    }
}

function clearAllComments() {
    try {
        localStorage.removeItem('comments');
        return true;
    } catch (error) {
        console.error('Error clearing comments:', error);
        return false;
    }
}
