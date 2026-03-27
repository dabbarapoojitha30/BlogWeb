// Utility for relative Time
function timeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const secondsLast = Math.round((now - date) / 1000);
    if (secondsLast < 60) return `${secondsLast}s`;
    const minutes = Math.round(secondsLast / 60);
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h`;
    const days = Math.round(hours / 24);
    if (days < 7) return `${days}d`;
    return date.toLocaleDateString();
}

// Global state
let currentUser = null;

// Fetch user data
async function fetchUser() {
    try {
        const res = await fetch('/api/me');
        if (res.ok) {
            currentUser = await res.json();
            
            // Re-populate DOM elements that need the username
            document.querySelectorAll('.current-username').forEach(el => {
                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                    // It shouldn't be here typically, but just in case
                } else {
                    el.textContent = currentUser.username;
                }
            });

            // Handle Profile Avatars dynamically
            document.querySelectorAll('.current-username-initial').forEach(el => {
                el.textContent = currentUser.username[0].toUpperCase();
            });
            
            // Specific targeted elements using IDs
            const postTextArea = document.getElementById('post-text-area');
            if (postTextArea) {
                postTextArea.placeholder = `What's on your mind, ${currentUser.username}?`;
            }

        } else {
            if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
                window.location.href = '/login';
            }
        }
    } catch (e) {
        console.error("Error fetching user", e);
    }
}

// Render a single post card
function createPostHTML(post) {
    const isLiked = post.is_liked ? 'liked' : '';
    const likeIcon = post.is_liked ? '❤️' : '🤍';
    
    // Fallback initials
    const username = post.username || 'Anonymous';
    const initial = username[0] ? username[0].toUpperCase() : '?';

    // Delete button logic
    const showDelete = currentUser && currentUser.userId === post.user_id ? 
        `<button class="delete-btn" onclick="deletePost(${post.id})">Delete Post</button>` : '';

    return `
        <div class="post-card fade-in" id="post-${post.id}">
            <div class="post-header">
                <div class="post-user">
                    <div class="user-avatar">${initial}</div>
                    <span>${username}</span>
                </div>
                <div class="post-category category-${post.category}">${post.category}</div>
            </div>
            <div class="post-text">${post.text}</div>
            ${post.image ? `<img src="${post.image}" class="post-image" alt="Post">` : ''}
            <div class="post-footer">
                <div class="post-actions">
                    <button class="like-btn ${isLiked}" onclick="toggleLike(${post.id})">
                        <span class="like-icon" id="like-icon-${post.id}">${likeIcon}</span>
                    </button>
                </div>
                <div class="likes-count" id="like-count-${post.id}">${post.likes_count || 0} likes</div>
                <div class="post-time">${timeAgo(post.created_at)}
                    ${showDelete}
                </div>
            </div>
        </div>
    `;
}

// Load posts for feed
async function loadFeed() {
    const feedContainer = document.getElementById('feed-container');
    if (!feedContainer) return;

    const sort = document.getElementById('sort-select')?.value || 'newest';
    const category = document.getElementById('category-select')?.value || '';
    
    feedContainer.innerHTML = '<div class="loading"><div class="spinner"></div><br>Loading posts...</div>';
    
    try {
        let url = `/api/posts?sort=${sort}`;
        if (category) url += `&category=${category}`;
        
        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed to load");
        const posts = await res.json();
        
        if (!Array.isArray(posts) || posts.length === 0) {
            feedContainer.innerHTML = '<div class="no-posts">No posts found. Be the first to share something!</div>';
            return;
        }
        
        feedContainer.innerHTML = posts.map(createPostHTML).join('');
    } catch (e) {
        feedContainer.innerHTML = '<div class="no-posts" style="color:var(--danger)">Error loading posts. Please try again later.</div>';
    }
}

// Load profile
async function loadProfile() {
    const profileContainer = document.getElementById('profile-container');
    const profileStats = document.getElementById('profile-post-count');
    if (!profileContainer) return;

    profileContainer.innerHTML = '<div class="loading"><div class="spinner"></div><br>Loading posts...</div>';
    
    try {
        const res = await fetch('/api/posts/profile');
        if (!res.ok) throw new Error("Failed to load");
        const posts = await res.json();
        
        if (profileStats) {
            profileStats.textContent = posts.length;
        }
        
        if (!Array.isArray(posts) || posts.length === 0) {
            profileContainer.innerHTML = `<div class="no-posts">You haven't posted anything yet.</div>`;
            return;
        }
        
        profileContainer.innerHTML = posts.map(createPostHTML).join('');
    } catch (e) {
        profileContainer.innerHTML = '<div class="no-posts" style="color:var(--danger)">Error loading posts.</div>';
    }
}

// Like/Unlike function
window.toggleLike = async function(postId) {
    try {
        const btn = document.querySelector(`#post-${postId} .like-btn`);
        const iconSpan = document.getElementById(`like-icon-${postId}`);
        const countSpan = document.getElementById(`like-count-${postId}`);

        // Optimistic UI update
        const isCurrentlyLiked = btn.classList.contains('liked');
        let currentLikes = parseInt(countSpan.textContent) || 0;
        
        if (isCurrentlyLiked) {
            btn.classList.remove('liked');
            iconSpan.textContent = '🤍';
            countSpan.textContent = `${Math.max(0, currentLikes - 1)} likes`;
        } else {
            btn.classList.add('liked');
            iconSpan.textContent = '❤️';
            countSpan.textContent = `${currentLikes + 1} likes`;
        }

        const res = await fetch(`/api/posts/${postId}/like`, { method: 'POST' });
        if (!res.ok) {
            if (res.status === 401) window.location.href = '/login';
            throw new Error("Failed to toggle like");
        }
        
        // Sync with actual server data
        const data = await res.json();
        countSpan.textContent = `${data.likes} likes`;
        
        if (data.isLiked) {
            btn.classList.add('liked');
            iconSpan.textContent = '❤️';
        } else {
            btn.classList.remove('liked');
            iconSpan.textContent = '🤍';
        }
    } catch (e) {
        console.error("Error toggling like", e);
    }
}

// Delete post
window.deletePost = async function(postId) {
    if (!confirm("Are you sure you want to delete this post?")) return;
    try {
        const res = await fetch(`/api/posts/${postId}`, { method: 'DELETE' });
        if (res.ok) {
            const el = document.getElementById(`post-${postId}`);
            el.style.opacity = '0';
            setTimeout(() => el.remove(), 300);
            
            // If on profile, update count
            const profileStats = document.getElementById('profile-post-count');
            if (profileStats) {
                profileStats.textContent = Math.max(0, parseInt(profileStats.textContent) - 1);
            }
        } else {
            alert("Error deleting post");
        }
    } catch (e) {
        console.error("Error deleting", e);
    }
}

// Initialization and Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    
    // Post Creation Form
    const postForm = document.getElementById('create-post-form');
    if (postForm) {
        postForm.addEventListener('submit', async (e) => {
            e.preventDefault(); // crucial to stop GET request
            
            const btn = postForm.querySelector('button[type="submit"]');
            btn.textContent = "Posting...";
            btn.disabled = true;
            
            const formData = new FormData(postForm);
            
            try {
                const res = await fetch('/api/posts', {
                    method: 'POST',
                    body: formData
                });
                
                if (res.ok) {
                    postForm.reset();
                    if (document.getElementById('feed-container')) {
                        loadFeed(); // Reload feed to show new post
                    }
                } else {
                    const errPayload = await res.json();
                    alert("Failed to create post: " + (errPayload.error || "Unknown"));
                }
            } catch (e) {
                alert("Error: " + e.message);
            } finally {
                btn.textContent = "Post";
                btn.disabled = false;
            }
        });
    }

    // Filters
    const sortSelect = document.getElementById('sort-select');
    const categorySelect = document.getElementById('category-select');
    
    if (sortSelect) sortSelect.addEventListener('change', loadFeed);
    if (categorySelect) categorySelect.addEventListener('change', loadFeed);

    // Initial State Loading
    const isFeed = !!document.getElementById('feed-container');
    const isProfile = !!document.getElementById('profile-container');
    
    if (isFeed || isProfile) {
        fetchUser().then(() => {
            if (isFeed) loadFeed();
            if (isProfile) loadProfile();
        });
    }
});
